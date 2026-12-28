const test=require('node:test');
const assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const {project}=require('../../scripts/check-report-capacity.cjs');
const config=value=>({services:[{name:'temo-api',type:'web',envVars:[{key:'DATABASE_POOL_MAX',value}]}]});

test('planning includes overlap and does not count exports twice',()=>{
  const single=project(config('5'),1),two=project(config('5'),1,1);
  assert.equal(single.apiPoolConnections,5);
  assert.equal(single.coordinationReview,false);
  assert.equal(two.coordinationReview,true);
  assert.equal(two.apiPoolConnections,10);
  assert.equal(two.concurrentReports,32);
  assert.equal(two.concurrentReportsPerActor,8);
  assert.equal(two.concurrentExportsPerActor,4);
  assert.equal(two.exportsPerActorAcrossLocalWindows,60);
  assert.equal(two.windowSeconds,60);
  assert.equal(two.sharedCounters,false);
});
test('ambiguous configuration or invalid process counts do not produce estimates',()=>{
  for(const count of [undefined,0,-1,1.5,Number.MAX_SAFE_INTEGER])assert.throws(()=>project(config(5),count));
  for(const overlap of [-1,1.1,NaN])assert.throws(()=>project(config(5),1,overlap));
  for(const value of [null,0,'1.5','21',undefined,[5]])assert.throws(()=>project(config(value),1));
  const duplicate=config(5);duplicate.services.push(...config(10).services);
  assert.throws(()=>project(duplicate,1));
  assert.throws(()=>project({},1));
});
test('two simultaneous Nest processes have independent read and export counters', {timeout:30000},async t=>{
  const workers=[];
  const held=[];
  const stopped=[];
  const timeout=AbortSignal.timeout(24000);
  try{
    for(let i=0;i<2;i++){
      const child=fork(require.resolve('./helpers/report-capacity-worker.cjs'),[],{
        execArgv:[],windowsHide:true,env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH},
        signal:timeout
      });
      workers.push(child);
      let done=false;
      held.push(new Promise((resolve,reject)=>{
        child.on('message',message=>{
          if(message.stage==='held')resolve(message);
          if(message.stage==='done')done=true;
        });
        child.once('error',reject);
        child.once('exit',()=>reject(Error('Worker exited before reaching capacity')));
      }));
      stopped.push(new Promise(resolve=>child.once('exit',code=>resolve({code,done}))));
    }
    const results=await Promise.all(held);
    assert.notEqual(workers[0].pid,workers[1].pid);
    assert.ok(workers.every(c=>c.connected));
    for(const r of results)assert.deepEqual(r,{stage:'held',actor:4,total:16,exports:2});
    t.diagnostic('Two workers held 32 requests, including 8 for one identity and 4 exports for that identity.');
    for(const child of workers)child.send('release');
    for(const result of await Promise.all(stopped))assert.deepEqual(result,{code:0,done:true});
  }finally{
    for(const child of workers)if(child.exitCode===null&&child.signalCode===null)child.kill();
  }
});
