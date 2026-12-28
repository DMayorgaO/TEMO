import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileTransfers,meetsRecoveryTargets} from '../../scripts/lib/recovery-targets.mjs';

const rows=['A','B'].map((id,i)=>({id,shift:'QA',direction:'ENTRA',currency:'NIO',amount:i?'2.0000':'1.0000'}));
const valid={issues:reconcileTransfers(rows,[...rows].reverse()),fullDurationMs:900000,
  coverageVerified:true,integrityVerified:true,unresolved:0};
test('inclusive 15 minute bound requires end-to-end evidence',()=>{
  assert.equal(meetsRecoveryTargets(valid),true);
  for(const patch of [{fullDurationMs:900001},{fullDurationMs:null},{unresolved:1},{integrityVerified:false},
    {coverageVerified:false},{issues:{}},{fullDurationMs:-1}]){
    assert.equal(meetsRecoveryTargets({...valid,...patch}),false);
  }
});
test('identical totals do not hide swapped amounts or duplicate effects',()=>{
  const result=reconcileTransfers(rows,[{...rows[0],amount:'2.0000'},{...rows[1],amount:'1.0000'}]);
  assert.equal(result.changed,2);
  assert.equal(meetsRecoveryTargets({...valid,issues:result}),false);
  const issues=reconcileTransfers(rows,[rows[0],rows[0],{...rows[1],id:'C'}]);
  assert.deepEqual(issues,{missing:1,duplicate:1,changed:0,unexpected:1});
  assert.equal(meetsRecoveryTargets({...valid,issues}),false);
});
test('currency, direction, shift and ambiguous source evidence',()=>{
  for(const patch of [{shift:'other'},{currency:'USD'},{direction:'SALE'}])
    assert.equal(reconcileTransfers(rows,[rows[0],{...rows[1],...patch}]).changed,1);
  assert.throws(()=>reconcileTransfers([...rows,rows[0]],rows),/AMBIGUOUS/);
  assert.throws(()=>reconcileTransfers(rows,[{...rows[0],amount:1}]),/INVALID/);
});
