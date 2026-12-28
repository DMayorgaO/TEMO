const test=require('node:test'),assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const signal='LECTURA_SENSIBLE_FAILED';

function lab(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alert-lab-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true,maxRetries:3}));
 const rows=table=>{
  const file=path.join(dir,table==='pending'?'sender.sqlite':'alerts.sqlite');
  if(!fs.existsSync(file))return [];
  const db=new DatabaseSync(file,{readOnly:true});
  try{return db.prepare('SELECT id,line FROM '+table+' ORDER BY id').all();}
  finally{db.close();}
 };
 const run=(mode,now,signals=[],expected=0)=>new Promise((resolve,reject)=>{
  const worker=fork(require.resolve('./helpers/alert-sender-lab.cjs'),[],{
   cwd:dir,execArgv:[],windowsHide:true,env:{SystemRoot:process.env.SystemRoot},
   stdio:['ignore','ignore','ignore','ipc']});
  const timer=setTimeout(()=>worker.kill(),20000);
  let result;
  worker.once('message',value=>{result=value;});
  worker.once('error',reject);
  worker.once('close',code=>{
   clearTimeout(timer);
   if(code!==expected||(!code&&!result))reject(Error('Unexpected lab exit '+code));
   else resolve(result);
  });
  worker.send({mode,now,signals});
 });
 return {run,rows,dir};
}

for(const [mode,exit,due,stored] of [
 ['before-send',41,0,false],['after-claim',42,1000,false],
 ['lost',43,1000,true],['after-ack',44,1000,true]
])test('sender restart: '+mode,async t=>{
 const {run,rows}=lab(t);
 await run(mode,0,[signal],exit);
 const pending=rows('pending');
 assert.equal(pending.length,1);
 assert.deepEqual(rows('alerts'),stored?pending:[]);
 if(due)assert.equal((await run('normal',due-1)).queued,1);
 const result=await run('normal',due);
 assert.equal(result[stored?'duplicate':'stored'],1);
 assert.deepEqual(rows('alerts'),pending);
 assert.deepEqual(rows('pending'),[]);
 assert.equal((await run('normal',60000)).queued,0);
 assert.deepEqual(rows('alerts'),pending);
});

test('restart cannot reset the retry budget or silently delete an unconfirmed event',async t=>{
 const {run,rows}=lab(t);
 await run('offline',0,[signal]);
 const first=rows('pending');
 for(const now of [1000,6000,21000])assert.equal((await run('offline',now)).failed,1);
 const result=await run('normal',90000,['EXPORT_ROWS']);
 assert.equal(result.exhausted,1);
 assert.equal(result.stored,1);
 assert.deepEqual(rows('pending'),first);
 assert.equal(rows('alerts').length,1);
});

test('partial recovery preserves all seven original identities under saturation',async t=>{
 const {run,rows}=lab(t);
 const signals=[signal,'ACCESO_DENEGADO_FAILED','ACCESO_DENEGADO_OVERLOAD',
  'LECTURA_SENSIBLE_OVERLOAD','LOGIN_REJECTED','EXPORT_AUTHORIZED','EXPORT_ROWS'];
 await run('before-send',0,signals,41);
 const pending=rows('pending');
 assert.equal(pending.length,7);
 await run('after-ack',0,[],44);
 const first=await run('normal',100,[signal]);
 assert.equal(first.full,1);
 assert.equal(first.stored,6);
 assert.equal(first.accepted,1);
 assert.equal(first.queued,2);
 const extra=rows('pending').filter(r=>!pending.some(p=>p.id===r.id));
 assert.equal(extra.length,1);
 const replay=await run('normal',1100);
 assert.equal(replay.duplicate,1);
 assert.equal(replay.stored,1);
 const received=rows('alerts');
 assert.equal(received.length,8);
 for(const row of [...pending,...extra])assert.deepEqual(received.find(r=>r.id===row.id),row);
 assert.deepEqual(rows('pending'),[]);
});

test('seven exhausted alerts survive a reboot without consuming any active slot',async t=>{
 const {run,rows}=lab(t);
 const signals=[signal,'ACCESO_DENEGADO_FAILED','ACCESO_DENEGADO_OVERLOAD',
  'LECTURA_SENSIBLE_OVERLOAD','LOGIN_REJECTED','EXPORT_AUTHORIZED','EXPORT_ROWS'];
 await run('offline',0,signals);
 const original=rows('pending');
 assert.equal(original.length,7);
 for(const now of [1000,6000,21000])assert.equal((await run('offline',now)).failed,7);
 assert.equal((await run('review',22000)).unavailable,7);
 assert.deepEqual(rows('alerts'),[]);
 await run('before-send',23000,signals,41);
 assert.equal(rows('pending').length,14);
 // Reviewing exhausted alerts must never flush the seven new ones.
 assert.equal((await run('review',24000)).unavailable,7);
 assert.deepEqual(rows('alerts'),[]);
 const result=await run('normal',25000);
 assert.equal(result.stored,7);
 assert.equal(result.exhausted,7);
 assert.equal(result.queued,0);
 assert.equal(result.accepted,0);
 assert.deepEqual(rows('pending'),original);
 assert.deepEqual(await run('review',26000),{matched:0,missing:7,conflict:0,unavailable:0,invalid:0});
 assert.equal(rows('alerts').length,7);
 assert.deepEqual(rows('pending'),original);
});

test('loss of final acknowledgement requires reconciliation, never an automatic fifth send',async t=>{
 const {run,rows,dir}=lab(t);
 await run('offline',0,[signal]);
 for(const now of [1000,6000])await run('offline',now);
 await run('lost',21000,[],43);
 const original=rows('pending');
 assert.equal(original.length,1);
 assert.deepEqual(rows('alerts'),original);
 for(const now of [22000,90000]){
  const result=await run('normal',now);
  assert.equal(result.duplicate,0);
  assert.equal(result.exhausted,1);
  assert.equal(result.queued,0);
  assert.deepEqual(await run('review',now),{matched:1,missing:0,conflict:0,unavailable:0,invalid:0});
 }
 const receiver=new DatabaseSync(path.join(dir,'alerts.sqlite'));
 try{receiver.exec("UPDATE alerts SET line='different'");}finally{receiver.close();}
 assert.deepEqual(await run('review',91000),{matched:0,missing:0,conflict:1,unavailable:0,invalid:0});
 assert.deepEqual(rows('pending'),original);
 assert.equal(rows('alerts')[0].line,'different');
});

test('last reserved attempt interrupted before delivery frees capacity without claiming receipt',async t=>{
 const {run,rows,dir}=lab(t);
 await run('offline',0,[signal]);
 for(const now of [1000,6000])await run('offline',now);
 await run('after-claim',21000,[],42);
 const result=await run('normal',22000,['LOGIN_REJECTED']);
 assert.equal(result.exhausted,1);
 assert.equal(result.stored,1);
 assert.equal((await run('review',23000)).missing,1);
 const sender=new DatabaseSync(path.join(dir,'sender.sqlite'));
 try{sender.exec("UPDATE pending SET line='invalid' WHERE attempts=4");}finally{sender.close();}
 assert.equal((await run('review',24000)).invalid,1);
 assert.equal(rows('pending').length,1);
 assert.equal(rows('alerts').length,1);
});
