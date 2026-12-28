const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const {randomBytes}=require('node:crypto'),{Client}=require('pg');
const {DatabaseService}=require('../dist/modules/database/database.service');
const {sessionLab}=require('./helpers/session-lab.cjs');
const {createHash}=require('node:crypto');
const {fork}=require('node:child_process');
const {TOTP}=require('otpauth');
const {AuthService}=require('../dist/modules/auth/auth.service');
const {AuthRouteGuard}=require('../dist/modules/auth/auth-route.guard');
const {MfaSecretVault}=require('../dist/modules/auth/mfa-secret-vault');
function verifyInChild(input){
 return new Promise((resolve,reject)=>{
   const child=fork(require.resolve('./helpers/session-lab-worker.cjs'),[],{execArgv:[],windowsHide:true,
     env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH},signal:AbortSignal.timeout(12000)});
   let result;
   child.once('message',value=>{result=value;});
   child.once('error',reject);
   child.once('exit',code=>code===0&&result?resolve(result):reject(Error('Isolated validation worker failed')));
   child.send(input);
 });
}

const {createExplicitPreviewRole}=require('./helpers/explicit-sql-profile.cjs');

test('Individual sessions on disposable PostgreSQL 18',{skip:process.env.TEMO_TEST_SESSION_LAB!=='1'},async t=>{
 const root=path.resolve(__dirname,'../../tmp');
 const dir=fs.mkdtempSync(path.join(root,'seg03c-'));
 const secret=()=>randomBytes(32).toString('hex');
 const password=secret(),key=secret(),host='127.0.0.1',port=55439,user='fixture_admin';
 const run=(tool,args,input,pass)=>{
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^PG/i.test(k)));
  if(pass)env.PGPASSWORD=pass;
  const r=spawnSync('C:/Program Files/PostgreSQL/18/bin/'+tool+'.exe',args,{windowsHide:true,stdio:tool==="pg_ctl"?"ignore":"pipe",input,env,maxBuffer:32*1024*1024});
  if(r.status!==0)throw Error(tool+' failed '+r.status);
  return r.stdout;
 };
 const admin=new Client({host,port,user,password,database:'temo_preview',options:'-c search_path=temo,extensions,public'});
 const stop=()=>run('pg_ctl',['-D',dir,'-m','fast','-w','stop']);
 let db;
 try{
  const schema=run('pg_dump',['-w','-h',host,'-p','55433','-U','temo_preview','-s','-O','-x','temo_preview']);
  const pwfile=dir+'.pw';
  fs.writeFileSync(pwfile,password+'\n',{flag:'wx',mode:0o600});
  try{run('initdb',['-D',dir,'-U',user,'-A','scram-sha-256','--pwfile='+pwfile,'-E','UTF8','--locale=C']);}
  finally{fs.unlinkSync(pwfile);}
  run('pg_ctl',['-D',dir,'-l',path.join(dir,'server.log'),'-o','-p 55439 -h 127.0.0.1','-w','start']);
  const args=['-w','-h',host,'-p',String(port),'-U',user,'temo_preview'];
  run('createdb',args,null,password);
  run('psql',['-X','-v','ON_ERROR_STOP=1',...args],schema,password);
  await admin.connect();
  await admin.query('begin');
  const role=await createExplicitPreviewRole(admin,dir);
  await admin.query('alter default privileges revoke execute on functions from public');
  await admin.query('alter default privileges revoke usage on types from public');
  await admin.query('alter role '+role+" login password '"+key+"'");
  await admin.query('commit');
  const service=p=>new DatabaseService({get:(k,d)=>({APP_ENV:'development',DATABASE_URL:'postgresql://'+role+':'+p+'@127.0.0.1:55439/temo_preview',DATABASE_POOL_MAX:2}[k]??d)});
  db=service(key);
  await admin.query(fs.readFileSync(path.join(__dirname,'helpers/session-lab.sql'),'utf8'));
  await admin.query('grant select on session_lab.active to '+role);
  await admin.query('grant select,insert on session_lab.notices to '+role);
  await admin.query('grant update(seen) on session_lab.sessions to '+role);
  await admin.query('grant usage on schema session_lab to '+role);
  await admin.query('grant select,insert on session_lab.sessions to '+role);
  await admin.query('grant update(revoked_at) on session_lab.sessions to '+role);
  await admin.query('grant select,insert on session_lab.closures to '+role);
  const shared=randomBytes(48).toString('hex'),mfaKey=randomBytes(32).toString('base64');
  const auth=sessionLab(db,shared,mfaKey);
  const passwordQA=secret()+'A1!',ip='127.0.0.1',agent='session-lab';
  const users={};
  for(const code of ['CAJERO','TRANSFERISTA','JEFA']){
    const row=await admin.query(`with role as (insert into temo.roles(codigo,nombre) values($1,$1) returning id_rol)
      insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
      select id_rol,'Fixture','QA',$1,crypt($2,gen_salt('bf',4)),$3 from role returning id_usuario id`,
      [code,passwordQA,code==='TRANSFERISTA']);
    users[code]=row.rows[0].id;
  }
  const login=code=>auth.login(code,passwordQA,ip,agent);
  const count=async()=>Number((await admin.query('select count(*) n from session_lab.sessions')).rows[0].n);
  const denied=e=>e.getStatus?.()===401;
  await t.test('incorrect password creates no session',async()=>{
    await assert.rejects(auth.login('CAJERO',secret(),ip,agent),denied);
    assert.equal(await count(),0);
  });
  await t.test('registry failure rolls back successful access and its audit',async()=>{
    await admin.query('revoke insert on session_lab.sessions from '+role);
    try{await assert.rejects(login('CAJERO'),{code:'42501'});}
    finally{await admin.query('grant insert on session_lab.sessions to '+role);}
    assert.equal(await count(),0);
    const {rows:[r]}=await admin.query(`select
      (select count(*)::int from temo.bitacora where accion='INICIAR_SESION') n,
      (select count(*)::int from temo.intentos_inicio_sesion where exitoso) successes`);
    assert.deepEqual(r,{n:0,successes:0});
  });
  await t.test('mandatory audit failure prevents session creation',async()=>{
    await admin.query('revoke insert on temo.bitacora from '+role);
    try{await assert.rejects(login('CAJERO'),{code:'42501'});}
    finally{await admin.query('grant insert on temo.bitacora to '+role);}
    assert.equal(await count(),0);
  });
  const realNow=Date.now,instant=realNow();
  let a,b;
  await t.test('concurrent logins in the same second remain distinct',async()=>{
    try{Date.now=()=>instant;[a,b]=await Promise.all([login('CAJERO'),login('CAJERO')]);}
    finally{Date.now=realNow;}
    assert.ok(a.token!==b.token);
    assert.equal(a.expiresIn,46800);
    for(const login of [a,b])assert.equal((await auth.validate(login.token)).id,users.CAJERO);
    const {rows:[r]}=await admin.query(`select count(distinct fingerprint)::int private,
      count(distinct public_id)::int public,count(distinct issued_at)::int times,
      bool_and(expires_at-issued_at=interval '13 hours') duration from session_lab.sessions`);
    assert.deepEqual(r,{private:2,public:2,times:1,duration:true});
    await assert.rejects(db.query('delete from session_lab.sessions'),{code:'42501'});
  });
  if(!a||!b)throw Error('Missing test sessions');
  await t.test('second Node process reads the same committed sessions',async()=>{
    assert.deepEqual(await verifyInChild({role,key,shared,mfaKey,tokens:[a.token,b.token]}),[true,true]);
  });
  await t.test('legacy and lab credentials do not cross signing domains',async()=>{
    const legacy=new AuthService(db,{get:(k,f)=>k==='AUTH_SECRET'?shared:f});
    await assert.rejects(legacy.validateAccessToken(a.token),denied);
    await assert.rejects(auth.validate(legacy.issueToken(a.user)),denied);
  });
  await t.test('absolute expiry rejects the credential without extending its deadline',async()=>{
    try{Date.now=()=>instant+46800000;await assert.rejects(auth.validate(b.token),denied);}
    finally{Date.now=realNow;}
  });
  await t.test('required password change only admits basic session handlers',async()=>{
    const basic=await auth.validate((await login('TRANSFERISTA')).token);
    assert.equal(basic.mustChangePassword,true);
    const guard=new AuthRouteGuard();
    for(const name of ['session','logout','changePassword','changeProfilePhoto']){
      const call=()=>guard.canActivate({getHandler:()=>({name}),switchToHttp:()=>({getRequest:()=>({user:basic})})});
      if(name==='changeProfilePhoto')assert.throws(call,e=>e.getStatus()===403);else assert.equal(call(),true);
    }
  });
  await t.test('administrator requires completed MFA and current enrollment',async()=>{
    const before=await count(),challenge=await login('JEFA');
    assert.equal(challenge.mfaRequired,true);assert.equal(challenge.token,undefined);
    assert.equal(await count(),before);
    const encrypted=(await admin.query('select secreto_cifrado from temo.desafios_mfa where token_hash=$1',
      [createHash('sha256').update(challenge.challenge).digest('hex')])).rows[0].secreto_cifrado;
    const seed=new MfaSecretVault(mfaKey).decrypt(users.JEFA,encrypted);
    const input=require('../dist/modules/auth/auth.schemas').mfaVerifySchema.parse({
      challenge:challenge.challenge,code:new TOTP({secret:seed}).generate()});
    const signed=await auth.verifyMfa(input.challenge,input.code,input.recoveryCode,ip,agent);
    assert.equal((await auth.validate(signed.token)).id,users.JEFA);
    assert.equal(await count(),before+1);
    await admin.query('delete from temo.usuario_mfa where id_usuario=$1',[users.JEFA]);
    await assert.rejects(auth.validate(signed.token),denied);
  });
  await t.test('session ceases to be valid if the owner changes or the row disappears',async()=>{
    const {rows:[row]}=await admin.query('select public_id from session_lab.sessions where user_id=$1',[users.TRANSFERISTA]);
    const loginResult=await login('TRANSFERISTA');
    await admin.query('update session_lab.sessions set user_id=$1 where user_id=$2 and public_id<>$3',
      [users.CAJERO,users.TRANSFERISTA,row.public_id]);
    await assert.rejects(auth.validate(loginResult.token),denied);
    await admin.query('delete from session_lab.sessions where role_code=$1 and user_id=$2',['TRANSFERISTA',users.CAJERO]);
    await assert.rejects(auth.validate(loginResult.token),denied);
  });
  await t.test('expired during database wait is denied after lookup',async()=>{
    const delayed=sessionLab({query:async(sql,params)=>{
      const result=await db.query(sql,params);
      Date.now=()=>instant+46801000;
      return result;
    }},shared,mfaKey);
    try{await assert.rejects(delayed.validate(a.token),denied);}finally{Date.now=realNow;}
  });
  await t.test('inactive role invalidates otherwise current sessions',async()=>{
    await admin.query("update temo.roles set estado='INACTIVO' where codigo='CAJERO'");
    try{await assert.rejects(auth.validate(a.token),denied);}
    finally{await admin.query("update temo.roles set estado='ACTIVO' where codigo='CAJERO'");}
  });
  await t.test('one revoked row is denied across processes without losing the other session',async()=>{
    await admin.query(`update session_lab.sessions set revoked_at=clock_timestamp() where public_id=(
      select public_id from session_lab.sessions where user_id=$1 limit 1)`,[users.CAJERO]);
    const statuses=await verifyInChild({role,key,shared,mfaKey,tokens:[a.token,b.token]});
    assert.equal(statuses.filter(Boolean).length,1);
    for(const [i,entry] of [a,b].entries()){
      if(statuses[i])assert.equal((await auth.validate(entry.token)).id,users.CAJERO);
      else await assert.rejects(auth.validate(entry.token),denied);
    }
  });
  await t.test('global version change invalidates both and a new login succeeds',async()=>{
    await admin.query('update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[users.CAJERO]);
    assert.deepEqual(await verifyInChild({role,key,shared,mfaKey,tokens:[a.token,b.token]}),[false,false]);
    assert.equal((await auth.validate((await login('CAJERO')).token)).sessionVersion,2);
  });
  let adminToken;
  await t.test('SEG-10C: isolated session closure transactions',async t=>{
    adminToken=await require('./helpers/session-lab-close-cases.cjs')({t,auth,admin,db,users,login,role,shared,mfaKey,key,verifyInChild,passwordQA});
  });
  await t.test('SEG-10D: individual session boundaries for live services',async t=>{
    await require('./helpers/session-lab-operation-cases.cjs')({t,auth,admin,db,users,login,role,adminToken,shared,mfaKey,passwordQA});
  });
  await t.test('SEG-10E inventory',async t=>{
    await require('./helpers/session-lab-inventory-cases.cjs')({t,auth,admin,db,users,login,adminToken,passwordQA,ip});
  });
  await t.test('SEG-10F web',async t=>{
    await require('./helpers/session-lab-web-cases.cjs')({t,auth,admin,users,login,adminToken,mfaKey});
  });
  await t.test('SEG-12A incident response',async t=>{
    await require('./helpers/security-incident-drill.cjs')({t,auth,admin,db,users,role,key,shared,mfaKey,verifyInChild,login,passwordQA});
  });
 }finally{
  try{await db?.onModuleDestroy();}finally{
   await admin.end();
   if(fs.existsSync(path.join(dir,'postmaster.pid')))stop();
   assert.equal(fs.existsSync(path.join(dir,'postmaster.pid')),false);
   if(path.dirname(dir)===root&&/^seg03c-[a-zA-Z0-9]+$/.test(path.basename(dir)))fs.rmSync(dir,{recursive:true});
  }
 }
});
