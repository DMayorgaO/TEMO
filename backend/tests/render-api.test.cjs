const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const script=path.resolve(__dirname,'../../scripts/check-render-api.mjs');
const api=import('../../scripts/check-render-api.mjs');

test('refuses non-Render environment without revealing configuration',()=>{
 const run=spawnSync(process.execPath,[script,'--render-readonly'],{encoding:'utf8',env:{SystemRoot:process.env.SystemRoot,DATABASE_URL:'PRIVATE_SENTINEL'}});
 assert.equal(run.status,2);
 assert.equal(run.stdout,'');
 assert.doesNotMatch(run.stderr,/PRIVATE_SENTINEL/);
});
test('unknown, absent and false evidence cannot pass',async()=>{
 const {criteriaMet}=await api;
 const ok={nodeVersion:true,mailConfigured:true,sessionHours:true,poolSize:true,
 transportVerified:true,directLogin:true,backendTls:true,restricted:true,draftChecks:true,blockerCount:0};
 assert.ok(criteriaMet(ok));
 for(const k of Object.keys(ok))for(const v of [false,null,undefined,'true',1])assert.equal(criteriaMet({...ok,[k]:v}),false);
});
test('metadata failures roll back and propagate',async()=>{
 const {inspectConnection}=await api;
 const calls=[];
 const client={query:async sql=>{calls.push(sql);if(calls.length===2)throw Error('metadata');}};
 await assert.rejects(inspectConnection(client),/metadata/);
 assert.match(calls[0],/READ ONLY$/);
 assert.equal(calls.at(-1),'ROLLBACK');
});
