// Local preview only. No HTTP, user records or external services.
const assert=require('node:assert/strict');
const {setup,actor}=require('./benchmark-pending-capacity.cjs');
const {DatabaseService}=require('../backend/dist/modules/database/database.service');
const {readPendingPage}=require('../backend/dist/modules/transactions/pending-table.query');
const config={APP_ENV:'development',DATABASE_URL:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',
  DATABASE_SSL:'false',DATABASE_POOL_MAX:2,DATABASE_STATEMENT_TIMEOUT_MS:10000};
async function run(){
  const service=new DatabaseService({get:(k,f)=>config[k]??f});
  try{
    await setup(service.pool,10000);
    const db={query:(sql,args,signal)=>service.query(sql.replaceAll('temo.','pg_temp.'),args,signal)};
    const samples=[[],[]];
    let reference;
    for(let i=0;i<=20;i++){
      for(const variant of i%2?[0,1]:[1,0]){
        const signal=variant?new AbortController().signal:undefined;
        const start=performance.now();
        const result=await readPendingPage(db,actor,{limit:'10'},signal);
        const elapsed=performance.now()-start;
        assert.equal(result.total,10000);
        assert.equal(result.rows.length,10);
        // Each pool session has distinct random fixture IDs and timestamps.
        const projected={summary:result.summary,ids:result.rows.map(r=>r.id)};
        reference??=projected;
        assert.deepEqual(projected,reference);
        if(i)samples[variant].push(elapsed);
      }
    }
    for(const [i,series] of samples.entries()){
      series.sort((a,b)=>a-b);
      console.log(JSON.stringify({cancellable:Boolean(i),samples:series.length,p50Ms:+series[9].toFixed(1),p95Ms:+series[18].toFixed(1)}));
    }
  }finally{await service.onModuleDestroy();}
}
run().catch(error=>{console.error(error.code||error.name);process.exitCode=1;});
