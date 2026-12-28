import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { inspectDay } from './backup-guard.mjs';

const messages=new Map(Object.entries({
  MONITOR_GAP:'Se interrumpió la supervisión. Revisar los horarios pendientes.',
  BACKUP_MISSING:'No aparece la copia programada.',
  BACKUP_UNCONFIRMED:'La copia no coincide con un recibo verificado.',
  CHECK_UNAVAILABLE:'No se pudo consultar el almacenamiento.',
  BACKUP_FAILED:'Falló el proceso de respaldo.',
  BACKUP_SIZE:'Se excedió el tamaño permitido.',
  BACKUP_INTEGRITY:'Falló la verificación de integridad.',
  BACKUP_PUBLIC_KEY:'No se pudo verificar la clave pública.',
  BACKUP_FORMAT:'El formato de la copia es inválido.',
  BACKUP_CONFLICT:'Ya existe otra copia en ese horario.',
  BACKUP_MEMORY:'Se excedió el límite de memoria.',
  BACKUP_DEADLINE:'Se agotó el tiempo de ejecución.',
  BACKUP_BUDGET:'Se alcanzó el presupuesto de transferencia.',
  JOURNAL_UNAVAILABLE:'No se pudo consultar el registro de respaldos.'
}));
const slotPattern=/^backups\/v1\/(\d{4}-\d{2}-\d{2})T(06|08|10|12|14|16|18|20)00\.sealed$/;
const minute=60000;
function validDay(day){
  return typeof day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    new Date(day+'T00:00Z').toISOString().slice(0,10)===day;
}
function validate(slot,code){
  const parts=slotPattern.exec(slot);
  if(!messages.has(code))throw Error('NOTICE_CODE');
  if(['MONITOR_GAP','JOURNAL_UNAVAILABLE'].includes(code)){
    if(!validDay(slot))throw Error('NOTICE_SLOT');
    return slot;
  }
  if(!parts||!validDay(parts[1]))throw Error('NOTICE_SLOT');
  return parts[1]+' '+parts[2]+':00';
}

// Canonical synthetic mailbox format. No addresses or user-supplied free text.
export function letter({id,slot,code,level}){
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id) ||
     ![0,1].includes(level))throw Error('NOTICE_ID');
  const when=validate(slot,code);
  return JSON.stringify({id,slot,code,level,to:level?'suplente':'administradora',
    subject:'TEMO · '+(level?'Escalamiento':'Respaldo')+' · '+when+' Managua',
    body:messages.get(code)+' Revisar el incidente y confirmar recepción. No repetir movimientos.'});
}

export function notices(file){
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS monitor_state(
      singleton INTEGER PRIMARY KEY CHECK(singleton=1), start TEXT NOT NULL,
      cursor TEXT NOT NULL,last_run INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS send_window(bucket INTEGER PRIMARY KEY,used INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS incidents(
      id TEXT PRIMARY KEY, slot TEXT NOT NULL, code TEXT NOT NULL,
      opened INTEGER NOT NULL, acknowledged INTEGER, actor TEXT,
      UNIQUE(slot,code)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS deliveries(
      id TEXT PRIMARY KEY, incident TEXT NOT NULL, level INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL, received INTEGER,
      UNIQUE(incident,level)
    ) STRICT;`);
  function record(slot,code,now){
    validate(slot,code);
    db.prepare('INSERT OR IGNORE INTO incidents(id,slot,code,opened) VALUES(?,?,?,?)')
      .run(randomUUID(),slot,code,now.getTime());
  }
  async function scan({day,now,writer,head,ms}){
    if(!validDay(day))throw Error('NOTICE_DAY');
    let source,complete=true;
    try{
      source=new DatabaseSync(writer,{readOnly:true});
      for(const row of source.prepare('SELECT id,code FROM alarms WHERE substr(id,12,10)=?').iterate(day))
        record(row.id,row.code,now);
    }catch{complete=false;record(day,'JOURNAL_UNAVAILABLE',now);}
    try{
      await inspectDay({day,now,head,ms,log:{alert(slot,code,date){
        if(code==='CHECK_UNAVAILABLE')complete=false;
        record(slot,code,date);
      },receipt(id){
        try{return source?.prepare('SELECT sha,bytes FROM receipts WHERE id=?').get(id);}
        catch{complete=false;record(day,'JOURNAL_UNAVAILABLE',now);return undefined;}
      }}});
    }finally{source?.close();}
    return complete;
  }
  async function resume({start,now,...options}){
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Managua'}).format(now);
    if(!validDay(start)||start>today)throw Error('NOTICE_DAY');
    const at=now.getTime();
    db.prepare('INSERT OR IGNORE INTO monitor_state VALUES(1,?,?,?)').run(start,start,at);
    const state=db.prepare('SELECT * FROM monitor_state').get();
    if(start!==state.start||at<state.last_run)throw Error('MONITOR_RANGE');
    if(at-state.last_run>=30*minute)record(today,'MONITOR_GAP',now);
    // Always check today, even if an older day is temporarily unavailable.
    const live=await scan({...options,day:today,now});
    let cursor=state.cursor;
    let reviewed=0;
    while(cursor<today&&reviewed<3){
      if(!await scan({...options,day:cursor,now}))break;
      const next=new Date(Date.parse(cursor+'T00:00Z')+86400000).toISOString().slice(0,10);
      db.prepare('UPDATE monitor_state SET cursor=? WHERE cursor=?').run(next,cursor);
      cursor=next;
      reviewed++;
    }
    db.prepare('UPDATE monitor_state SET last_run=max(last_run,?)').run(at);
    return {live,reviewed,cursor,pending:cursor<today};
  }

  async function dispatch(now,send){
    const at=now.getTime();
    const counts={stored:0,failed:0};
    const due=db.prepare(`SELECT d.*,i.slot,i.code FROM deliveries d JOIN incidents i ON i.id=d.incident
      WHERE acknowledged IS NULL AND received IS NULL AND attempts<4 AND due<=?
      ORDER BY due,level DESC,id LIMIT 32`);
    for(const row of db.prepare(`SELECT i.id,i.opened,d.attempts,d.received,d.due FROM incidents i
      LEFT JOIN deliveries d ON d.incident=i.id AND d.level=0 WHERE acknowledged IS NULL`).all()){
      const enqueue=db.prepare('INSERT OR IGNORE INTO deliveries(id,incident,level,due) VALUES(?,?,?,?)');
      if(row.attempts===null)enqueue.run(randomUUID(),row.id,0,row.opened);
      if(at>=row.opened+30*minute || (row.attempts===4 && row.received===null && at>=row.due))
        enqueue.run(randomUUID(),row.id,1,at);
    }
    for(const row of due.all(at)){
      const line=letter(row);
      // Shared reservation across restarts and overlapping dispatchers. Fail closed on a crash.
      const bucket=Math.floor(at/(5*minute));
      db.prepare('DELETE FROM send_window WHERE bucket<?').run(bucket-1);
      if(!db.prepare(`INSERT INTO send_window VALUES(?,1) ON CONFLICT(bucket)
        DO UPDATE SET used=used+1 WHERE used<8`).run(bucket).changes)break;
      const next=at+[1,5,10,1][row.attempts]*minute;
      const claimed=db.prepare(`UPDATE deliveries SET attempts=attempts+1,due=? WHERE id=?
        AND attempts=? AND received IS NULL AND due<=? AND incident IN
        (SELECT id FROM incidents WHERE acknowledged IS NULL)`).run(next,row.id,row.attempts,at);
      if(!claimed.changes)continue;
      try{
        // The transport verifies attempt nonce, content digest and delivery ID.
        const result=await send(row.id,line);
        if(!['stored','duplicate'].includes(result))throw Error('NOTICE_ACK');
        db.prepare('UPDATE deliveries SET received=coalesce(received,?) WHERE id=?').run(at,row.id);
        counts.stored++;
      }catch{counts.failed++;}
    }
    return counts;
  }

  // Simulation only. An authenticated operator identity must replace this role input before integration.
  function acknowledge(id,actor,now){
    if(!['administradora','suplente'].includes(actor))return false;
    const at=now.getTime();
    return db.prepare(`UPDATE incidents SET acknowledged=?,actor=? WHERE acknowledged IS NULL AND id IN
      (SELECT incident FROM deliveries WHERE id=? AND level=? AND received<=?)`)
      .run(at,actor,id,actor==='administradora'?0:1,at).changes===1;
  }
  return {scan,resume,dispatch,acknowledge,close:()=>db.close(),
    incidents:()=>db.prepare('SELECT * FROM incidents ORDER BY rowid').all(),
    deliveries:()=>db.prepare('SELECT * FROM deliveries ORDER BY rowid').all()};
}
