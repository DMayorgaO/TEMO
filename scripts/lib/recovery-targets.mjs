// Read-only comparison. The caller must supply the independent confirmation ledger.
export function reconcileTransfers(confirmed, restored) {
  const expected = new Map();
  const seen = new Set();
  const issues = {missing:0,duplicate:0,changed:0,unexpected:0};
  const signature = row => {
    if (!row || typeof row.id !== 'string' || !row.id.trim() ||
      !['NIO','USD'].includes(row.currency) || !['ENTRA','SALE'].includes(row.direction) ||
      typeof row.amount !== 'string' || !/^\d+\.\d{4}$/.test(row.amount) ||
      typeof row.shift !== 'string' || !row.shift.trim()) throw Error('INVALID_RECOVERY_ROW');
    return JSON.stringify([row.currency,row.direction,row.amount,row.shift]);
  };
  for (const row of confirmed) {
    const value = signature(row);
    if (expected.has(row.id)) throw Error('AMBIGUOUS_RECOVERY_REFERENCE');
    expected.set(row.id,value);
  }
  for (const row of restored) {
    const value = signature(row);
    if (seen.has(row.id)) issues.duplicate++;
    else if (!expected.has(row.id)) issues.unexpected++;
    else if (expected.get(row.id) !== value) issues.changed++;
    seen.add(row.id);
  }
  for (const id of expected.keys()) if (!seen.has(id)) issues.missing++;
  return issues;
}

// A passing laboratory result never authorizes a real switchover.
export function meetsRecoveryTargets({issues,fullDurationMs,coverageVerified,integrityVerified,unresolved}) {
  return coverageVerified===true && integrityVerified===true && unresolved===0 &&
    Number.isSafeInteger(fullDurationMs) && fullDurationMs>0 && fullDurationMs<=900000 &&
    ['missing','duplicate','changed','unexpected'].every(key=>issues?.[key]===0);
}
