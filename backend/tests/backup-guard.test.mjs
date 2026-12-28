import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {guarded,journal,inspectDay,fingerprint,unlock} from '../../scripts/lib/backup-guard.mjs';
import {recover} from '../../scripts/lib/backup-b.mjs';

const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:3072});
const pin=fingerprint(publicKey),now=new Date('2026-12-26T12:00Z');
const day='2026-12-26',later=new Date('2026-12-26T12:11Z');
function fixture(t,cap){
  const log=journal(':memory:',cap);
  t.after(()=>log.close());
  const objects=new Map();
  return {now,publicKey,pin,log,objects,dump:()=>Buffer.from('PGDMP-unit'),
    store:{read:id=>objects.get(id)??null,createIfAbsent(id,row){if(!objects.has(id))objects.set(id,row);}}};
}
test('private key recovered only from sealed export with matching identity',async t=>{
  const f=fixture(t),passphrase=randomBytes(32);
  const pem=Buffer.from(privateKey.export({type:'pkcs8',format:'pem',cipher:'aes-256-cbc',passphrase}));
  assert.throws(()=>unlock(pem,randomBytes(32),pin));
  assert.throws(()=>unlock(pem,passphrase,'wrong'));
  assert.throws(()=>unlock(Buffer.from(privateKey.export({type:'pkcs8',format:'pem'})),passphrase,pin));
  const result=await guarded(f);
  assert.deepEqual(recover(f.objects.get(result.id).body,result.id,result.sha256,unlock(pem,passphrase,pin)),f.dump());
  passphrase.fill(0);
});
test('untrusted writer key stops before extraction',async t=>{
  const f=fixture(t);
  await assert.rejects(guarded({...f,pin:'other',dump:()=>assert.fail()}),/PUBLIC_KEY/);
  assert.equal(f.objects.size,0);
});
test('size and RSS limits prevent uploads and erase rejected dump',async t=>{
  const f=fixture(t),buf=f.dump();
  await assert.rejects(guarded({...f,dump:()=>buf,maxBytes:6}),/SIZE/);
  assert.ok(buf.every(v=>v===0));
  await assert.rejects(guarded({...f,rssLimit:1}),/MEMORY/);
  assert.equal(f.objects.size,0);
});
test('aborted dump resolved late cannot start a write',async t=>{
  const f=fixture(t),buf=f.dump();
  let finish;
  await assert.rejects(guarded({...f,ms:40,dump:()=>new Promise(resolve=>{finish=resolve;})}),/DEADLINE/);
  finish(buf);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.objects.size,0);
  assert.ok(buf.every(v=>v===0));
});
test('reset after commit reconciles ciphertext without a second write',async t=>{
  const f=fixture(t,429),write=f.store.createIfAbsent;
  f.store.createIfAbsent=(...a)=>{write(...a);throw Object.assign(Error(),{code:'ECONNRESET'});};
  assert.equal((await guarded(f)).status,'verified');
  assert.equal((await guarded(f)).status,'existing');
  assert.deepEqual(f.log.alerts(),[]);
});
test('budget counts failed sends and stops retry',async t=>{
  const f=fixture(t,429);
  let attempts=0;
  f.store.createIfAbsent=()=>{attempts++;throw Object.assign(Error(),{code:'EPIPE'});};
  await assert.rejects(guarded(f),/BUDGET/);
  assert.equal(attempts,1);
});
test('unverified prior object never creates a trusted receipt',async t=>{
  const f=fixture(t),result=await guarded(f),other=fixture(t);
  await assert.rejects(guarded({...f,log:other.log}),/UNCONFIRMED/);
  assert.equal(other.log.receipt(result.id),undefined);
});
test('monitor runs without a writer across local midnight and detects all missed slots',async t=>{
  const {log}=fixture(t);
  await inspectDay({day,now:new Date('2026-12-27T03:00Z'),log,head:()=>null});
  assert.equal(log.alerts().length,8);
  assert.ok(log.alerts().every(a=>a.code==='BACKUP_MISSING'));
});
test('failed HEAD and changed metadata are distinct from missing backups',async t=>{
  const f=fixture(t);
  await guarded(f);
  for(const head of [()=>{throw Error('private');},()=>new Promise(()=>{}),()=>({bytes:0}),()=>null]){
    await inspectDay({day,now:later,log:f.log,head,ms:20});
  }
  assert.deepEqual(f.log.alerts().map(a=>a.code),['CHECK_UNAVAILABLE','BACKUP_UNCONFIRMED','BACKUP_MISSING']);
});
test('durable alerts and quotas survive restart, deduplicate and exclude error details',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'temo-alert-'));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const f=fixture(t),file=join(folder,'qa.sqlite');
  for(let i=0;i<2;i++){
    const log=journal(file,500);
    try{
      await assert.rejects(guarded({...f,log,dump:()=>{throw Error('sensitive');}}),/BACKUP_FAILED/);
      if(i===0)log.reserve('2026-12',450);
      else assert.throws(()=>log.reserve('2026-12',51),/BUDGET/);
      assert.equal(log.alerts().length,1);
      assert.ok(!JSON.stringify(log.alerts()).includes('sensitive'));
    }finally{log.close();}
  }
});

test('blocking extraction over deadline cannot start upload',async t=>{
  const f=fixture(t);
  await assert.rejects(guarded({...f,ms:10,dump:()=>{
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,30);
    return f.dump();
  }}),/DEADLINE/);
  assert.equal(f.objects.size,0);
});
test('upload receives abort on timeout and no receipt is written',async t=>{
  const f=fixture(t);
  let aborted=false;
  f.store.createIfAbsent=(id,row,{signal})=>new Promise(resolve=>{
    signal.addEventListener('abort',()=>{aborted=true;resolve();},{once:true});
  });
  await assert.rejects(guarded({...f,ms:60}),/DEADLINE/);
  assert.equal(aborted,true);
  assert.equal(f.log.receipt(f.log.alerts()[0].id),undefined);
});
