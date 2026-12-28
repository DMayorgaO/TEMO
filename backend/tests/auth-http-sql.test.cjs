require('reflect-metadata');
const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID,randomBytes,createHash}=require('node:crypto'),{Client}=require('pg'),{TOTP}=require('otpauth');
const {Module}=require('@nestjs/common'),{NestFactory,Reflector}=require('@nestjs/core');
const {AuthController}=require('../dist/modules/auth/auth.controller'),{AuthService}=require('../dist/modules/auth/auth.service');
const {AuthGuard}=require('../dist/modules/auth/auth.guard'),{MfaService}=require('../dist/modules/auth/mfa.service');
const {MfaSecretVault}=require('../dist/modules/auth/mfa-secret-vault');
const {runSessionOperationScope}=require('../dist/common/session-operation-scope');

test('all eight auth handlers: real HTTP, credentials, MFA and SQL with rollback',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:15000});
 await c.connect();await c.query('begin');let serial=0,app,requests=0;
 const db={query:(sql,args)=>c.query(sql,args),transaction:async work=>{
  const sp='auth_http_'+(++serial);await c.query('savepoint '+sp);
  try{const result=await work(c);await c.query('release savepoint '+sp);return result;}
  catch(e){await c.query('rollback to savepoint '+sp);await c.query('release savepoint '+sp);throw e;}
 }};
 try{
  if(process.env.TEMO_TEST_EXPLICIT_PROFILE==='1'){
   assert.notEqual(process.env.TEMO_TEST_RESTRICTED_ROLE,'1','Choose one SQL profile');
   const {createExplicitPreviewRole,scopeDatabase}=require('./helpers/explicit-sql-profile.cjs');
   scopeDatabase(c,db,await createExplicitPreviewRole(c));
  }
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  const key=randomBytes(32).toString('base64'),secret=randomBytes(48).toString('hex');
  const config={get:(name,fallback)=>({AUTH_SECRET:secret,MFA_ENCRYPTION_KEY:key,AUTH_TOKEN_HOURS:'13',RESEND_API_KEY:'',PASSWORD_RESET_EMAIL_FROM:''}[name]??fallback)};
  const mfa=new MfaService(db,config),auth=new AuthService(db,config,mfa),sent=[];
  auth.sendRecoveryEmail=async(to,name,code)=>sent.push({to,code});
  class Fixture{}Module({controllers:[AuthController],providers:[{provide:AuthService,useValue:auth}]})(Fixture);
  app=await NestFactory.create(Fixture,{logger:false});app.setGlobalPrefix('api');
  app.use((req,res,next)=>runSessionOperationScope(next));app.useGlobalGuards(new AuthGuard(new Reflector(),auth));
  await app.listen(0,'127.0.0.1');const base=await app.getUrl();
  const send=async(path,status,{token,method='POST',body}={})=>{
   const response=await fetch(base+'/api/auth/'+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});requests++;
   assert.equal(response.status,status,`${method} ${path} expected ${status}, got ${response.status}`);
   const raw=await response.text();if(method==='HEAD'){assert.equal(raw,'');return null;}return raw?JSON.parse(raw):null;
  };
  const password='FixtureAuthPassword123!',newPassword='ChangedAuthPassword456!',users={};
  for(const role of ['JEFA','CAJERO','TRANSFERISTA']){
   const name='AUTHHTTP_'+randomUUID().replaceAll('-','').toUpperCase();
   users[role]=(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,correo,contrasena_hash,estado,debe_cambiar_contrasena)
    select id_rol,'Auth HTTP','QA',$1,$2,crypt($3,gen_salt('bf',4)),'ACTIVO',false from temo.roles where codigo=$4
    returning id_usuario as id,usuario as username,correo as email,version_sesion as "sessionVersion"`,[name,name+'@example.invalid',password,role])).rows[0];
   const login=await send('login',201,{body:{username:name,password}});
   if(role==='JEFA'){
    assert.equal(login.mfaRequired,true);assert.equal(login.token,undefined);assert.equal(login.enrollment,true);
    const encrypted=(await c.query('select secreto_cifrado from temo.desafios_mfa where token_hash=$1',[createHash('sha256').update(login.challenge).digest('hex')])).rows[0].secreto_cifrado;
    const seed=new MfaSecretVault(key).decrypt(users[role].id,encrypted);
    const verified=await send('mfa/verify',201,{body:{challenge:login.challenge,code:new TOTP({secret:seed}).generate()}});
    users[role].token=verified.token;users[role].codes=verified.recoveryCodes;assert.equal(verified.recoveryCodes.length,8);
   }else users[role].token=login.token;
   assert.equal(typeof users[role].token,'string');
   const claims=JSON.parse(Buffer.from(users[role].token.split('.')[1],'base64url'));assert.equal(claims.exp-claims.iat,13*3600);
   users[role].sessionVersion=claims.version;
   assert.equal((await c.query('select version_sesion from temo.usuarios where id_usuario=$1',[users[role].id])).rows[0].version_sesion,claims.version);
  }
  const state=async user=>({identity:(await c.query('select md5(to_jsonb(u)::text) digest from temo.usuarios u where id_usuario=$1',[user.id])).rows[0].digest,
   audits:(await c.query('select count(*)::int n from temo.bitacora where id_usuario=$1',[user.id])).rows[0].n});
  const scenario=async(name,work)=>t.test(name,async()=>{await c.query('savepoint scenario');try{await work();}finally{await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}});
  const invalidate=async(user,kind)=>{
   if(kind==='role-disabled')await c.query("update temo.roles set estado='INACTIVO' where id_rol=(select id_rol from temo.usuarios where id_usuario=$1)",[user.id]);
   const assignments={revoked:'version_sesion=version_sesion+1',inactive:"estado='INACTIVO'",password:'debe_cambiar_contrasena=true',blocked:"bloqueado_hasta=clock_timestamp()+interval '5 minutes'"};
   if(assignments[kind])await c.query(`update temo.usuarios set ${assignments[kind]} where id_usuario=$1`,[user.id]);
  };
  for(const role of Object.keys(users))for(const kind of ['valid','wrong-password','inactive','blocked','role-disabled'])await scenario(`login ${role} ${kind}`,async()=>{
   const user=users[role];await invalidate(user,kind);
   const result=await send('login',kind==='valid'?201:kind==='blocked'?429:401,{body:{username:user.username,password:kind==='wrong-password'?'IncorrectPassword123!':password}});
   if(kind==='valid'){if(role==='JEFA'){assert.equal(result.mfaRequired,true);assert.equal(result.token,undefined);}else assert.equal(typeof result.token,'string');}
   else assert.equal(result.token,undefined);
  });
  for(const role of Object.keys(users))for(const kind of ['valid','revoked','inactive','password','role-disabled'])for(const action of ['GET','HEAD','profile-photo','change-password','logout'])await scenario(`session ${role} ${kind} ${action}`,async()=>{
   const user=users[role];await invalidate(user,kind);const before=await state(user),read=['GET','HEAD'].includes(action);
   const denied=['revoked','inactive','role-disabled'].includes(kind),limited=kind==='password'&&['HEAD','profile-photo'].includes(action);
   const status=denied?401:limited?403:read?200:201;
   const result=await send(read?'me':action,status,{token:user.token,method:read?action:'POST',body:read?undefined:action==='profile-photo'?{photoDataUrl:'data:image/png;base64,AAAA'}:action==='change-password'?{currentPassword:password,newPassword}:{}});
   if(denied||limited||read)assert.deepEqual(await state(user),before);
   else if(action==='change-password'){
    assert.equal(typeof result.token,'string');await send('me',401,{token:user.token,method:'GET'});await send('me',200,{token:result.token,method:'GET'});
    const row=(await c.query('select debe_cambiar_contrasena,version_sesion,contrasena_hash=crypt($2,contrasena_hash) correct from temo.usuarios where id_usuario=$1',[user.id,newPassword])).rows[0];
    assert.equal(row.correct,true);assert.equal(row.debe_cambiar_contrasena,false);assert.equal(row.version_sesion,user.sessionVersion+1);
   }else if(action==='logout'){await send('me',401,{token:user.token,method:'GET'});assert.equal((await c.query('select version_sesion from temo.usuarios where id_usuario=$1',[user.id])).rows[0].version_sesion,user.sessionVersion+1);}
   else assert.equal((await c.query('select foto_perfil from temo.usuarios where id_usuario=$1',[user.id])).rows[0].foto_perfil,'data:image/png;base64,AAAA');
  });
  for(const kind of ['valid','expired','revoked','wrong','reused','consumed'])await scenario(`MFA verification ${kind}`,async()=>{
   const user=users.JEFA,login=await send('login',201,{body:{username:user.username,password}}),body={challenge:login.challenge,recoveryCode:user.codes[0]};
   assert.equal(login.enrollment,false);assert.equal(login.token,undefined);
   if(kind==='expired')await c.query("update temo.desafios_mfa set vence_en=clock_timestamp()-interval '1 second' where token_hash=$1",[createHash('sha256').update(login.challenge).digest('hex')]);
   if(kind==='revoked')await invalidate(user,'revoked');
   if(kind==='wrong')body.recoveryCode='0'.repeat(24);
   if(['reused','consumed'].includes(kind)){
    await send('mfa/verify',201,{body});
    if(kind==='reused')body.challenge=(await send('login',201,{body:{username:user.username,password}})).challenge;
   }
   const result=await send('mfa/verify',kind==='valid'?201:401,{body});
   if(kind==='valid'){await send('me',200,{method:'GET',token:result.token});await send('me',401,{method:'GET',token:user.token});}else assert.equal(result.token,undefined);
  });
  await scenario('recovery request is generic for admin, cashier and nonexistent account',async()=>{
   const before=sent.length;const results=[];
   for(const identifier of [users.JEFA.username,users.CAJERO.username,randomUUID()])results.push(await send('password-recovery/request',201,{body:{identifier}}));
   assert.deepEqual(results[0],results[1]);assert.deepEqual(results[1],results[2]);assert.equal(sent.length,before+1);assert.equal(sent.at(-1).to,users.JEFA.email);
  });
  for(const kind of ['valid','wrong','expired','revoked','email-changed','reused'])await scenario(`recovery confirmation ${kind}`,async()=>{
   const user=users.JEFA;await send('password-recovery/request',201,{body:{identifier:user.username}});
   const code=sent.at(-1).code,body={identifier:user.username,code:kind==='wrong'?(code==='000000'?'000001':'000000'):code,newPassword};
   if(kind==='expired')await c.query("update temo.recuperaciones_contrasena set vence_en=clock_timestamp()-interval '1 second' where id_usuario=$1",[user.id]);
   if(kind==='revoked')await invalidate(user,'revoked');
   if(kind==='email-changed')await c.query('update temo.usuarios set correo=$2 where id_usuario=$1',[user.id,'changed_'+user.email]);
   if(kind==='reused')await send('password-recovery/confirm',201,{body});
   const before=(await c.query('select version_sesion,md5(contrasena_hash) digest from temo.usuarios where id_usuario=$1',[user.id])).rows[0];
   const result=await send('password-recovery/confirm',kind==='valid'?201:400,{body});assert.equal(result.token,undefined);
   if(kind==='valid'){
    await send('me',401,{method:'GET',token:user.token});
    const login=await send('login',201,{body:{username:user.username,password:newPassword}});assert.equal(login.mfaRequired,true);assert.equal(login.token,undefined);assert.equal(login.enrollment,false);
   }else assert.deepEqual((await c.query('select version_sesion,md5(contrasena_hash) digest from temo.usuarios where id_usuario=$1',[user.id])).rows[0],before);
  });
  for(const kind of ['anonymous','tampered','expired','wrong-version','malformed'])for(const action of ['GET','HEAD','profile-photo','change-password','logout'])await scenario(`invalid credential ${kind} ${action}`,async()=>{
   const user=users.CAJERO,claims=JSON.parse(Buffer.from(user.token.split('.')[1],'base64url'));
   const token=kind==='anonymous'?undefined:kind==='tampered'?user.token.slice(0,-4)+'AAAA':kind==='expired'?auth.signToken({...claims,iat:Math.floor(Date.now()/1000)-3600,exp:Math.floor(Date.now()/1000)-1}):kind==='wrong-version'?auth.signToken({...claims,version:claims.version+1}):'not-a-token';
   const before=await state(user),read=['GET','HEAD'].includes(action);
   await send(read?'me':action,401,{token,method:read?action:'POST',body:read?undefined:action==='profile-photo'?{photoDataUrl:'data:image/png;base64,AAAA'}:action==='change-password'?{currentPassword:password,newPassword}:{}});
   assert.deepEqual(await state(user),before);
  });
  for(const [path,method,body] of [
   ['login','POST',{username:users.CAJERO.username,password,userId:users.JEFA.id}],
   ['password-recovery/request','POST',{identifier:users.JEFA.username,userId:users.CAJERO.id}],
   ['password-recovery/confirm','POST',{identifier:users.JEFA.username,code:'000000',newPassword,userId:users.CAJERO.id}],
   ['mfa/verify','POST',{challenge:'a'.repeat(43),code:'000000',userId:users.JEFA.id}],
   ['me?userId='+users.JEFA.id,'GET',undefined],
   ['profile-photo','POST',{photoDataUrl:'data:image/png;base64,AAAA',userId:users.JEFA.id}],
   ['change-password','POST',{currentPassword:password,newPassword,userId:users.JEFA.id}],
   ['logout','POST',{userId:users.JEFA.id}],
  ])await scenario(`strict auth contract ${path.split('?')[0]}`,async()=>{
   const before=await Promise.all(Object.values(users).map(state)),mailCount=sent.length;
   await send(path,400,{method,body,token:users.CAJERO.token});
   assert.deepEqual(await Promise.all(Object.values(users).map(state)),before);assert.equal(sent.length,mailCount);
  });
  console.log(`Auth real HTTP/SQL: ${requests} requests; synthetic users rolled back; no external mail.`);
 }finally{if(app)await app.close();await c.query('rollback');await c.end();}
});
