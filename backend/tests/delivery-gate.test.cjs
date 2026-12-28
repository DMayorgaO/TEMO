const test=require('node:test'),assert=require('node:assert/strict');
const lib=()=>import('../../scripts/lib/delivery-gate.mjs');
const report=(low=0,moderate=0)=>({auditReportVersion:2,metadata:{vulnerabilities:{info:0,low,moderate,high:0,critical:0,total:low+moderate}}});
const fixture=()=>({
 source:()=>({base:'a'.repeat(40),branch:'develop',changed:[],deleted:[]}),
 build(){},lint(){},tests:()=>({backend:1,frontend:1}),
 artifacts:()=>[{path:'frontend/dist/index.html',sha256:'b'.repeat(64)}],
 audit:runtime=>report(runtime?0:2)
});
test('clean candidate passes without publication',async()=>{
 const {checkDelivery}=await lib();
 const result=await checkDelivery(fixture(),true);
 assert.equal(result.published,false);
 assert.equal(result.mode,'candidate');
 assert.equal(result.full.low,2);
});
test('dirty development cannot approve a revision',async()=>{
 const {checkDelivery}=await lib(),steps=fixture(),source=steps.source();
 steps.source=()=>({...source,changed:['src/file']});
 await assert.rejects(checkDelivery(steps,true));
 assert.equal((await checkDelivery(steps,false)).mode,'development');
});
test('each failed stage blocks delivery',async()=>{
 const {checkDelivery}=await lib();
 for(const name of Object.keys(fixture()))await assert.rejects(checkDelivery({...fixture(),[name](){throw Error('fixture');}},true));
});
test('source and build drift rejected',async()=>{
 const {checkDelivery}=await lib();
 for(const name of ['source','artifacts']){
  const steps=fixture(),initial=steps[name]();let first=true;
  steps[name]=()=>{if(first){first=false;return initial;}return {};};
  await assert.rejects(checkDelivery(steps,true));
 }
});
test('audit must be complete, no runtime findings or moderate tooling findings',async()=>{
 const {auditCounts}=await lib();
 for(const value of [{},report(1),report(0,1),{...report(),error:true}])assert.throws(()=>auditCounts(value,true));
 assert.throws(()=>auditCounts(report(0,1),false));
});
test('empty or partial test evidence is not accepted',async()=>{
 const {testsPassed}=await lib();
 const tap='# tests 1\n# pass 1\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n';
 assert.equal(testsPassed(tap),1);
 for(const text of ['',tap+tap,tap.replaceAll('1','0'),tap.replace('skipped 0','skipped 1')])assert.throws(()=>testsPassed(text));
});
test('web evidence rejects omitted, changed and extra assets',async()=>{
 const {compareWeb}=await lib(),files=fixture().artifacts();
 const hash={asset:'/index.html',sha256:files[0].sha256};
 compareWeb(files,[hash]);
 for(const rows of [[],[hash,hash],[{...hash,sha256:'c'.repeat(64)}]])assert.throws(()=>compareWeb(files,rows));
});
