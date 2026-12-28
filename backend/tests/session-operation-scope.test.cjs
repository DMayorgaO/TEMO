const test=require('node:test'),assert=require('node:assert/strict');
const {runSessionOperationScope:scope,bindVerifiedSessionExpiry:bind,assertSessionOperationActive:active}=require('../dist/common/session-operation-scope');
const {DatabaseService}=require('../dist/modules/database/database.service');
const {AuthService}=require('../dist/modules/auth/auth.service');
const {randomUUID,randomInt}=require('node:crypto');
const values={APP_ENV:'development',DATABASE_URL:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',DATABASE_SSL:'false',DATABASE_POOL_MAX:1,AUTH_SECRET:'synthetic-operation-scope-secret-2026'};
const config={get:(k,d)=>values[k]??d};const denied=e=>e.getStatus?.()===401;

test('request scopes isolate concurrent deadlines and cannot extend a verified expiry',async()=>{
 const realNow=Date.now;let now=Date.UTC(2026,10,30,12);Date.now=()=>now;
 try{
  let release;const gate=new Promise(r=>release=r);
  const first=scope(async()=>{bind(now/1000+10);bind(now/1000+100);await gate;assert.throws(active,denied);});
  const second=scope(async()=>{bind(now/1000+100);await gate;assert.doesNotThrow(active);});
  now+=10000;release();await Promise.all([first,second]);assert.doesNotThrow(active);
  scope(()=>{for(const value of [null,'1',0,-1,1.5,Infinity,NaN])assert.throws(()=>bind(value),denied);});
  scope(()=>{bind(now/1000-1);scope(()=>assert.doesNotThrow(active));});
 }finally{Date.now=realNow;}
});

test('only verified authentication binds the request deadline',async()=>{
 const realNow=Date.now;let now=Date.UTC(2026,10,30,12);Date.now=()=>now;
 try{
  const row={id:randomUUID(),username:'QA',role_code:'CAJERO',session_version:1,permission_codes:[]};
  const auth=new AuthService({query:async()=>({rows:[row]})},config);
  const token=auth.signToken({sub:row.id,username:row.username,version:1,iat:now/1000,exp:now/1000+10});
  await scope(async()=>{await auth.validateAccessToken(token);now+=10000;assert.throws(active,denied);});
  await scope(async()=>{await assert.rejects(auth.validateAccessToken(token+'tampered'),denied);assert.doesNotThrow(active);});
 }finally{Date.now=realNow;}
});

test('preview: expiration rolls back operation audit and receipt while preserving pool availability',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const db=new DatabaseService(config);const {Client}=require('pg');const locker=new Client({connectionString:values.DATABASE_URL});await locker.connect();
 const realNow=Date.now;let now=Date.UTC(2026,10,30,12);Date.now=()=>now;
 const write=async client=>{for(const table of ['scope_operation','scope_audit','scope_receipt'])await client.query('insert into '+table+' values(1)');};
 const empty=async()=>{for(const table of ['scope_operation','scope_audit','scope_receipt'])assert.equal((await db.query('select count(*)::int as n from '+table)).rows[0].n,0);};
 try{
  for(const table of ['scope_operation','scope_audit','scope_receipt'])await db.query('create temporary table '+table+'(id integer primary key)');
  await t.test('expired before pool acquisition never invokes work',async()=>{
   let calls=0;await scope(async()=>{bind(now/1000);await assert.rejects(db.transaction(async()=>{calls++;}),denied);});assert.equal(calls,0);await empty();
  });
  await t.test('expiration while waiting for pool never invokes work and releases connection',async()=>{
   const held=await db.pool.connect();let calls=0;
   try{const operation=scope(()=>{bind(now/1000+10);return db.transaction(async()=>{calls++;});});const rejection=assert.rejects(operation,denied);assert.equal(db.pool.waitingCount,1);now+=10000;held.release();await rejection;}catch(e){if(db.pool.waitingCount)held.release();throw e;}
   assert.equal(calls,0);await empty();
  });
  await t.test('expired after SQL work rolls back all three effects without replay',async()=>{
   let calls=0;await scope(async()=>{bind(now/1000+10);await assert.rejects(db.transaction(async client=>{calls++;await write(client);now+=10000;return {saved:true};}),denied);});assert.equal(calls,1);await empty();
  });
  await t.test('expiration during a real SQL lock wait rolls back after lock release',async()=>{
   const key=randomInt(100000,2000000000),pid=(await db.query('select pg_backend_pid() as pid')).rows[0].pid;
   await locker.query('begin');await locker.query('select pg_advisory_xact_lock($1)',[key]);
   const operation=scope(()=>{bind(now/1000+10);return db.transaction(async client=>{await write(client);await client.query('select pg_advisory_xact_lock($1)',[key]);return 'saved';});});const rejection=assert.rejects(operation,denied);
   try{const deadline=realNow()+3000;let blocked=false;while(realNow()<deadline){blocked=(await locker.query('select exists(select 1 from pg_locks where pid=$1 and not granted) as waiting',[pid])).rows[0].waiting;if(blocked)break;await new Promise(r=>setTimeout(r,10));}assert.equal(blocked,true);now+=10000;}finally{await locker.query('rollback');}
   await rejection;await empty();
  });
  await t.test('fresh session commits exactly one operation audit and receipt',async()=>{
   const result=await scope(()=>{bind(now/1000+100);return db.transaction(async client=>{await write(client);return {saved:true};});});assert.deepEqual(result,{saved:true});
   for(const table of ['scope_operation','scope_audit','scope_receipt'])assert.equal((await db.query('select count(*)::int as n from '+table)).rows[0].n,1);
  });
  await t.test('public or internal work has no inherited deadline',async()=>{assert.equal(await scope(()=>db.transaction(async()=>42)),42);assert.equal(await db.transaction(async()=>43),43);});
 }finally{Date.now=realNow;await locker.query('rollback');await locker.end();await db.onModuleDestroy();}
});

test('preview HTTP: verified deadlines stay isolated across concurrent requests and public endpoints',{skip:!process.env.TEMO_TEST_PREVIEW},async()=>{
 require('reflect-metadata');const {Controller,Post,Get,Req,Module}=require('@nestjs/common');const {NestFactory,Reflector}=require('@nestjs/core');
 const {AuthGuard}=require('../dist/modules/auth/auth.guard');const {Public}=require('../dist/modules/auth/public.decorator');
 const db=new DatabaseService({...config,get:(k,d)=>k==='DATABASE_POOL_MAX'?2:config.get(k,d)}),realNow=Date.now;let now=Date.UTC(2026,10,30,12);Date.now=()=>now;
 const row={id:randomUUID(),username:'HTTP-QA',role_code:'CAJERO',session_version:1,permission_codes:[]};const auth=new AuthService({query:async()=>({rows:[row]})},config);
 let entered=0,release;const gate=new Promise(r=>release=r);const requests=[];
 class FixtureController{async write(){return db.transaction(async client=>{await client.query('select 1');entered++;await gate;return {saved:true};});}public(){return db.transaction(async()=>({public:true}));}}
 Controller('fixture')(FixtureController);Post('write')(FixtureController.prototype,'write',Object.getOwnPropertyDescriptor(FixtureController.prototype,'write'));Req()(FixtureController.prototype,'write',0);
 Get('public')(FixtureController.prototype,'public',Object.getOwnPropertyDescriptor(FixtureController.prototype,'public'));Public()(FixtureController.prototype,'public',Object.getOwnPropertyDescriptor(FixtureController.prototype,'public'));
 class Fixture{}Module({controllers:[FixtureController]})(Fixture);const app=await NestFactory.create(Fixture,{logger:false});app.setGlobalPrefix('api');app.use((req,res,next)=>scope(next));app.useGlobalGuards(new AuthGuard(new Reflector(),auth));
 try{
  await app.listen(0,'127.0.0.1');const base=await app.getUrl();const token=seconds=>auth.signToken({sub:row.id,username:row.username,version:1,iat:now/1000,exp:now/1000+seconds});
  const short=token(10),long=token(100);for(const value of [short,long])requests.push(fetch(base+'/api/fixture/write',{method:'POST',headers:{authorization:'Bearer '+value,'x-session-expiry':'9999999999'},signal:AbortSignal.timeout(10000)}));
  const timeout=realNow()+3000;while(entered<2&&realNow()<timeout)await new Promise(r=>setTimeout(r,10));assert.equal(entered,2);
  now+=10000;release();const [expired,valid]=await Promise.all(requests);assert.equal(expired.status,401);assert.equal(valid.status,201);assert.deepEqual(await valid.json(),{saved:true});assert.ok(!(await expired.text()).includes('saved'));
  const publicResponse=await fetch(base+'/api/fixture/public',{headers:{authorization:'Bearer '+short}});assert.equal(publicResponse.status,200);assert.deepEqual(await publicResponse.json(),{public:true});
 }finally{release();await Promise.allSettled(requests);Date.now=realNow;await app.close();await db.onModuleDestroy();}
});

test('expiration after BEGIN prevents work, but confirmed COMMIT is never retroactively reported as failed',async()=>{
 const {EventEmitter}=require('node:events');const realNow=Date.now;let now=Date.UTC(2026,10,30,12);Date.now=()=>now;
 try{for(const stage of ['BEGIN','COMMIT']){
  const db=new DatabaseService(config);await db.pool.end();const client=new EventEmitter(),sql=[],released=[];let calls=0;
  client.query=async command=>{sql.push(command);if(command===stage)now+=10000;return {command};};client.release=value=>released.push(value);db.pool={connect:async()=>client};
  const operation=scope(()=>{bind(now/1000+10);return db.transaction(async()=>{calls++;return {saved:true};});});
  if(stage==='BEGIN'){await assert.rejects(operation,denied);assert.equal(calls,0);assert.deepEqual(sql,['BEGIN','ROLLBACK']);}
  else{assert.deepEqual(await operation,{saved:true});assert.equal(calls,1);assert.deepEqual(sql,['BEGIN','COMMIT']);}
  assert.deepEqual(released,[false]);assert.equal(client.listenerCount('error'),0);
 }}finally{Date.now=realNow;}
});
