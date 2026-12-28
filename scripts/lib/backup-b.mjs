import { createCipheriv, createDecipheriv, createHash, privateDecrypt, publicEncrypt, randomBytes } from 'node:crypto';

const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Managua', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
export const times = Object.freeze(['06:00','08:00','10:00','12:00','14:00','16:00','18:00','20:00']);
const slots = day => times.map(time => day + 'T' + time);
const local = date => clock.format(date).replace(' ', 'T');
const name = slot => 'backups/v1/' + slot.replace(':', '') + '.sealed';
const digest = data => createHash('sha256').update(data).digest('hex');

// Allow ten minutes for scheduler delay. Do not backfill an expired slot.
const graceMinutes = 10;
export function missed(day, now, verified) {
  const cutoff = local(new Date(now.getTime() - graceMinutes * 60000));
  return slots(day).filter(slot => slot <= cutoff && !verified.has(name(slot)));
}

const magic = Buffer.from('TEMOB01');
function seal(bytes, id, key) {
  if (key.type !== 'public' || key.asymmetricKeyType !== 'rsa' ||
      key.asymmetricKeyDetails.modulusLength !== 3072) throw Error('BACKUP_PUBLIC_KEY');
  if (!Buffer.isBuffer(bytes) || bytes.length <= 5 || !bytes.subarray(0,5).equals(Buffer.from('PGDMP')))
    throw Error('BACKUP_FORMAT');
  const dek = randomBytes(32);
  try {
    const iv = randomBytes(12);
    const wrapped = publicEncrypt({key, oaepHash:'sha256'}, dek);
    const cipher = createCipheriv('aes-256-gcm', dek, iv);
    cipher.setAAD(Buffer.from(id));
    return Buffer.concat([magic, wrapped, iv, cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
  } finally { dek.fill(0); }
}

// Recovery uses a separate private key. Never supply it to the scheduled writer.
export function recover(blob, id, sha256, key) {
  const offset = magic.length + 384;
  if (digest(blob) !== sha256 || !blob.subarray(0,magic.length).equals(magic) ||
      blob.length <= offset + 28) throw Error('BACKUP_INTEGRITY');
  const dek = privateDecrypt({key, oaepHash:'sha256'}, blob.subarray(magic.length,offset));
  try {
    const cipher = createDecipheriv('aes-256-gcm', dek, blob.subarray(offset,offset+12));
    cipher.setAAD(Buffer.from(id));
    cipher.setAuthTag(blob.subarray(-16));
    return Buffer.concat([cipher.update(blob.subarray(offset+12,-16)),cipher.final()]);
  } finally { dek.fill(0); }
}

// Adapter contract: createIfAbsent is atomic, read returns null only for a confirmed absence.
export function slotId(now) {
  const current = local(now);
  const cutoff = local(new Date(now.getTime() - graceMinutes * 60000));
  const slot = slots(current.slice(0,10)).find(x => x > cutoff && x <= current);
  return slot ? name(slot) : null;
}

export async function runSlot({now, dump, store, publicKey, signal, maxBytes=32*1024*1024}) {
  const id = slotId(now);
  if (!id) return {status:'idle'};
  if (!Number.isSafeInteger(maxBytes) || maxBytes<6 || maxBytes>32*1024*1024) throw Error('BACKUP_SIZE');
  const check=()=>signal?.throwIfAborted();
  const read=async()=>{
    check();
    const row=await store.read(id,{signal,limit:maxBytes+419});
    check();
    return row;
  };
  const verify = record => {
    if (record?.body?.length>maxBytes+419) throw Error('BACKUP_SIZE');
    if (!record || digest(record.body) !== record.sha256) throw Error('BACKUP_INTEGRITY');
    return {id, sha256:record.sha256, bytes:record.body.length};
  };
  const existing = await read();
  if (existing) return {...verify(existing),status:'existing'};
  const plain = await dump({signal,limit:maxBytes});
  let body;
  try {
    check();
    if(plain.length>maxBytes) throw Error('BACKUP_SIZE');
    body = seal(plain,id,publicKey);
  } finally { if (Buffer.isBuffer(plain)) plain.fill(0); }
  const sha256 = digest(body);
  for (let attempt=0; attempt<2; attempt++) {
    try {
      check();
      await store.createIfAbsent(id,{body,sha256},{signal});
    } catch (error) {
      if (!['TIMEOUT','ECONNRESET','ETIMEDOUT','EPIPE'].includes(error.code)) throw error;
    }
    const result = await read();
    if (!result) continue;
    const meta = verify(result);
    if (meta.sha256 !== sha256) throw Error('BACKUP_CONFLICT');
    return {...meta,status:'verified'};
  }
  throw Error('BACKUP_UNCONFIRMED');
}

// Dry run only. Keep recent points and the latest verified copy per calendar period.
export function retention(verifiedSlots) {
  const rows = [...new Set(verifiedSlots)].sort().reverse();
  const keep = new Set(rows.slice(0,48));
  const week = day => {
    const date = new Date(day.slice(0,10)+'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay()+6)%7);
    return date.toISOString().slice(0,10);
  };
  for (const [limit,period] of [[30,x=>x.slice(0,10)],[12,week],[12,x=>x.slice(0,7)],[5,x=>x.slice(0,4)]]) {
    const seen = new Set();
    for (const row of rows) {
      const key = period(row);
      if (!seen.has(key)) {
        seen.add(key);
        keep.add(row);
        if (seen.size === limit) break;
      }
    }
  }
  return {keep:[...keep],review:rows.filter(row=>!keep.has(row))};
}
