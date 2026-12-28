const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {SecurityAlerts}=require('../dist/common/security-alerts');
const {deliver}=require('./helpers/alert-receiver-lab.cjs');

function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alert-lab-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:3}));
 const rows=()=>{
  const db=new DatabaseSync(path.join(dir,'alerts.sqlite'),{readOnly:true});
  try{return db.prepare('SELECT id,line FROM alerts').all();}finally{db.close();}
 };
 return {dir,rows};
}
function sample(){
 let line;
 new SecurityAlerts(value=>{line=value;}).observe('EXPORT_ROWS',5000);
 return line;
}
test('receiver restarts after commit without acknowledgement and retries exactly the same alert',async t=>{
 const {dir,rows}=fixture(t);
 const sent=[],accepted=[],jobs=[];
 let current;
 const alerts=new SecurityAlerts((line,id)=>{
  sent.push({id,line});
  const mode=['offline','lost','stale','normal'][sent.length-1];
  current=deliver(dir,line,id,mode).then(status=>{accepted.push(status);});
  return current;
 },()=>0,(run,delay)=>jobs.push({run,delay}));
 alerts.observe('EXPORT_ROWS',5000);
 for(const wait of [1000,5000,15000]){
  await assert.rejects(current,/acknowledgement/);
  assert.equal(alerts.diagnostics().pending,1);
  assert.equal(jobs.length,1);
  const job=jobs.shift();assert.equal(job.delay,wait);job.run();
 }
 await current;
 assert.deepEqual(accepted,['duplicate']);
 assert.equal(sent.length,4);
 for(const msg of sent)assert.deepEqual(msg,sent[0]);
 assert.deepEqual(rows().map(r=>({...r})),[sent[0]]);
 assert.deepEqual(alerts.diagnostics(),{failedAttempts:3,pending:0,discarded:0,recovered:1,coalesced:0});
});
test('concurrent copies coalesce and separate alerts with identical content survive',async t=>{
 const {dir,rows}=fixture(t),line=sample(),id=randomUUID();
 const results=await Promise.all([deliver(dir,line,id),deliver(dir,line,id)]);
 assert.deepEqual(results.sort(),['duplicate','stored']);
 assert.equal(await deliver(dir,line,randomUUID()),'stored');
 assert.equal(rows().length,2);
});
test('conflicting content, private fields, false thresholds and invalid identifiers are rejected',async t=>{
 const {dir,rows}=fixture(t),line=sample(),id=randomUUID();
 await deliver(dir,line,id);
 const data=JSON.parse(line);
 await assert.rejects(deliver(dir,JSON.stringify({...data,signal:'LOGIN_REJECTED',threshold:10}),id));
 for(const text of [JSON.stringify({...data,user:'PRIVATE_SENTINEL'}),JSON.stringify({...data,threshold:1}),
  JSON.stringify({...data,signal:'OTHER'}),'BAD',line.replace('{','{"version":1,')]){
  await assert.rejects(deliver(dir,text,randomUUID()));
 }
 await assert.rejects(deliver(dir,line,'invalid'));
 assert.deepEqual(rows().map(r=>({...r})),[{id,line}]);
});
test('silence and wrong content acknowledgement never count as success',async t=>{
 const {dir,rows}=fixture(t),line=sample(),id=randomUUID();
 await assert.rejects(deliver(dir,line,id,'silent',2000),/timeout/);
 assert.equal(rows().length,1);
 await assert.rejects(deliver(dir,line,id,'wrong'),/invalid alert acknowledgement/);
 assert.equal(await deliver(dir,line,id),'duplicate');
 assert.equal(rows().length,1);
});
test('every supported signal reaches an isolated receiver',async t=>{
 const {dir,rows}=fixture(t),writes=[];
 const alerts=new SecurityAlerts((line,id)=>{
  const result=deliver(dir,line,id);
  writes.push(result);return result;
 });
 for(const signal of ['ACCESO_DENEGADO_FAILED','ACCESO_DENEGADO_OVERLOAD','LECTURA_SENSIBLE_FAILED',
  'LECTURA_SENSIBLE_OVERLOAD','LOGIN_REJECTED','EXPORT_ROWS','EXPORT_AUTHORIZED'])alerts.observe(signal,5000);
 assert.deepEqual(await Promise.all(writes),Array(7).fill('stored'));
 assert.equal(new Set(rows().map(r=>JSON.parse(r.line).signal)).size,7);
 assert.equal(alerts.diagnostics().pending,0);
});
test('a missing acknowledgement on all attempts does not prove loss at the receiver',async t=>{
 const {dir,rows}=fixture(t),jobs=[];
 let attempt;
 const monitor=new SecurityAlerts((line,id)=>attempt=deliver(dir,line,id,'lost'),()=>0,run=>jobs.push(run));
 monitor.observe('ACCESO_DENEGADO_FAILED');
 for(let i=0;i<4;i++){
  await assert.rejects(attempt,/acknowledgement/);
  if(i<3)jobs.shift()();
 }
 assert.equal(jobs.length,0);
 assert.equal(monitor.diagnostics().discarded,1);
 assert.equal(rows().length,1);
});
