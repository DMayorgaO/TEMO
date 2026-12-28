const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const lab=require('./helpers/restart-lab.cjs');
const row={id:'qa-id',shift:'qa-shift',direction:'SALE',currency:'USD',amount:'1.2300'};
const prepare={kind:'prepare',ref:'qa-ref',row};
const confirm={...prepare,kind:'confirm'};

for(const interrupt of ['data','pin']){
  test('restart refuses incomplete checkpoint after '+interrupt,t=>{
    const {run}=lab(t);
    run({events:[prepare]});
    assert.throws(()=>run({events:[confirm],interrupt}),/INTERRUPTED/);
    assert.throws(()=>run({}),/EVIDENCE_UNAVAILABLE/);
    assert.throws(()=>run({events:[confirm]}),/EVIDENCE_UNAVAILABLE/);
  });
}
test('unresolved intent blocks reconciliation; lost acknowledgement survives restart',t=>{
  const {run}=lab(t);
  run({events:[prepare]});
  assert.deepEqual(run({}),{count:0,unresolved:['qa-ref']});
  assert.throws(()=>run({restored:[]}),/EVIDENCE_UNAVAILABLE/);
  assert.throws(()=>run({events:[confirm],interrupt:'ack'}),/INTERRUPTED/);
  assert.deepEqual(run({restored:[row]}),{count:1,restored:1,unresolved:[],
    issues:{missing:0,duplicate:0,unexpected:0,changed:0}});
});
test('older matching data and hashes fail against current witness',t=>{
  const {root,run}=lab(t);
  run({events:[prepare,confirm]});
  assert.equal(run({}).count,1);
  for(const dir of ['pins','data'])fs.unlinkSync(path.join(root,dir,'1'));
  assert.throws(()=>run({}),/EVIDENCE_UNAVAILABLE/);
});
test('substituted data and matching hashes fail with independent witness',t=>{
  const a=lab(t),b=lab(t);
  fs.copyFileSync(path.join(a.root,'keys/key'),path.join(b.root,'keys/key'));
  a.run({events:[prepare,confirm]});
  b.run({events:[prepare,confirm]});
  for(const dir of ['pins','data'])fs.copyFileSync(path.join(a.root,dir,'1'),path.join(b.root,dir,'1'));
  assert.throws(()=>b.run({}),/EVIDENCE_UNAVAILABLE/);
});
for(const file of ['keys/key','pins/0','witness/end0','data/0']){
  test('missing '+file+' prevents recovery',t=>{
    const {root,run}=lab(t);
    run({events:[prepare,confirm]});
    fs.unlinkSync(path.join(root,file));
    assert.throws(()=>run({}),/EVIDENCE_UNAVAILABLE/);
  });
}
