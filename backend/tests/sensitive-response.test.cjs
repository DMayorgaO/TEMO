const test=require('node:test'),assert=require('node:assert/strict');const {of,throwError,lastValueFrom}=require('rxjs');
const {randomUUID}=require('node:crypto');const {SensitiveResponseInterceptor}=require('../dist/common/sensitive-response.interceptor');
const {SensitiveReadInterceptor}=require('../dist/common/errors/sensitive-read.interceptor');
const {runSessionOperationScope:scope,bindVerifiedSessionExpiry:bind}=require('../dist/common/session-operation-scope');
const actor={id:randomUUID(),roleCode:'CAJERO',sessionVersion:1,mustChangePassword:false};
const host=(user=actor,method='GET',path='/api/transactions/table')=>({switchToHttp:()=>({getRequest:()=>({user,method,route:{path}})})});
const denied=e=>e.getStatus?.()===401;

test('sensitive delivery is revalidated on every GET and HEAD without changing report data',async()=>{
 let reads=0;const guard=new SensitiveResponseInterceptor({query:async(sql,args)=>{reads++;assert.deepEqual(args,[actor.id,1,'CAJERO']);assert.ok(!sql.includes('contrasena_hash'));return {rowCount:1};}});
 const payload={rows:[{private:'synthetic'}],total:400,totals:{NIO:100,USD:50}};
 for(const method of ['GET','HEAD'])for(let i=0;i<2;i++)assert.equal(await lastValueFrom(guard.intercept(host(actor,method),{handle:()=>of(payload)})),payload);
 assert.equal(reads,4);
});

test('missing identity, version and unsupported roles cannot receive sensitive data',async()=>{
 let queries=0;const guard=new SensitiveResponseInterceptor({query:async()=>{queries++;return {rowCount:1};}});
 for(const user of [null,{...actor,id:'bad'},{...actor,roleCode:'CUSTOM'},{...actor,mustChangePassword:true},...([undefined,null,'1',-1,1.5,NaN,Infinity,2147483648].map(sessionVersion=>({...actor,sessionVersion})))])await assert.rejects(lastValueFrom(guard.intercept(host(user),{handle:()=>of({private:'sentinel'})})),denied);
 assert.equal(queries,0);
});

test('revoked or unavailable identity never emits payload or records successful reading',async()=>{
 for(const state of ['revoked','database-error']){
  let auditWrites=0;const db={query:async sql=>{if(sql.includes('insert into')){auditWrites++;return {rowCount:1};}if(state==='database-error')throw Error('synthetic database failure');return {rowCount:0};}};
  const guard=new SensitiveResponseInterceptor(db),audit=new SensitiveReadInterceptor(db);let emitted=0;
  const stream=audit.intercept(host(),{handle:()=>guard.intercept(host(),{handle:()=>of({private:'sentinel'})})});
  await new Promise(resolve=>stream.subscribe({next:()=>emitted++,error:resolve}));assert.equal(emitted,0);assert.equal(auditWrites,0);
 }
});

test('expiry during final identity query blocks delivery; writes and failed handlers retain their own flow',async()=>{
 const realNow=Date.now;let now=Date.UTC(2026,10,30,12);Date.now=()=>now;
 try{
  let queries=0;const guard=new SensitiveResponseInterceptor({query:async()=>{queries++;now+=10000;return {rowCount:1};}});
  await scope(async()=>{bind(now/1000+10);await assert.rejects(lastValueFrom(guard.intercept(host(),{handle:()=>of({private:'sentinel'})})),denied);});
  for(const [method,path] of [['POST','/api/transactions/batch'],['POST','/api/transactions/export'],['GET','/api/auth/me'],['GET','/api/health']])assert.deepEqual(await lastValueFrom(guard.intercept(host(actor,method,path),{handle:()=>of({ok:true})})),{ok:true});
  await assert.rejects(lastValueFrom(guard.intercept(host(),{handle:()=>throwError(()=>Error('original failure'))})),/original failure/);assert.equal(queries,1);
 }finally{Date.now=realNow;}
});

test('preview: late identity changes prevent sensitive delivery for each operational role',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const {Client}=require('pg');const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview'});await c.connect();await c.query('begin');
 try{
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  const guard=new SensitiveResponseInterceptor({query:(sql,args)=>c.query(sql,args)});
  for(const role of ['JEFA','CAJERO','TRANSFERISTA']){
   const user=(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
    select id_rol,'Read','QA',$1,'not-a-login-credential',false from temo.roles where codigo=$2
    returning id_usuario as id,version_sesion as "sessionVersion",false as "mustChangePassword"`,['read_'+randomUUID().replaceAll('-',''),role])).rows[0];user.roleCode=role;
   if(role==='JEFA')await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[user.id]);
   const payload=[{private:'synthetic-content'}];const read=()=>lastValueFrom(guard.intercept(host(user),{handle:()=>of(payload)}));
   await t.test(role+' valid data is unchanged',async()=>assert.equal(await read(),payload));
   for(const [label,sql,args] of [
    ['revocation','update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[user.id]],
    ['disabled account',"update temo.usuarios set estado='INACTIVO' where id_usuario=$1",[user.id]],
    ['disabled role',"update temo.roles set estado='INACTIVO' where codigo=$1",[role]],
    ['password requirement','update temo.usuarios set debe_cambiar_contrasena=true where id_usuario=$1',[user.id]],
    ['changed role',"update temo.usuarios set id_rol=(select id_rol from temo.roles where codigo=$2) where id_usuario=$1",[user.id,role==='JEFA'?'CAJERO':'JEFA']],
    ...(role==='JEFA'?[['MFA removed','delete from temo.usuario_mfa where id_usuario=$1',[user.id]]]:[]),
   ])await t.test(role+' '+label,async()=>{await c.query('savepoint scenario');try{await c.query(sql,args);await assert.rejects(read(),denied);}finally{await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}});
  }
 }finally{await c.query('rollback');await c.end();}
});

test('preview HTTP: revocation after report preparation withholds payload and success audit',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 require('reflect-metadata');const {Controller,Get,Module}=require('@nestjs/common');const {NestFactory,Reflector}=require('@nestjs/core');
 const {Client}=require('pg'),{AuthService}=require('../dist/modules/auth/auth.service'),{AuthGuard}=require('../dist/modules/auth/auth.guard');
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview'});await c.connect();await c.query('begin');
 let app,release,entered,failDelivery=false;const outstanding=[];
 try{
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  const user=(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
   select id_rol,'Delivery','QA',$1,'not-a-login-credential',false from temo.roles where codigo='JEFA'
   returning id_usuario as id,usuario as username,version_sesion as "sessionVersion"`,['delivery_'+randomUUID().replaceAll('-','')])).rows[0];user.roleCode='JEFA';
  await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[user.id]);
  const db={query:async(sql,args)=>{if(failDelivery&&sql.startsWith('select 1 from temo.usuarios'))throw Error('synthetic private database failure');return c.query(sql,args);}};
  const auth=new AuthService(db,{get:(k,d)=>k==='AUTH_SECRET'?'synthetic-http-delivery-secret-2026':d});
  const payload={rows:[{customer:'PRIVATE_SYNTHETIC_REPORT'}],total:1,totals:{NIO:100,USD:20}};
  class FixtureController{async table(){await new Promise(r=>{release=r;entered();});return payload;}}
  Controller('transactions')(FixtureController);Get('table')(FixtureController.prototype,'table',Object.getOwnPropertyDescriptor(FixtureController.prototype,'table'));class Fixture{}Module({controllers:[FixtureController]})(Fixture);
  app=await NestFactory.create(Fixture,{logger:false});app.setGlobalPrefix('api');app.use((req,res,next)=>scope(next));app.useGlobalGuards(new AuthGuard(new Reflector(),auth));
  app.useGlobalInterceptors(new SensitiveReadInterceptor(db),new SensitiveResponseInterceptor(db));await app.listen(0,'127.0.0.1');const base=await app.getUrl();
  const auditCount=async()=>(await c.query("select count(*)::int as n from temo.bitacora where id_usuario=$1 and datos_nuevos->>'evento'='LECTURA_SENSIBLE'",[user.id])).rows[0].n;
  for(const role of ['JEFA','CAJERO','TRANSFERISTA']){
   if(role!=='JEFA')Object.assign(user,(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
    select id_rol,'Delivery','QA',$1,'not-a-login-credential',false from temo.roles where codigo=$2
    returning id_usuario as id,usuario as username,version_sesion as "sessionVersion"`,['delivery_'+randomUUID().replaceAll('-',''),role])).rows[0]);
   await c.query('update temo.usuarios set id_rol=(select id_rol from temo.roles where codigo=$2) where id_usuario=$1',[user.id,role]);
   user.roleCode=role;const token=auth.issueToken(user);
   for(const method of ['GET','HEAD'])for(const [label,sql] of [
    ['valid',null],
    ['revoked','update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1'],
    ['inactive',"update temo.usuarios set estado='INACTIVO' where id_usuario=$1"],
    ['password required','update temo.usuarios set debe_cambiar_contrasena=true where id_usuario=$1'],
    ['role changed',`update temo.usuarios set id_rol=(select id_rol from temo.roles where codigo='${role==='JEFA'?'CAJERO':'JEFA'}') where id_usuario=$1`],
    ['role disabled',"update temo.roles set estado='INACTIVO' where id_rol=(select id_rol from temo.usuarios where id_usuario=$1)"],
    ...(role==='JEFA'?[['MFA removed','delete from temo.usuario_mfa where id_usuario=$1']]:[]),
    ['identity lookup failed',null],
   ])await t.test(`${role} ${method} ${label} after preparation`,async()=>{
   await c.query('savepoint scenario');const before=await auditCount();
   try{
    const prepared=new Promise(r=>entered=r);const pending=fetch(base+'/api/transactions/table',{method,headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});outstanding.push(pending);
    await Promise.race([prepared,pending.then(()=>{throw Error('handler was not reached');})]);
    if(sql)await c.query(sql,[user.id]);else failDelivery=label==='identity lookup failed';release();const response=await pending;
    assert.equal(response.status,label==='valid'?200:sql?401:500,label);
    const body=await response.text();
    if(label==='valid'){
     if(method==='GET')assert.deepEqual(JSON.parse(body),payload);else assert.equal(body,'');
     assert.equal(await auditCount(),before+1);
    }else{assert.ok(!body.includes('PRIVATE_SYNTHETIC_REPORT'));assert.equal(await auditCount(),before,label);}
   }finally{failDelivery=false;release?.();await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}
   });
  }
 }finally{release?.();await Promise.allSettled(outstanding);if(app)await app.close();await c.query('rollback');await c.end();}
});

test('preview: revocation committed by an independent SQL connection blocks an in-flight response',{skip:!process.env.TEMO_TEST_PREVIEW},async()=>{
 const {Client}=require('pg'),{Subject}=require('rxjs');const {DatabaseService}=require('../dist/modules/database/database.service');const {AuthService}=require('../dist/modules/auth/auth.service');
 const settings={APP_ENV:'development',DATABASE_URL:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',DATABASE_SSL:'false',DATABASE_POOL_MAX:1,AUTH_SECRET:'synthetic-concurrent-delivery-secret-2026'};
 const config={get:(k,d)=>settings[k]??d},db=new DatabaseService(config),writer=new Client({connectionString:settings.DATABASE_URL});await writer.connect();let user;
 try{
  user=(await writer.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
   select id_rol,'Concurrent delivery','QA',$1,'not-a-login-credential',false from temo.roles where codigo='CAJERO'
   returning id_usuario as id,usuario as username,version_sesion as "sessionVersion"`,['delivery_concurrent_'+randomUUID().replaceAll('-','')])).rows[0];user.roleCode='CAJERO';
  const auth=new AuthService(db,config),token=auth.issueToken(user);
  await scope(async()=>{
   const verified=await auth.validateAccessToken(token),source=new Subject();
   const result=lastValueFrom(new SensitiveResponseInterceptor(db).intercept(host(verified),{handle:()=>source}));const rejected=assert.rejects(result,denied);
   await writer.query('update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[user.id]);
   source.next({private:'SYNTHETIC_PREPARED_REPORT'});source.complete();await rejected;
  });
  assert.equal((await db.query('select 1 as healthy')).rows[0].healthy,1);
 }finally{if(user)await writer.query('delete from temo.usuarios where id_usuario=$1',[user.id]);await writer.end();await db.onModuleDestroy();}
});
