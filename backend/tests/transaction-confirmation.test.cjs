const test=require('node:test'),assert=require('node:assert/strict');
const {DatabaseService}=require('../dist/modules/database/database.service');
const values={APP_ENV:'development',DATABASE_URL:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',DATABASE_SSL:'false',DATABASE_POOL_MAX:1};
const config={get:(key,fallback)=>values[key]??fallback};

test('preview: transaction result requires a confirmed COMMIT, never silent rollback',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const db=new DatabaseService(config);
 try{
  // Session-local synthetic tables; no TEMO records are written.
  await db.query('create temporary table commit_fixture(id integer primary key, amount integer check(amount>0))');
  await db.query('create temporary table audit_fixture(id integer primary key, event text not null)');
  for(const [name,failure] of [
   ['constraint rejection',"insert into commit_fixture values(2,-1)"],
   ['mandatory audit rejection',"insert into audit_fixture values(1,null)"],
   ['statement timeout',"select pg_sleep(0.1)"],
  ])await t.test(name+' caught inside work must not become success',async()=>{
   let calls=0;
   await assert.rejects(db.transaction(async client=>{
    calls++;await client.query('insert into commit_fixture values(1,100)');
    if(name==='statement timeout')await client.query("set local statement_timeout='20ms'");
    try{await client.query(failure);}catch{}
    return {saved:true};
   }),e=>e.message==='No fue posible confirmar la transaccion de base de datos.');
   assert.equal(calls,1,'never automatically repeat a financial callback');
   assert.equal((await db.query('select count(*)::int as n from commit_fixture')).rows[0].n,0);
   assert.equal((await db.query('select count(*)::int as n from audit_fixture')).rows[0].n,0);
   assert.equal((await db.query('select 1 as healthy')).rows[0].healthy,1);
  });
  await t.test('savepoint recovery commits both operation and audit once',async()=>{
   const value=await db.transaction(async client=>{
    await client.query('insert into commit_fixture values(1,100)');await client.query('savepoint recoverable');
    try{await client.query('insert into commit_fixture values(1,100)');}catch{await client.query('rollback to savepoint recoverable');}
    await client.query('release savepoint recoverable');await client.query("insert into audit_fixture values(1,'OK')");return {saved:true};
   });assert.deepEqual(value,{saved:true});assert.equal((await db.query('select count(*)::int as n from commit_fixture')).rows[0].n,1);assert.equal((await db.query('select count(*)::int as n from audit_fixture')).rows[0].n,1);
  });
  await t.test('read-only transactions still return their complete result',async()=>{
   const result=await db.transaction(async client=>{await client.query('set transaction isolation level repeatable read read only');return (await client.query('select amount from commit_fixture')).rows;});assert.deepEqual(result,[{amount:100}]);
  });
 }finally{await db.onModuleDestroy();}
});

test('uncertain commit errors discard connection even when rollback responds, without replay',async()=>{
 const db=new DatabaseService(config);await db.pool.end();
 const {EventEmitter}=require('node:events');const client=new EventEmitter(),statements=[],releases=[];let calls=0;
 const original=Error('private transport marker');client.query=async sql=>{statements.push(sql);if(sql==='COMMIT')throw original;return {command:sql};};client.release=value=>releases.push(value);db.pool={connect:async()=>client};
 await assert.rejects(db.transaction(async()=>{calls++;return {saved:true};}),e=>e===original);
 assert.equal(calls,1);assert.deepEqual(statements,['BEGIN','COMMIT','ROLLBACK']);assert.deepEqual(releases,[true]);assert.equal(client.listenerCount('error'),0);
});

test('connection error during work prevents commit and releases once without raw diagnostics',async()=>{
 const db=new DatabaseService(config);await db.pool.end();
 const {EventEmitter}=require('node:events');const client=new EventEmitter(),statements=[],releases=[],messages=[];
 client.query=async sql=>{statements.push(sql);return {command:sql};};client.release=value=>releases.push(value);db.pool={connect:async()=>client};db.logger.warn=message=>messages.push(message);
 await assert.rejects(db.transaction(async()=>{client.emit('error',Error('private connection marker'));return {saved:true};}),/confirmar la transaccion/);
 assert.deepEqual(statements,['BEGIN','ROLLBACK']);assert.deepEqual(releases,[true]);assert.equal(client.listenerCount('error'),0);assert.ok(!JSON.stringify(messages).includes('private connection marker'));
});

test('preview: deferred constraint failure at COMMIT rolls back and reconnects',{skip:!process.env.TEMO_TEST_PREVIEW},async()=>{
 const db=new DatabaseService(config);let calls=0;
 try{
  await assert.rejects(db.transaction(async client=>{
   calls++;await client.query('create temporary table deferred_fixture(id integer unique deferrable initially deferred)');
   await client.query('insert into deferred_fixture values(1),(1)');return {saved:true};
  }),e=>e.code==='23505');
  assert.equal(calls,1);assert.equal((await db.query("select to_regclass('pg_temp.deferred_fixture') as relation")).rows[0].relation,null);
  assert.equal((await db.query('select 1 as healthy')).rows[0].healthy,1);
 }finally{await db.onModuleDestroy();}
});
