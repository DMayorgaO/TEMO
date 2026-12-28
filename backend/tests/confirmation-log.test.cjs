const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const {append,recover}=require('./helpers/confirmation-log.cjs');

const row={id:'qa-transfer',shift:'qa-shift',amount:'10.2000',direction:'SALE',currency:'USD'};
function fixture(t){
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'seg04j-'));
  const key=randomBytes(32),pins=[];
  t.after(()=>{key.fill(0);fs.rmSync(dir,{recursive:true,force:true});});
  const write=(kind,value=row)=>append(dir,key,pins,{kind,ref:'qa-ref',row:value});
  write('prepare');
  return {read:()=>recover(dir,key,pins),write,dir,pins};
}
test('before commit and after commit without receipt are indistinguishable',t=>{
  const f=fixture(t);
  assert.deepEqual(f.read(),{rows:[],unresolved:['qa-ref']});
});
test('lost acknowledgement and duplicate receipt count once',t=>{
  const f=fixture(t);
  f.write('confirm');
  assert.deepEqual(f.read(),{rows:[row],unresolved:[]});
  f.write('confirm');
  assert.deepEqual(f.read(),{rows:[row],unresolved:[]});
  f.write('confirm',{...row,id:'different'});
  assert.throws(f.read,/CONFLICTING_RECEIPT/);
});
test('changed terms cannot resolve an intent',t=>{
  const f=fixture(t);
  f.write('confirm',{...row,currency:'NIO'});
  assert.throws(f.read,/INTENT_MISMATCH/);
});
test('truncation and uncheckpointed writes stop reconciliation',t=>{
  const f=fixture(t);
  f.write('confirm');
  const pin=f.pins.pop();
  assert.throws(f.read,/INCOMPLETE_LOG/);
  f.pins.push(pin);
  fs.unlinkSync(path.join(f.dir,'1'));
  assert.throws(f.read,/INCOMPLETE_LOG/);
});
test('wrong key and modified content fail closed',t=>{
  const f=fixture(t);
  assert.throws(()=>recover(f.dir,randomBytes(32),f.pins));
  const file=path.join(f.dir,'0');
  assert.equal(fs.readFileSync(file).includes('qa-shift'),false);
  fs.appendFileSync(file,'x');
  assert.throws(f.read,/LOG_MISMATCH/);
});
