import test from 'node:test';
import assert from 'node:assert/strict';
import {adapter} from './run.mjs';
import {slotId} from '../../scripts/lib/backup-b.mjs';
const key='backups/v1/2026-12-28T2000.sealed';
test('UTC schedule preserves Managua date',()=>{
 const hours=[12,14,16,18,20,22,24,26];
 assert.equal(slotId(new Date(Date.UTC(2026,11,28,26))),key);
 for(const h of hours)assert.match(slotId(new Date(Date.UTC(2026,11,28,h))),new RegExp('T'+String(h-6).padStart(2,'0')+'00.sealed$'));
});
test('R2 writer cannot replace objects or cross prefix',async()=>{
 const calls=[];
 const store=adapter({send:async c=>{calls.push(c.input);return {Contents:[]}}});
 await assert.rejects(store.read('../invalid',{}),/SLOT/);
 await store.createIfAbsent(key,{body:Buffer.alloc(1024),sha256:'fixture'},{});
 assert.equal(calls.length,2);
 assert.equal(calls[1].IfNoneMatch,'*');
 assert.equal(calls[1].Key,key);
});
test('R2 aborts on incomplete inventory, high usage or oversize read',async()=>{
 for(const page of [{IsTruncated:true},{Contents:[{Size:6500000000}]}]){
  await assert.rejects(adapter({send:async()=>page}).createIfAbsent(key,{body:Buffer.alloc(1)},{}),/QUOTA/);
 }
 let destroyed=false;
 await assert.rejects(adapter({send:async()=>({ContentLength:500,Body:{destroy(){destroyed=true}}})}).read(key,{limit:450}),/SIZE/);
 assert.ok(destroyed);
});
