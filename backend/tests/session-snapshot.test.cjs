const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');const {AuthService}=require('../dist/modules/auth/auth.service');
const config={get:(key,fallback)=>key==='AUTH_SECRET'?'synthetic-session-snapshot-secret-2026':fallback};
const denied=e=>e.getStatus?.()===401;

test('session that expires during database validation is rejected for every operational role',async()=>{
 const realNow=Date.now;let now=Date.UTC(2026,10,29,12);Date.now=()=>now;
 try{for(const role of ['JEFA','CAJERO','TRANSFERISTA']){
  const row={id:randomUUID(),username:'snapshot',role_code:role,session_version:1,permission_codes:[],profile_photo:null};
  const auth=new AuthService({query:async()=>{now+=2000;return {rows:[row],rowCount:1};}},config);
  const token=auth.signToken({sub:row.id,username:row.username,version:1,iat:Math.floor(now/1000),exp:Math.floor(now/1000)+1,...(role==='JEFA'?{mfa:true}:{})});
  await assert.rejects(auth.validateAccessToken(token),denied,role);
 }}finally{Date.now=realNow;}
});

test('valid session reads identity permissions and MFA in one query without returning MFA material',async()=>{
 for(const role of ['JEFA','CAJERO','TRANSFERISTA']){
  let queries=0;const row={id:randomUUID(),username:'snapshot',role_code:role,session_version:1,permission_codes:['VER_DASHBOARD'],profile_photo:null};
  const auth=new AuthService({query:async()=>{queries++;return {rows:[row],rowCount:1};}},config);
  const token=auth.issueToken({id:row.id,username:row.username,sessionVersion:1,roleCode:role});
  const user=await auth.validateAccessToken(token);assert.equal(queries,1,role);assert.deepEqual(user.permissions,['VER_DASHBOARD']);assert.equal(user.profilePhoto,null);assert.ok(!JSON.stringify(user).includes('secreto'));
 }
});

test('preview: atomic session snapshot preserves role permission MFA and revocation boundaries',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const {Client}=require('pg');const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview'});await c.connect();await c.query('begin');
 try{
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  const actors=[];let reads=0;
  const auth=new AuthService({query:async(sql,args)=>{reads++;return c.query(sql,args);}},config);
  for(const role of ['JEFA','CAJERO','TRANSFERISTA']){
   const row=(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena,foto_perfil)
     select id_rol,'Snapshot','QA',$1,'not-a-login-credential',false,'data:image/png;base64,AAAA' from temo.roles where codigo=$2
     returning id_usuario as id,usuario as username,version_sesion as "sessionVersion"`,['snapshot_'+randomUUID().replaceAll('-',''),role])).rows[0];
   const actor={...row,roleCode:role};actors.push(actor);
   if(role==='JEFA')await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-enrollment-not-used-for-otp')",[actor.id]);
   await t.test(role+' validation uses one fresh read and keeps profile photo out',async()=>{
    const token=auth.issueToken(actor);reads=0;const user=await auth.validateAccessToken(token);assert.equal(reads,1);assert.equal(user.roleCode,role);assert.equal(user.profilePhoto,null);
    const expected=(await c.query("select p.codigo from temo.roles_permisos rp join temo.permisos p using(id_permiso) join temo.roles r using(id_rol) where r.codigo=$1 and p.estado='ACTIVO' order by p.codigo",[role])).rows.map(r=>r.codigo);
    assert.deepEqual(user.permissions,expected);assert.ok(!JSON.stringify(user).includes('synthetic-enrollment'));
    reads=0;assert.equal((await auth.session(user)).user.profilePhoto,'data:image/png;base64,AAAA');assert.equal(reads,1);
   });
  }
  const owner=actors[1],token=auth.issueToken(owner);
  for(const [name,sql,args] of [
   ['revoked', 'update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[owner.id]],
   ['inactive account', "update temo.usuarios set estado='INACTIVO' where id_usuario=$1",[owner.id]],
   ['inactive role', "update temo.roles set estado='INACTIVO' where codigo='CAJERO'",[]],
   ['renamed account', "update temo.usuarios set usuario=usuario||'_changed' where id_usuario=$1",[owner.id]],
   ['MFA enrollment removed', 'delete from temo.usuario_mfa where id_usuario=$1',[actors[0].id]],
  ])await t.test(name+' denies access without success side effects',async()=>{
   await c.query('savepoint scenario');try{await c.query(sql,args);await assert.rejects(auth.validateAccessToken(name==='MFA enrollment removed'?auth.issueToken(actors[0]):token),denied);}finally{await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}
  });
  await t.test('administrator token without MFA cannot use an existing enrollment',async()=>{
   const now=Math.floor(Date.now()/1000),admin=actors[0];const legacy=auth.signToken({sub:admin.id,username:admin.username,version:admin.sessionVersion,iat:now,exp:now+60});await assert.rejects(auth.validateAccessToken(legacy),denied);
  });
  await t.test('current password-change requirement remains visible for route enforcement',async()=>{
   await c.query('savepoint scenario');try{await c.query('update temo.usuarios set debe_cambiar_contrasena=true where id_usuario=$1',[owner.id]);assert.equal((await auth.validateAccessToken(token)).mustChangePassword,true);}finally{await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}
  });
  await t.test('permission changes are read again without caching or including inactive permissions',async()=>{
   const code='QA_SNAPSHOT_'+randomUUID().replaceAll('-','');
   const permission=(await c.query("insert into temo.permisos(codigo,nombre,descripcion,estado) values($1,'Snapshot QA','Fixture','ACTIVO') returning id_permiso",[code])).rows[0].id_permiso;
   await c.query("insert into temo.roles_permisos(id_rol,id_permiso) select id_rol,$1 from temo.roles where codigo='CAJERO'",[permission]);
   assert.ok((await auth.validateAccessToken(token)).permissions.includes(code));await c.query("update temo.permisos set estado='INACTIVO' where id_permiso=$1",[permission]);assert.ok(!(await auth.validateAccessToken(token)).permissions.includes(code));
  });
 }finally{await c.query('rollback');await c.end();}
});
