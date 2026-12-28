import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash,randomBytes} from 'node:crypto';
import {times,runSlot,recover,missed,retention} from '../../scripts/lib/backup-b.mjs';

const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:3072});
const now=new Date('2026-12-27T02:00Z');
const payload=Buffer.from('PGDMP-synthetic');
function fixture(){
  const objects=new Map();
  const store={
    read:id=>objects.get(id)??null,
    createIfAbsent(id,r){if(!objects.has(id))objects.set(id,{...r,body:Buffer.from(r.body)});},
  };
  return {objects,store,now,publicKey,dump:()=>Buffer.from(payload)};
}
test('eight Managua points per day, no double booking across year boundary',async()=>{
  const f=fixture();
  for(let i=0;i<48;i++){
    const now=new Date(Date.parse('2026-12-31T06:00Z')+i*1800000);
    await runSlot({...f,now});
  }
  assert.deepEqual([...f.objects.keys()],['0600','0800','1000','1200','1400','1600','1800','2000']
    .map(x=>'backups/v1/2026-12-31T'+x+'.sealed'));
  assert.equal(missed('2026-12-31',new Date('2027-01-01T02:00Z'),new Set(f.objects.keys())).length,0);
});
test('detects missing slots without reporting future ones',()=>{
  assert.equal(missed('2026-12-26',now,new Set()).length,7);
  assert.equal(missed('2026-12-26',new Date(+now+600000),new Set()).length,8);
});
test('late starts use the planned slot only during the grace period',async()=>{
  const f=fixture();
  assert.equal((await runSlot({...f,now:new Date(+now+599999)})).id,'backups/v1/2026-12-26T2000.sealed');
  assert.equal((await runSlot({...f,now:new Date(+now+600000)})).status,'idle');
  assert.equal((await runSlot({...f,now:new Date(+now-1)})).status,'idle');
});
test('same slot is never overwritten or dumped again',async()=>{
  const f=fixture(), first=await runSlot(f);
  assert.equal((await runSlot({...f,now:new Date('2026-12-27T01:30Z')})).status,'idle');
  const second=await runSlot({...f,dump:()=>assert.fail()});
  assert.equal(second.status,'existing');
  assert.equal(second.sha256,first.sha256);
});
test('timeout after write reconciles without another upload',async()=>{
  const f=fixture(), write=f.store.createIfAbsent;
  let calls=0;
  f.store.createIfAbsent=(...args)=>{calls++;write(...args);throw Object.assign(Error(),{code:'TIMEOUT'});};
  assert.equal((await runSlot(f)).status,'verified');
  assert.equal(calls,1);
});
test('missing acknowledgement retries identical bytes then fails closed',async()=>{
  const f=fixture(), hashes=[];
  f.store.createIfAbsent=(_,r)=>hashes.push(r.sha256);
  await assert.rejects(runSlot(f),/UNCONFIRMED/);
  assert.equal(hashes.length,2);
  assert.equal(hashes[0],hashes[1]);
});
test('concurrent writer detects conflict',async()=>{
  const f=fixture(), results=await Promise.allSettled([runSlot(f),runSlot(f)]);
  assert.equal(f.objects.size,1);
  assert.match(results.find(x=>x.status==='rejected').reason.message,/CONFLICT/);
});
test('bad input and storage failures cannot report success',async()=>{
  const f=fixture();
  await assert.rejects(runSlot({...f,dump:()=>Buffer.alloc(12)}),/FORMAT/);
  await assert.rejects(runSlot({...f,publicKey:privateKey}),/PUBLIC_KEY/);
  f.store.createIfAbsent=()=>{throw Error('denied');};
  await assert.rejects(runSlot(f),/denied/);
});
test('authenticated recovery rejects wrong key, swapped slot and tampering',async()=>{
  const f=fixture(),r=await runSlot(f),{body}=f.objects.get(r.id);
  assert.deepEqual(recover(body,r.id,r.sha256,privateKey),payload);
  assert.throws(()=>recover(body,r.id+'x',r.sha256,privateKey));
  assert.throws(()=>recover(body,r.id,r.sha256,generateKeyPairSync('rsa',{modulusLength:3072}).privateKey));
  assert.throws(()=>recover(body.subarray(0,-1),r.id,r.sha256,privateKey));
  body[body.length-1]^=1;
  assert.throws(()=>recover(body,r.id,createHash('sha256').update(body).digest('hex'),privateKey));
  await assert.rejects(runSlot(f),/INTEGRITY/);
});
test('retention is non-destructive and preserves calendar boundaries',()=>{
  const rows=[];
  for(let i=0;i<2200;i++){
    const day=new Date(Date.UTC(2026,11,26-i)).toISOString().slice(0,10);
    for(const time of times)rows.push(day+'T'+time);
  }
  const {keep,review}=retention(rows);
  assert.ok(keep.length<=107);
  assert.equal(keep.length+review.length,rows.length);
  for(const day of ['2022-12-31','2026-01-31','2026-12-20','2026-12-25'])
    assert.ok(keep.includes(day+'T20:00'));
  assert.equal(new Set(keep.map(x=>x.slice(0,4))).size,5);
  assert.equal(keep.slice(0,48).length,48);
});
test('25 MB synthetic object, encrypted size and recovery',async t=>{
  const bytes=Buffer.concat([Buffer.from('PGDMP'),randomBytes(24999995)]);
  const f=fixture(),r=await runSlot({...f,dump:()=>Buffer.from(bytes)});
  assert.deepEqual(recover(f.objects.get(r.id).body,r.id,r.sha256,privateKey),bytes);
  t.diagnostic('encrypted bytes '+r.bytes);
});
