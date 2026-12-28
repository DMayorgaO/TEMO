import test from 'node:test';import assert from 'node:assert/strict';
import {VolatileDraft} from '../src/utils/volatile-draft.ts';
test('draft recovery is scoped to owner and shift and isolates mutable copies',()=>{const store=new VolatileDraft();const value={requestId:'same',rows:[{amount:'100'}]};store.save('a','shift',value);value.rows[0].amount='9';assert.equal(store.read('a','shift').rows[0].amount,'100');assert.equal(store.read('b','shift'),null);assert.equal(store.read('a','other'),null);const restored=store.read('a','shift');restored.rows[0].amount='8';assert.equal(store.read('a','shift').rows[0].amount,'100');});
test('different identity, explicit clear and lifetime discard drafts',()=>{let now=1;const store=new VolatileDraft(100,()=>now);store.save('a','s',{requestId:'r'});store.retainOwner('a');assert.equal(store.read('a','s').requestId,'r');store.retainOwner('b');assert.equal(store.read('a','s'),null);store.save('a','s',{});now=101;assert.equal(store.read('a','s'),null);store.save('a','s',{});store.clear();assert.equal(store.read('a','s'),null);});
test('reload has no persisted draft and backwards clock discards stale data',()=>{let now=20;const store=new VolatileDraft(100,()=>now);store.save('a','s',{secret:'synthetic'});assert.equal(new VolatileDraft().read('a','s'),null);now=10;assert.equal(store.read('a','s'),null);});
test('late confirmation cannot clear a newer draft or another cashier',()=>{
 const store=new VolatileDraft();
 store.save('owner','shift',{requestId:'new'});
 for(const [owner,shift,id] of [['owner','shift','old'],['peer','shift','new'],['owner','other','new']]){
  store.clearMatching(owner,shift,v=>v.requestId===id);
  assert.equal(store.read('owner','shift').requestId,'new');
 }
 store.clearMatching('owner','shift',v=>v.requestId==='new');
 assert.equal(store.read('owner','shift'),null);
});
