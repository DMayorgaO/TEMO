const test=require('node:test'),assert=require('node:assert/strict');
const {SecurityAlerts,securityAlerts}=require('../dist/common/security-alerts');
const {recordAuthorizedExport,recordRequestedExport}=require('../dist/common/export-selection');
const {AuthService}=require('../dist/modules/auth/auth.service');
const {DeniedAccessAudit}=require('../dist/common/errors/denied-access-audit');
test('rolling minute expires, suppresses bursts and resets on restart',()=>{
 let now=0;const out=[],create=()=>new SecurityAlerts(line=>out.push(JSON.parse(line)),()=>now);
 const monitor=create();
 monitor.observe('EXPORT_ROWS',4999);now=60000;monitor.observe('EXPORT_ROWS',1);
 assert.equal(out.length,0);
 monitor.observe('EXPORT_ROWS',4999);
 for(let i=0;i<10000;i++)monitor.observe('EXPORT_ROWS',5000);
 assert.equal(out.length,1);
 const fresh=create();fresh.observe('EXPORT_ROWS',1);
 assert.equal(out.length,1);
 now+=60000;monitor.observe('EXPORT_ROWS',5000);
 assert.equal(out.length,2);
});
test('recovers original alert without further traffic and preserves its timestamp',()=>{
 const jobs=[],lines=[];
 const monitor=new SecurityAlerts(line=>{lines.push(line);if(lines.length===1)throw Error('private');},()=>0,
  (work,ms)=>jobs.push({work,ms}));
 monitor.observe('EXPORT_ROWS',5000);
 assert.equal(jobs.length,1);assert.equal(jobs[0].ms,1000);
 assert.equal(monitor.diagnostics().pending,1);
 jobs.shift().work();
 assert.equal(lines.length,2);assert.equal(lines[0],lines[1]);
 assert.deepEqual(monitor.diagnostics(),{pending:0,failedAttempts:1,recovered:1,discarded:0,coalesced:0});
});
test('outage has bounded retries per signal, no exception text, clean restart',()=>{
 const jobs=[],delays=[];
 let now=0;
 const monitor=new SecurityAlerts(()=>{throw Error('PRIVATE_SENTINEL');},()=>now,(work,ms)=>{jobs.push(work);delays.push(ms);});
 for(let i=0;i<10000;i++)monitor.observe('LECTURA_SENSIBLE_FAILED');
 monitor.observe('ACCESO_DENEGADO_OVERLOAD');
 assert.equal(jobs.length,2);
 while(jobs.length)jobs.shift()();
 assert.deepEqual(delays,[1000,1000,5000,5000,15000,15000]);
 assert.deepEqual(monitor.diagnostics(),{pending:0,failedAttempts:8,recovered:0,discarded:2,coalesced:0});
 assert.equal(new SecurityAlerts().diagnostics().discarded,0);
 now=60000;monitor.observe('LECTURA_SENSIBLE_FAILED');assert.equal(jobs.length,1);
});
test('a slow asynchronous writer is isolated per signal and rejection is handled',async()=>{
 const jobs=[];let now=0,reject;
 const monitor=new SecurityAlerts(()=>new Promise((_,fail)=>{reject=fail;}),()=>now,work=>jobs.push(work));
 monitor.observe('EXPORT_ROWS',5000);
 now=60000;monitor.observe('EXPORT_ROWS',5000);
 assert.equal(monitor.diagnostics().coalesced,1);
 reject(Error('private'));await Promise.resolve();
 assert.equal(jobs.length,1);assert.equal(monitor.diagnostics().failedAttempts,1);
});
test('unavailable timer does not propagate to caller',()=>{
 const monitor=new SecurityAlerts(()=>{throw Error();},()=>0,()=>{throw Error();});
 monitor.observe('ACCESO_DENEGADO_FAILED');
 assert.equal(monitor.diagnostics().discarded,1);assert.equal(monitor.diagnostics().pending,0);
});
test('committed export counts only verified volumes and never private fields',async t=>{
 const lines=[];t.mock.method(securityAlerts,'write',line=>lines.push(JSON.parse(line)));
 const request={user:{id:'private',roleCode:'CAJERO',sessionVersion:1},ip:'127.0.0.1'};
 const db={transaction:async fn=>fn({query:async()=>({rowCount:1})})};
 const args=[request,'Transacciones','PDF',1000];
 for(let i=0;i<5;i++)await recordRequestedExport(db,...args);
 await assert.rejects(recordAuthorizedExport({transaction:async fn=>{await db.transaction(fn);throw Error('rollback');}},...args),/rollback/);
 for(let i=0;i<4;i++)await recordAuthorizedExport(db,...args);
 assert.equal(lines.length,0);
 await recordAuthorizedExport(db,...args);
 assert.deepEqual(lines.map(x=>x.signal),['EXPORT_AUTHORIZED','EXPORT_ROWS']);
 for(const line of lines)assert.deepEqual(Object.keys(line).sort(),['at','event','signal','threshold','version','windowMs']);
});
test('login rejection does not expose identity',async t=>{
 const out=[];t.mock.method(securityAlerts,'write',line=>out.push(line));
 const auth=new AuthService({transaction:async()=>({valid:false})},{get:(k,d)=>k==='AUTH_SECRET'?'x'.repeat(40):d});
 for(let i=0;i<10;i++)await assert.rejects(auth.login('private','private','',''),e=>e.getStatus()===401);
 assert.equal(out.length,1);assert.equal(JSON.parse(out[0]).signal,'LOGIN_REJECTED');assert.ok(!out[0].includes('private'));
});
test('separate overload and write failure signals without database details',async t=>{
 const out=[];t.mock.method(securityAlerts,'write',line=>out.push(line));
 const audit=new DeniedAccessAudit({query:async()=>{throw Error('private');}},'LECTURA_SENSIBLE');
 audit.logger={warn:()=>{}};
 const args=['00000000-0000-4000-8000-000000000001','GET','/api/catalogs/usuarios',''];
 audit.pending=10;assert.equal(await audit.record(...args),'busy');
 audit.pending=0;assert.equal(await audit.record(...args),'failed');
 assert.deepEqual(out.map(x=>JSON.parse(x).signal),['LECTURA_SENSIBLE_OVERLOAD','LECTURA_SENSIBLE_FAILED']);
 assert.ok(!out.join('').includes('private'));
});
test('real timer retries an isolated failure without another observation',async()=>{
 let calls=0,finish;
 const completed=new Promise(resolve=>{finish=resolve;});
 const monitor=new SecurityAlerts(()=>{if(++calls===1)throw Error('temporary');finish();});
 const timeout=setTimeout(()=>finish(),5000);
 try{
  monitor.observe('LECTURA_SENSIBLE_FAILED');
  await completed;
  assert.equal(calls,2);
  assert.equal(monitor.diagnostics().recovered,1);
  assert.equal(monitor.diagnostics().pending,0);
 }finally{clearTimeout(timeout);}
});
