// SEG-05D/E: single-sender laboratory. Never imported by the API.
const {DatabaseSync}=require('node:sqlite');
const path=require('node:path');
const {SecurityAlerts}=require('../../dist/common/security-alerts');
const {deliver,validateAlert}=require('./alert-receiver-lab.cjs');

// Read both stores independently. A matching row proves storage, not human receipt.
function review(){
 const sender=new DatabaseSync('sender.sqlite',{readOnly:true});
 let receiver;
 try{
  try{receiver=new DatabaseSync('alerts.sqlite',{readOnly:true});}catch{/* unavailable */}
  const counts={matched:0,missing:0,conflict:0,unavailable:0,invalid:0};
  for(const row of sender.prepare('SELECT id,line FROM pending WHERE attempts=4').iterate()){
   try{validateAlert(row.id,row.line);}catch{counts.invalid++;continue;}
   if(!receiver){counts.unavailable++;continue;}
   try{
    const stored=receiver.prepare('SELECT line FROM alerts WHERE id=?').get(row.id);
    if(!stored)counts.missing++;
    else if(stored.line===row.line)counts.matched++;
    else counts.conflict++;
   }catch{counts.unavailable++;}
  }
  return counts;
 }finally{receiver?.close();sender.close();}
}

async function run({mode,now,signals=[]}){
 if(mode==='review')return review();
 const db=new DatabaseSync('sender.sqlite');
 try{
  db.exec(`PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS pending(
      id TEXT PRIMARY KEY, line TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
      due INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE INDEX IF NOT EXISTS active_alerts ON pending(due) WHERE attempts<4`);
  const counts={accepted:0,full:0,stored:0,duplicate:0,failed:0};
  // A successful writer call here means durable local acceptance only.
  const localRetries=[];
  const monitor=new SecurityAlerts((line,id)=>{
   validateAlert(id,line);
   const result=db.prepare('INSERT INTO pending(id,line) SELECT ?,? WHERE (SELECT count(*) FROM pending WHERE attempts<4)<7').run(id,line);
   if(result.changes===1)counts.accepted++;
   else{counts.full++;throw Error('Lab queue full');}
  },()=>now,work=>localRetries.push(work));
  for(const signal of signals)monitor.observe(signal,5000);
  if(mode==='before-send')process.exit(41);
  const due=db.prepare('SELECT * FROM pending WHERE due<=? AND attempts<4 ORDER BY rowid').all(now);
  for(const row of due){
   validateAlert(row.id,row.line);
   // Persist the retry budget before any external effect. One owner per lab directory.
   const delay=[1000,5000,15000,0][row.attempts];
   const claim=db.prepare('UPDATE pending SET attempts=attempts+1,due=? WHERE id=? AND attempts=?')
    .run(now+delay,row.id,row.attempts);
   if(!claim.changes)continue;
   if(mode==='after-claim')process.exit(42);
   let status;
   try{
    status=await deliver(process.cwd(),row.line,row.id,mode);
   }catch{
    if(mode==='lost')process.exit(43);
    counts.failed++;
    continue;
   }
   if(mode==='after-ack')process.exit(44);
   db.prepare('DELETE FROM pending WHERE id=? AND line=?').run(row.id,row.line);
   counts[status]++;
  }
  // Advance the first local admission retry only after the drain, irrespective of machine speed.
  for(const retry of localRetries.splice(0))retry();
  const totals=db.prepare('SELECT count(*) FILTER(WHERE attempts<4) queued,count(*) FILTER(WHERE attempts=4) exhausted FROM pending').get();
  return {...counts,...totals};
 }finally{db.close();}
}

if(require.main===module){
 if(!process.send||!/^alert-lab-[a-zA-Z0-9]+$/.test(path.basename(process.cwd())))process.exit(2);
 process.once('message',async input=>{
  try{process.send(await run(input),()=>process.disconnect());}
  catch{process.exit(5);}
 });
}
