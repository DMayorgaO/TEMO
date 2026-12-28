const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {Client}=require('pg');const {AuthService}=require('../dist/modules/auth/auth.service');
const config={get:(key,fallback)=>key==='AUTH_SECRET'?'synthetic-login-completion-secret-2026':fallback};
const actor=()=>({id:randomUUID(),roleId:randomUUID(),roleCode:'CAJERO',username:'synthetic',sessionVersion:1});
const denied=e=>[401,403].includes(e?.getStatus?.());

test('login lifetime starts after confirmed transaction, preserving thirteen full hours',async()=>{
 const clock=Date.now;let now=Date.UTC(2026,11,1,12);Date.now=()=>now;
 try{
  const auth=new AuthService({transaction:async work=>{const result=await work({query:async()=>({rowCount:1,rows:[]})});now+=70000;return result;}},config);
  const result=await auth.completeLogin(actor(),'','');const claims=JSON.parse(Buffer.from(result.token.split('.')[1],'base64url'));
  assert.equal(claims.iat,Math.floor(now/1000));assert.equal(claims.exp-claims.iat,46800);assert.equal(result.expiresIn,46800);
 }finally{Date.now=clock;}
});

test('preview: final login locks role and MFA and observes removal after a real wait',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const options={connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview'};
 const first=new Client(options),second=new Client(options);await first.connect();await second.connect();let user,pending;
 try{
  user={...(await first.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
   select id_rol,'Login race','Synthetic',$1,'not-a-login-credential',false from temo.roles where codigo='JEFA'
   returning id_usuario as id,id_rol as "roleId",usuario as username,version_sesion as "sessionVersion"`,['login_race_'+randomUUID().replaceAll('-','')])).rows[0],roleCode:'JEFA'};
  await first.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[user.id]);
  const count=async c=>(await c.query('select count(*)::int n from temo.bitacora where id_usuario=$1',[user.id])).rows[0].n;
  await t.test('role and enrollment stay locked while login audit is uncommitted',async()=>{
   await first.query('begin');const auth=new AuthService({transaction:work=>work(first)},config);
   try{
    await auth.completeLogin(user,'','Synthetic');assert.equal(await count(second),0);
    for(const [sql,args] of [['delete from temo.usuario_mfa where id_usuario=$1',[user.id]],['update temo.roles set nombre=nombre where id_rol=$1',[user.roleId]]]){
     await second.query('begin');await second.query("set local lock_timeout='150ms'");
     try{await assert.rejects(second.query(sql,args),e=>e.code==='55P03');}finally{await second.query('rollback');}
    }
    await first.query('commit');assert.equal(await count(second),1);
   }finally{await first.query('rollback');}
  });
  await t.test('MFA removal committed during user-row wait denies login without success effects',async()=>{
   const before=(await first.query('select ultimo_acceso,intentos_fallidos from temo.usuarios where id_usuario=$1',[user.id])).rows;
   const events=await count(first),attempts=(await first.query('select count(*)::int n from temo.intentos_inicio_sesion where usuario_normalizado=$1',[user.username.toLowerCase()])).rows[0].n;
   await first.query('begin');await first.query('select 1 from temo.usuarios where id_usuario=$1 for update',[user.id]);
   await first.query('delete from temo.usuario_mfa where id_usuario=$1',[user.id]);
   const auth=new AuthService({transaction:async work=>{await second.query('begin');try{const result=await work(second);await second.query('commit');return result;}catch(e){await second.query('rollback');throw e;}}},config);
   pending=auth.completeLogin(user,'','Synthetic').then(value=>({value}),error=>({error}));
   try{
    let blocked=false;for(let i=0;i<150;i++){
     blocked=(await first.query('select exists(select 1 from pg_locks where pid=$1 and not granted) as blocked',[second.processID])).rows[0].blocked;
     if(blocked)break;await new Promise(r=>setTimeout(r,10));
    }
    assert.equal(blocked,true);await first.query('commit');assert.ok(denied((await pending).error));
    assert.deepEqual((await first.query('select ultimo_acceso,intentos_fallidos from temo.usuarios where id_usuario=$1',[user.id])).rows,before);
    assert.equal(await count(first),events);
    assert.equal((await first.query('select count(*)::int n from temo.intentos_inicio_sesion where usuario_normalizado=$1',[user.username.toLowerCase()])).rows[0].n,attempts);
   }finally{await first.query('rollback');await pending;pending=null;}
  });
 }finally{
  await first.query('rollback');if(pending)await pending;await second.query('rollback');
  if(user){await first.query('delete from temo.bitacora where id_usuario=$1',[user.id]);await first.query('delete from temo.intentos_inicio_sesion where usuario_normalizado=$1',[user.username.toLowerCase()]);await first.query('delete from temo.usuario_mfa where id_usuario=$1',[user.id]);await first.query('delete from temo.usuarios where id_usuario=$1',[user.id]);}
  await first.end();await second.end();
 }
});

test('failed or uncertain login transaction never reaches token signing or retries work',async()=>{
 let calls=0,signs=0;const auth=new AuthService({transaction:async()=>{calls++;throw Error('synthetic commit failure');}},config);
 auth.issueToken=()=>{signs++;return 'never-deliver';};
 await assert.rejects(auth.completeLogin(actor(),'',''),/synthetic commit failure/);assert.equal(calls,1);assert.equal(signs,0);
});

test('preview: final login preserves current identity, MFA and mandatory success audit',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview'});await c.connect();await c.query('begin');let failAudit=false;
 const db={transaction:async work=>{await c.query('savepoint completion');try{
  const result=await work({query:(sql,args)=>{if(failAudit&&sql.includes('insert into temo.bitacora'))throw Error('synthetic audit failure');return c.query(sql,args);}});
  await c.query('release savepoint completion');return result;
 }catch(e){await c.query('rollback to savepoint completion');await c.query('release savepoint completion');throw e;}}};
 const auth=new AuthService(db,config);
 try{
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  for(const roleCode of ['JEFA','CAJERO','TRANSFERISTA']){
   const user={...(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
    select id_rol,'Completion','Synthetic',$1,'not-a-login-credential',false from temo.roles where codigo=$2
    returning id_usuario as id,id_rol as "roleId",usuario as username,version_sesion as "sessionVersion"`,['completion_'+randomUUID().replaceAll('-',''),roleCode])).rows[0],roleCode};
   if(roleCode==='JEFA')await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[user.id]);
   const snapshot=async()=>({user:(await c.query('select ultimo_acceso,intentos_fallidos,bloqueado_hasta,version_sesion from temo.usuarios where id_usuario=$1',[user.id])).rows,
    attempts:(await c.query('select count(*)::int n from temo.intentos_inicio_sesion where usuario_normalizado=$1',[user.username.toLowerCase()])).rows[0].n,
    audit:(await c.query('select count(*)::int n from temo.bitacora where id_usuario=$1',[user.id])).rows[0].n});
   const scenario=(name,work)=>t.test(roleCode+' '+name,async()=>{await c.query('savepoint scenario');try{await work();}finally{failAudit=false;await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}});
   await scenario('current login confirms one attempt and one audit with correct token',async()=>{
    const result=await auth.completeLogin(user,'','Synthetic'),claims=JSON.parse(Buffer.from(result.token.split('.')[1],'base64url'));
    assert.equal(claims.sub,user.id);assert.equal(claims.version,user.sessionVersion);assert.equal(claims.mfa,roleCode==='JEFA'?true:undefined);
    const after=await snapshot();assert.equal(after.attempts,1);assert.equal(after.audit,1);assert.ok(after.user[0].ultimo_acceso);
   });
   for(const [name,sql] of [
    ['revoked version','update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1'],
    ['inactive account',"update temo.usuarios set estado='INACTIVO' where id_usuario=$1"],
    ['inactive role',"update temo.roles set estado='INACTIVO' where id_rol=(select id_rol from temo.usuarios where id_usuario=$1)"],
    ['changed role',`update temo.usuarios set id_rol=(select id_rol from temo.roles where codigo='${roleCode==='CAJERO'?'TRANSFERISTA':'CAJERO'}') where id_usuario=$1`],
    ['changed username',"update temo.usuarios set usuario=usuario||'_CHANGED' where id_usuario=$1"],
    ['lockout introduced after password check',"update temo.usuarios set bloqueado_hasta=clock_timestamp()+interval '5 minutes' where id_usuario=$1"],
    ...(roleCode==='JEFA'?[['missing MFA','delete from temo.usuario_mfa where id_usuario=$1']]:[]),
   ])await scenario(name+' denies without success effects',async()=>{
    await c.query(sql,[user.id]);const before=await snapshot();await assert.rejects(auth.completeLogin(user,'','Synthetic'),denied);assert.deepEqual(await snapshot(),before);
   });
   await scenario('mandatory password change remains accessible',async()=>{
    await c.query('update temo.usuarios set debe_cambiar_contrasena=true where id_usuario=$1',[user.id]);
    const result=await auth.completeLogin({...user,mustChangePassword:true},'','Synthetic');assert.equal(result.user.mustChangePassword,true);assert.ok(result.token);
   });
   await scenario('failed audit rolls back last access, successful attempt and counters',async()=>{
    const before=await snapshot();failAudit=true;await assert.rejects(auth.completeLogin(user,'','Synthetic'),/synthetic audit failure/);assert.deepEqual(await snapshot(),before);
   });
  }
 }finally{await c.query('rollback');await c.end();}
});
