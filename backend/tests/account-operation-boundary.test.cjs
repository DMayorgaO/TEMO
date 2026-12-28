const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Client}=require('pg');
const {AuthService}=require('../dist/modules/auth/auth.service');
const {AuthController}=require('../dist/modules/auth/auth.controller');
const {runSessionOperationScope:scope,bindVerifiedSessionExpiry:bind}=require('../dist/common/session-operation-scope');
const config={get:(key,fallback)=>key==='AUTH_SECRET'?'synthetic-account-operation-secret-2026':fallback};
const denied=e=>[401,403].includes(e?.getStatus?.());

test('session HTTP handler refuses expiry during profile lookup without extending the session',async()=>{
 const original=Date.now;let now=Date.UTC(2026,11,1,12);Date.now=()=>now;
 try{
  const controller=new AuthController({session:async()=>{now+=1000;return {user:{private:'must-not-deliver'}};}});
  await scope(async()=>{bind(now/1000+1);await assert.rejects(controller.session({user:{}}),e=>e.getStatus?.()===401);});
 }finally{Date.now=original;}
});

test('preview: MFA removed during an identity lock wait prevents password and photo mutations',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const options={connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public'};
 const first=new Client(options),second=new Client(options);await first.connect();await second.connect();let user,pending;
 try{
  user={...(await first.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
   select id_rol,'Account race','Synthetic',$1,crypt('InitialPassword123!',gen_salt('bf',4)),false from temo.roles where codigo='JEFA'
   returning id_usuario as id,usuario as username,version_sesion as "sessionVersion"`,['account_race_'+randomUUID().replaceAll('-','')])).rows[0],roleCode:'JEFA'};
  const auth=new AuthService({query:(sql,args)=>second.query(sql,args),transaction:async work=>{
   await second.query('begin');try{const result=await work(second);await second.query('commit');return result;}catch(e){await second.query('rollback');throw e;}
  }},config);
  const snapshot=async()=>({row:(await first.query('select contrasena_hash,foto_perfil,version_sesion from temo.usuarios where id_usuario=$1',[user.id])).rows,
   events:(await first.query('select count(*)::int n from temo.bitacora where id_usuario=$1',[user.id])).rows[0].n});
  for(const [name,run] of [['password',()=>auth.changePassword(user,'InitialPassword123!','ReplacementPassword123!','','Synthetic')],
   ['photo',()=>auth.changeProfilePhoto(user,'data:image/png;base64,AAAA','','Synthetic')]])await t.test(name,async()=>{
   await first.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[user.id]);
   const before=await snapshot();await first.query('begin');
   await first.query('select 1 from temo.usuarios where id_usuario=$1 for update',[user.id]);
   await first.query('delete from temo.usuario_mfa where id_usuario=$1',[user.id]);
   pending=run().then(value=>({value}),error=>({error}));
   try{
    let blocked=false;for(let i=0;i<150;i++){
     blocked=(await first.query('select exists(select 1 from pg_locks where pid=$1 and not granted) as blocked',[second.processID])).rows[0].blocked;
     if(blocked)break;await new Promise(r=>setTimeout(r,10));
    }
    assert.equal(blocked,true,'operation must wait on real identity lock');await first.query('commit');
    assert.ok(denied((await pending).error));assert.deepEqual(await snapshot(),before);
   }finally{await first.query('rollback');await pending;pending=null;}
  });
 }finally{
  await first.query('rollback');if(pending)await pending;await second.query('rollback');
  if(user){await first.query('delete from temo.bitacora where id_usuario=$1',[user.id]);await first.query('delete from temo.usuario_mfa where id_usuario=$1',[user.id]);await first.query('delete from temo.usuarios where id_usuario=$1',[user.id]);}
  await first.end();await second.end();
 }
});

test('preview: account reads and writes retain MFA, password-change access and atomic audit',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public'});await c.connect();await c.query('begin');
 let failAudit=false;
 const db={query:(sql,args)=>c.query(sql,args),transaction:async work=>{
  await c.query('savepoint operation');try{const result=await work({query:(sql,args)=>{
   if(failAudit&&sql.includes('insert into temo.bitacora'))throw Error('synthetic audit failure');return c.query(sql,args);
  }});await c.query('release savepoint operation');return result;
  }catch(e){await c.query('rollback to savepoint operation');await c.query('release savepoint operation');throw e;}
 }};
 const auth=new AuthService(db,config);
 try{
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  for(const role of ['JEFA','CAJERO','TRANSFERISTA']){
   const user={...(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
    select id_rol,'Account','Synthetic',$1,crypt('InitialPassword123!',gen_salt('bf',4)),false from temo.roles where codigo=$2
    returning id_usuario as id,usuario as username,version_sesion as "sessionVersion"`,['account_'+randomUUID().replaceAll('-',''),role])).rows[0],roleCode:role};
   if(role==='JEFA')await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[user.id]);
   const snapshot=async()=>({user:(await c.query('select contrasena_hash,version_sesion,foto_perfil,debe_cambiar_contrasena from temo.usuarios where id_usuario=$1',[user.id])).rows,
    audit:(await c.query('select count(*)::int n from temo.bitacora where id_usuario=$1',[user.id])).rows[0].n});
   const scenario=async(name,work)=>t.test(role+' '+name,async()=>{await c.query('savepoint scenario');try{await work();}finally{failAudit=false;await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}});
   await scenario('current profile read and photo write preserve session version',async()=>{
    assert.equal((await auth.session(user)).user.id,user.id);
    const result=await auth.changeProfilePhoto(user,'data:image/png;base64,AAAA','','Synthetic');
    assert.equal(result.user.profilePhoto,'data:image/png;base64,AAAA');assert.equal(result.user.sessionVersion,user.sessionVersion);
   });
   await scenario('mandatory password change stays possible and revokes the old version',async()=>{
    await c.query('update temo.usuarios set debe_cambiar_contrasena=true where id_usuario=$1',[user.id]);
    assert.equal((await auth.session(user)).user.mustChangePassword,true);
    const result=await auth.changePassword({...user,mustChangePassword:true},'InitialPassword123!','ReplacementPassword123!','','Synthetic');
    assert.equal(result.user.sessionVersion,user.sessionVersion+1);assert.equal(result.user.mustChangePassword,false);
    await assert.rejects(auth.session(user),denied);
   });
   await scenario('password and photo roll back when mandatory audit fails',async()=>{
    const before=await snapshot();failAudit=true;
    await assert.rejects(auth.changePassword(user,'InitialPassword123!','ReplacementPassword123!','','Synthetic'),/synthetic audit failure/);
    await assert.rejects(auth.changeProfilePhoto(user,'data:image/png;base64,AAAA','','Synthetic'),/synthetic audit failure/);
    assert.deepEqual(await snapshot(),before);
   });
   if(role==='JEFA'){
    for(const [name,run] of [['profile read',()=>auth.session(user)],['photo',()=>auth.changeProfilePhoto(user,'data:image/png;base64,AAAA','','Synthetic')],
     ['password',()=>auth.changePassword(user,'InitialPassword123!','ReplacementPassword123!','','Synthetic')]])await scenario('missing MFA blocks '+name+' with no partial changes',async()=>{
     await c.query('delete from temo.usuario_mfa where id_usuario=$1',[user.id]);const before=await snapshot();
     await assert.rejects(run(),denied);assert.deepEqual(await snapshot(),before);
    });
    await scenario('logout can still revoke the current session when enrollment disappeared',async()=>{
     await c.query('delete from temo.usuario_mfa where id_usuario=$1',[user.id]);
     assert.deepEqual(await auth.logout(user,'','Synthetic'),{success:true});
     assert.equal((await snapshot()).user[0].version_sesion,user.sessionVersion+1);
    });
   }
  }
 }finally{await c.query('rollback');await c.end();}
});
