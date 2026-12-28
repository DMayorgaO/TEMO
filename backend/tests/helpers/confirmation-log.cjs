// Laboratory only. The trusted checkpoint and key are supplied separately.
const fs = require('node:fs');
const path = require('node:path');
const {createCipheriv,createDecipheriv,createHash,randomBytes} = require('node:crypto');

function append(dir,key,pins,event) {
  const name = String(pins.length);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from(name));
  const data = Buffer.concat([iv,cipher.update(JSON.stringify(event)),cipher.final(),cipher.getAuthTag()]);
  fs.writeFileSync(path.join(dir,name),data,{flag:'wx',mode:0o600,flush:true});
  pins.push(createHash('sha256').update(data).digest('hex'));
}

function recover(dir,key,pins) {
  if (!pins.length || fs.readdirSync(dir).length !== pins.length) throw Error('INCOMPLETE_LOG');
  const rows = [], pending = new Map(), done = new Map();
  let started = false;
  for (const [index,pin] of pins.entries()) {
    const name = String(index);
    const data = fs.readFileSync(path.join(dir,name));
    if (createHash('sha256').update(data).digest('hex') !== pin) throw Error('LOG_MISMATCH');
    const cipher = createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
    cipher.setAAD(Buffer.from(name));
    cipher.setAuthTag(data.subarray(-16));
    const {kind,ref,row,batch} = JSON.parse(Buffer.concat([cipher.update(data.subarray(12,-16)),cipher.final()]).toString());
    if (kind === 'cut' && !started && Array.isArray(batch)) {
      rows.push(...batch);
      continue;
    }
    started = true;
    if (typeof ref !== 'string' || !ref.trim()) throw Error('INVALID_REFERENCE');
    if (kind === 'prepare' && !done.has(ref) && !pending.has(ref)) {
      pending.set(ref,row);
    } else if (kind === 'confirm' && pending.has(ref)) {
      const intent = pending.get(ref);
      if (!row?.id || !['amount','currency','direction','shift'].every(k=>intent[k]===row[k]))
        throw Error('INTENT_MISMATCH');
      pending.delete(ref);
      done.set(ref,JSON.stringify(row));
      rows.push(row);
    } else if (kind !== 'confirm' || !done.has(ref) || done.get(ref)!==JSON.stringify(row)) {
      throw Error('CONFLICTING_RECEIPT');
    }
  }
  return {rows,unresolved:[...pending.keys()]};
}
module.exports = {append,recover};
