import { createHash, createPrivateKey, createPublicKey } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { runSlot, missed, slotId } from './backup-b.mjs';

export function fingerprint(key) {
  if(key.type!=='public' || key.asymmetricKeyType!=='rsa' || key.asymmetricKeyDetails.modulusLength!==3072)
    throw Error('BACKUP_PUBLIC_KEY');
  return createHash('sha256').update(key.export({type:'spki',format:'der'})).digest('hex');
}

// Recovery operator only. No private material in the writer's journal.
export function unlock(encrypted,passphrase,pin) {
  if (!Buffer.isBuffer(encrypted) || !/^[-]{5}BEGIN ENCRYPTED PRIVATE KEY[-]{5}\r?\n/.test(encrypted.toString('latin1',0,39)))
    throw Error('BACKUP_CUSTODY');
  const key=createPrivateKey({key:encrypted,passphrase,format:'pem'});
  if(fingerprint(createPublicKey(key))!==pin) throw Error('BACKUP_CUSTODY');
  return key;
}

// Local development stand-in for durable state outside the scheduled service.
export function journal(file,cap=6_500_000_000) {
  if(!Number.isSafeInteger(cap)||cap<1) throw Error('BACKUP_BUDGET');
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS quota(month TEXT PRIMARY KEY,bytes INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS receipts(id TEXT PRIMARY KEY,sha TEXT,bytes INTEGER,pin TEXT);
    CREATE TABLE IF NOT EXISTS alarms(id TEXT,code TEXT,first_seen TEXT,PRIMARY KEY(id,code));`);
  const receipt=id=>db.prepare('SELECT * FROM receipts WHERE id=?').get(id);
  return {
    close:()=>db.close(),
    receipt,
    reserve(month,bytes) {
      if(!Number.isSafeInteger(bytes)||bytes<1||bytes>cap) throw Error('BACKUP_BUDGET');
      const stmt=db.prepare(`INSERT INTO quota VALUES (?,?)
        ON CONFLICT(month) DO UPDATE SET bytes=bytes+excluded.bytes WHERE bytes<=?-excluded.bytes`);
      if(!stmt.run(month,bytes,cap).changes) throw Error('BACKUP_BUDGET');
    },
    record({id,sha256,bytes,status},pin) {
      if(status==='verified') db.prepare('INSERT OR IGNORE INTO receipts VALUES (?,?,?,?)').run(id,sha256,bytes,pin);
      const prior=receipt(id);
      if(prior?.sha!==sha256||prior.bytes!==bytes||prior.pin!==pin) throw Error('BACKUP_UNCONFIRMED');
    },
    alert(id,code,now) {
      db.prepare('INSERT OR IGNORE INTO alarms VALUES (?,?,?)').run(id,code,now.toISOString());
    },
    alerts:()=>db.prepare('SELECT * FROM alarms ORDER BY rowid').all()
  };
}

async function bounded(ms,work) {
  if(!Number.isInteger(ms)||ms<1||ms>300000) throw Error('BACKUP_DEADLINE');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(Error('BACKUP_DEADLINE')),ms);
  const start=performance.now();
  try{
    const timeout=new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(controller.signal.reason),{once:true}));
    const result=await Promise.race([work(controller.signal),timeout]);
    if(performance.now()-start>=ms) throw Error('BACKUP_DEADLINE');
    return result;
  }finally{ clearTimeout(timer); }
}

const failures=new Set(['BACKUP_PUBLIC_KEY','BACKUP_SIZE','BACKUP_INTEGRITY','BACKUP_FORMAT',
  'BACKUP_CONFLICT','BACKUP_UNCONFIRMED','BACKUP_DEADLINE','BACKUP_BUDGET','BACKUP_MEMORY']);

export async function guarded({now,log,store,publicKey,pin,dump,ms=120000,maxBytes,rssLimit=384*1024*1024}) {
  const id=slotId(now);
  if(!id)return {status:'idle'};
  const memory=()=>{
    if(!Number.isSafeInteger(rssLimit)||rssLimit>384*1024*1024||process.memoryUsage.rss()>rssLimit)
      throw Error('BACKUP_MEMORY');
  };
  try{
    if(fingerprint(publicKey)!==pin)throw Error('BACKUP_PUBLIC_KEY');
    memory();
    const start=performance.now();
    const check=()=>{
      if(performance.now()-start>=ms) throw Error('BACKUP_DEADLINE');
      memory();
    };
    const result=await bounded(ms,signal=>runSlot({now,publicKey,maxBytes,signal,
      dump:opts=>{check();return dump(opts);},
      store:{
        read:(key,opts)=>{check();return store.read(key,opts);},
        createIfAbsent:(key,row,opts)=>{
          check();
          log.reserve(now.toISOString().slice(0,7),row.body.length);
          check();
          return store.createIfAbsent(key,row,opts);
        }
      }
    }));
    log.record(result,pin);
    return result;
  }catch(error){
    const code=failures.has(error?.message)?error.message:'BACKUP_FAILED';
    log.alert(id,code,now);
    throw Error(code);
  }
}

// Invoked independently of guarded. A read failure is not evidence of absence.
export async function inspectDay({day,now,log,head,ms=5000}) {
  for(const slot of missed(day,now,new Set())){
    const id='backups/v1/'+slot.replace(':','')+'.sealed';
    const receipt=log.receipt(id);
    let meta;
    try{meta=await bounded(ms,signal=>head(id,{signal}));}
    catch{log.alert(id,'CHECK_UNAVAILABLE',now);continue;}
    if(meta===null)log.alert(id,'BACKUP_MISSING',now);
    else if(!receipt||!meta||receipt.sha!==meta.sha256||receipt.bytes!==meta.bytes)
      log.alert(id,'BACKUP_UNCONFIRMED',now);
  }
}
