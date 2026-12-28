// Test-only receiver. One request per child, private IPC, no network listener.
const {randomUUID,createHash}=require('node:crypto');
const {fork}=require('node:child_process');
const {z}=require('zod');
const rules=new Map([
 ['LOGIN_REJECTED',10],['EXPORT_AUTHORIZED',5],['EXPORT_ROWS',5000],
 ['ACCESO_DENEGADO_FAILED',1],['ACCESO_DENEGADO_OVERLOAD',1],
 ['LECTURA_SENSIBLE_FAILED',1],['LECTURA_SENSIBLE_OVERLOAD',1]
]);
const event=z.strictObject({
 event:z.literal('TEMO_SECURITY_ALERT'),version:z.literal(1),signal:z.string(),
 threshold:z.number().int(),windowMs:z.literal(60000),at:z.iso.datetime({precision:3})
}).refine(e=>rules.get(e.signal)===e.threshold);
const request=z.strictObject({id:z.uuidv4(),attempt:z.uuidv4(),line:z.string().max(512)});
const digest=line=>createHash('sha256').update(line).digest('hex');

function validateAlert(id,line){
 z.uuidv4().parse(id);
 z.string().max(512).parse(line);
 const data=event.parse(JSON.parse(line));
 // Reject duplicate keys, noncanonical encodings and hidden fields before storage.
 if(JSON.stringify({event:data.event,version:data.version,signal:data.signal,at:data.at,
   threshold:data.threshold,windowMs:data.windowMs})!==line)throw Error();
}

function persist(message,backupLetter){
 const {id,attempt,line}=request.parse(message);
 if(backupLetter){
  const parsed=JSON.parse(line);
  if(parsed.id!==id||backupLetter(parsed)!==line)throw Error('Invalid backup notification');
 }else validateAlert(id,line);
 const {DatabaseSync}=require('node:sqlite');
 const db=new DatabaseSync(backupLetter?'mailbox.sqlite':'alerts.sqlite');
 try{
  db.exec('PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS alerts(id TEXT PRIMARY KEY, line TEXT NOT NULL) STRICT');
  db.exec('BEGIN IMMEDIATE');
  const prior=db.prepare('SELECT line FROM alerts WHERE id=?').get(id);
  if(prior && prior.line!==line)throw Error();
  if(!prior)db.prepare('INSERT INTO alerts VALUES (?,?)').run(id,line);
  db.exec('COMMIT');
  return {id,attempt,digest:digest(line),status:prior?'duplicate':'stored'};
 }finally{db.close();}
}

if(require.main===module){
 if(!process.send||!/^alert-lab-[a-zA-Z0-9]+$/.test(require('node:path').basename(process.cwd())))process.exit(2);
 process.once('message',async message=>{
  try{
   const mode=process.argv[2];
   if(mode==='offline')process.exit(3);
   const render=process.argv[3]==='backup'?(await import('../../../scripts/lib/backup-notices.mjs')).letter:null;
   const ack=persist(message,render);
   if(mode==='lost')process.exit(4);
   if(mode==='silent'){setTimeout(()=>process.exit(6),30000);return;}
   if(mode==='stale')ack.attempt=randomUUID();
   if(mode==='wrong')ack.digest='0'.repeat(64);
   process.send(ack,()=>process.disconnect());
  }catch{process.exit(5);}
 });
}

function deliver(dir,line,id,mode='normal',timeout=5000,channel='security'){
 const attempt=randomUUID();
 return new Promise((resolve,reject)=>{
  const child=fork(__filename,[mode,channel],{cwd:dir,execArgv:[],windowsHide:true,
   env:{SystemRoot:process.env.SystemRoot},stdio:['ignore','ignore','ignore','ipc']});
  let ack,expired=false;
  const timer=setTimeout(()=>{expired=true;child.kill();},timeout);
  child.on('error',()=>{expired=true;});
  child.once('message',value=>{ack=value;});
  child.once('close',code=>{
   clearTimeout(timer);
   if(!expired && code===0 && ack?.attempt===attempt && ack.id===id && ack.digest===digest(line)
      && ['stored','duplicate'].includes(ack.status))resolve(ack.status);
   else reject(Error(expired?'Alert acknowledgement timeout':'Missing or invalid alert acknowledgement'));
  });
  child.send({attempt,id,line},error=>{if(error)child.kill();});
 });
}
module.exports={deliver,validateAlert};
