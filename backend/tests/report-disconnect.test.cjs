const test=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {EventEmitter}=require('node:events');
const {defer,lastValueFrom,Subject}=require('rxjs');
const {setTimeout:delay}=require('node:timers/promises');
const {ReadWorkloadInterceptor}=require('../dist/common/read-workload.interceptor');
const {reportSignal}=require('../dist/common/report-disconnect');
const {DatabaseService}=require('../dist/modules/database/database.service');

function context(request,response){
  return {switchToHttp:()=>({getRequest:()=>request,getResponse:()=>response})};
}
const request=(method,path)=>({method,user:{id:'synthetic'},route:{path:'/api/'+path}});
test('only heavy GET/HEAD reads react to a premature close and clean listeners',()=>{
  const limiter=new ReadWorkloadInterceptor();
  for(const [method,path,expected] of [
    ['GET','transactions',true],['HEAD','transactions/table',true],['GET','transactions/pending',true],
    ['GET','shifts/dashboard',true],['GET','dollar-purchases',true],['POST','transactions/export-filtered',false],
    ['POST','shifts/dashboard/export',false],['POST','transactions/batch',false],['GET','shifts/current',false],
  ]){
    const req=request(method,path),res=new EventEmitter(),source=new Subject();
    limiter.intercept(context(req,res),{handle:()=>source}).subscribe();
    const signal=reportSignal(req);
    assert.equal(Boolean(signal),expected);
    res.emit('close');
    if(expected){assert.ok(signal.aborted);assert.equal(limiter.active,1);}
    source.complete();
    assert.equal(limiter.active,0);assert.equal(reportSignal(req),undefined);
    assert.equal(res.listenerCount('close'),0);
  }
});

test('completion, disposal and early disconnect have distinct outcomes',()=>{
  for(const state of ['complete','unsubscribe','disconnected']){
    const req=request('GET','transactions/table'),res=new EventEmitter(),source=new Subject();
    res.destroyed=state==='disconnected';
    const sub=new ReadWorkloadInterceptor().intercept(context(req,res),{handle:()=>source}).subscribe();
    const signal=reportSignal(req);
    if(state==='unsubscribe')sub.unsubscribe();else source.complete();
    assert.equal(signal.aborted,state!=='complete');
    assert.equal(res.listenerCount('close'),0);
  }
});

function database(max,timeout=5000){
  const options={APP_ENV:'development',DATABASE_URL:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',
    DATABASE_SSL:'false',DATABASE_POOL_MAX:max,DATABASE_STATEMENT_TIMEOUT_MS:timeout};
  return new DatabaseService({get:(k,f)=>options[k]??f});
}
async function until(predicate){
  for(let i=0;i<150;i++){if(await predicate())return;await delay(20);}
  assert.fail('Timed out waiting for synthetic state');
}
const preview={skip:!process.env.TEMO_TEST_PREVIEW};
test('loopback HTTP disconnect stops active SQL, not a parallel write, and drains pooled sessions',preview,async()=>{
  const db=database(4),limiter=new ReadWorkloadInterceptor();
  const writer=await db.pool.connect();
  const server=http.createServer();
  let outcome,signal;
  try{
    await writer.query('create temporary table qa_disconnect(i int)');
    await writer.query('begin');
    await writer.query('insert into pg_temp.qa_disconnect values (1)');
    const warm=await Promise.all([db.pool.connect(),db.pool.connect()]);
    warm.forEach(c=>c.release());
    server.on('request',(req,res)=>{
      req.user={id:'fixture'};req.route={path:'/api/transactions/pending'};
      outcome=lastValueFrom(limiter.intercept(context(req,res),{handle:()=>defer(async()=>{
        signal=reportSignal(req);
        return db.query('select pg_sleep(4) as qa_slow_report',[],signal);
      })})).then(()=>200,e=>e.getStatus?.()??500);
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const call=http.get('http://127.0.0.1:'+server.address().port+'/api/transactions/pending');
    call.on('error',()=>{});
    try{
      const running=async()=> (await writer.query("select count(*)::int n from pg_stat_activity where datname=current_database() and state='active' and query like '/*temo-read-%qa_slow_report%'")).rows[0].n;
      await until(async()=>{await writer.query('select pg_stat_clear_snapshot()');return await running()===1;});
      const start=performance.now();
      call.destroy();
      assert.equal(await outcome,499);
      assert.ok(performance.now()-start<2500);
      assert.ok(signal.aborted);
      assert.equal(limiter.active,0);
      await writer.query('commit');
      assert.equal(await running(),0);
      assert.equal((await writer.query('select i from pg_temp.qa_disconnect')).rows[0].i,1);
      assert.equal((await db.query('select 1 ok')).rows[0].ok,1);
    }finally{call.destroy();}
  }finally{
    server.close();server.closeAllConnections();await outcome;
    await writer.query('rollback');writer.release(true);await db.onModuleDestroy();
  }
});

test('abort before checkout and while queued never starts work',preview,async()=>{
  const db=database(1),held=await db.pool.connect();
  let calls=0,released=false;
  try{
    const controller=new AbortController();
    const task=db.transaction(async()=>{calls++;},controller.signal);
    await until(()=>db.pool.waitingCount===1);
    controller.abort();held.release();released=true;
    await assert.rejects(task,e=>e.getStatus()===499);
    await assert.rejects(db.transaction(async()=>{calls++;},controller.signal),e=>e.getStatus()===499);
    assert.equal(calls,0);assert.equal(db.pool.idleCount,1);assert.equal(db.pool.waitingCount,0);
  }finally{if(!released)held.release();await db.onModuleDestroy();}
});

test('full pool uses statement timeout without extra connections and never starts the next step',preview,async()=>{
  const db=database(1,1000),controller=new AbortController();
  let steps=0;
  try{
    const start=performance.now();
    await assert.rejects(db.transaction(async client=>{
      const timer=setTimeout(()=>controller.abort(),100);
      try{await client.query('select pg_sleep(5)');steps++;}finally{clearTimeout(timer);}
    },controller.signal),e=>e.getStatus()===499);
    assert.ok(performance.now()-start<3500);
    assert.equal(steps,0);assert.equal(db.pool.totalCount,1);assert.equal(db.pool.idleCount,1);
    assert.equal((await db.query('select 2 ok')).rows[0].ok,2);
  }finally{await db.onModuleDestroy();}
});
test('read scope enforces read-only, preserves dashboard isolation and releases after errors',preview,async()=>{
  const db=database(2),signal=new AbortController().signal;
  try{
    await db.transaction(async c=>{
      await c.query('set transaction isolation level repeatable read read only');
      assert.equal((await c.query('show transaction_read_only')).rows[0].transaction_read_only,'on');
    },signal);
    await assert.rejects(db.query('select 1/0',[],signal),e=>e.code==='22012');
    assert.equal((await db.query('show transaction_read_only')).rows[0].transaction_read_only,'off');
  }finally{await db.onModuleDestroy();}
});
