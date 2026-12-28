const assert=require('node:assert/strict');
const {randomBytes,createCipheriv,createDecipheriv}=require('node:crypto');
const {Client}=require('pg');
const {inspectDatabasePrivileges}=require('../../dist/modules/database/database-security');

module.exports=async function recovery({admin,db,role,key,run,args,password,t,state}){
 const {captureRecoveryManifest,assertRecoveryManifest}=await import('../../../scripts/lib/recovery-manifest.mjs');
 const snapshot=async c=>{
  await c.query('begin isolation level repeatable read read only');
  try{return await captureRecoveryManifest(c);}finally{await c.query('rollback');}
 };
 const add="insert into temo.bitacora(accion,tabla,datos_nuevos) values('APROBAR','simulacro',$1)";
 const amounts={...(process.env.TEMO_TEST_BACKUP_S3==='1'?{horaSimulada:'19:47'}:{}),NIO:'42550.00',USD:'1150.00'};
 await db.transaction(async c=>{
  await c.query("insert into temo.sucursales(codigo,nombre,estado) values('QA','QA','ACTIVO')");
  await c.query(add,[amounts]);
 });
 const volume=process.env.TEMO_TEST_RECOVERY_VOLUME==='1'?await require('./recovery-volume.cjs')(admin,state,t):null;
 const restricted=process.env.TEMO_TEST_BACKUP_READER==='1';
 if(volume)assert.ok(restricted&&process.env.TEMO_TEST_BACKUP_B==='1'&&process.env.TEMO_TEST_BACKUP_S3==='1');
 const provision=restricted?await require('./backup-reader.cjs')(admin,run,args,t):null;
 const expected=await snapshot(admin);
 const start=performance.now();
 const dek=randomBytes(32),iv=randomBytes(12);
 const cipher=createCipheriv('aes-256-gcm',dek,iv);
 const archive=provision?await provision():run('pg_dump',['-Fc',...args],null,password);
 const sealed=Buffer.concat([iv,cipher.update(archive),cipher.final(),cipher.getAuthTag()]);
 archive.fill(0);
 const open=(buf,k)=>{
  const d=createDecipheriv('aes-256-gcm',k,buf.subarray(0,12));
  d.setAuthTag(buf.subarray(-16));
  return Buffer.concat([d.update(buf.subarray(12,-16)),d.final()]);
 };
 const elapsed=()=>Math.round(performance.now());
 const backupMs=Math.round(performance.now()-start);
 const damaged=Buffer.from(sealed);damaged[20]^=1;
 assert.throws(()=>open(damaged,dek));
 assert.throws(()=>open(sealed,randomBytes(32)));
 assert.throws(()=>open(sealed.subarray(0,-1),dek));
 await volume?.afterCut();
 await db.query(add,[{after:true}]);
 if(state)await db.query(state.receipt,[state.actor.id,state.pending.requestId]);
 const later=await snapshot(admin);
 assert.throws(()=>assertRecoveryManifest(expected,later),/DATA_MISMATCH/);
 const begin=elapsed();
 let fetchStart,opened,restoreStart;
 const target='temo_recovery_drill';
 const dest=[...args.slice(0,-1),target];
 let plain=open(sealed,dek);
 if(process.env.TEMO_TEST_BACKUP_B==='1'){
  const {recover}=await import('../../../scripts/lib/backup-b.mjs');
  const {privateKey,publicKey}=require('node:crypto').generateKeyPairSync('rsa',{modulusLength:3072});
  const {guarded,journal,fingerprint,inspectDay,unlock}=await import('../../../scripts/lib/backup-guard.mjs');
  const pin=fingerprint(publicKey),log=journal(':memory:');
  const passphrase=randomBytes(32);
  const escrow=privateKey.export({format:'pem',type:'pkcs8',cipher:'aes-256-cbc',passphrase});
  t.after(()=>passphrase.fill(0));
  t.after(()=>log.close());
  const runSlot=options=>guarded({...options,pin,log});
  const objects=new Map();
  const store={
   read:id=>objects.get(id)??null,
   createIfAbsent(id,record){assert.ok(!objects.has(id));objects.set(id,structuredClone(record));},
  };
  const transfer=async store=>{
   if(process.env.TEMO_TEST_BACKUP_S3==='1'){
    await t.test('seven earlier S3 slots plus idle 19:30 before the final SQL snapshot',async()=>{
     for(let hour=6;hour<=18;hour+=2){
      const now=new Date(Date.UTC(2026,11,26,hour+6));
      const sample=Buffer.concat([Buffer.from('PGDMP'),Buffer.alloc(hour===6?24999995:64,hour)]);
      const copy=await runSlot({now,dump:()=>Buffer.from(sample),store,publicKey});
      assert.equal(copy.id,'backups/v1/2026-12-26T'+String(hour).padStart(2,'0')+'00.sealed');
      const stored=await store.read(copy.id);
      const restored=recover(stored.body,copy.id,copy.sha256,privateKey);
      assert.ok(restored.equals(sample));
     }
     assert.equal((await runSlot({now:new Date('2026-12-27T01:30Z'),store,publicKey,dump:()=>assert.fail()})).status,'idle');
    });
   }
   const rawBytes=plain.length;
   const result=await runSlot({now:new Date('2026-12-27T02:00Z'),dump:()=>plain,store,publicKey});
   assert.equal(result.status,'verified');
   assert.equal(result.id,'backups/v1/2026-12-26T2000.sealed');
   assert.ok(plain.every(byte=>byte===0));
   if(process.env.TEMO_TEST_BACKUP_S3==='1'){
    await t.test('S3 conditional upload protects prior ciphertext and rejects invalid paths',async()=>{
     await assert.rejects(store.read('../other'));
     await store.createIfAbsent(result.id,{body:Buffer.from('conflict'),sha256:'invalid'});
     const retry=await runSlot({now:new Date('2026-12-27T02:05Z'),dump:()=>assert.fail(),store,publicKey});
     assert.equal(retry.status,'existing');
     assert.equal(retry.sha256,result.sha256);
    });
   }
   fetchStart=elapsed();
   const restoredKey=unlock(Buffer.from(escrow),passphrase,pin);
   passphrase.fill(0);
   const downloaded=await store.read(result.id);
   plain=recover(Buffer.from(downloaded.body),result.id,result.sha256,restoredKey);
   opened=elapsed();
   if(store.head)await t.test('independent HEAD check of eight slots and oversized download',async()=>{
    await inspectDay({day:'2026-12-26',now:new Date('2026-12-27T02:15Z'),head:store.head,log});
    assert.deepEqual(log.alerts(),[]);
    await assert.rejects(store.read(result.id,{limit:100}),/BACKUP_SIZE/);
   });
   t.diagnostic(JSON.stringify({rawBytes,encryptedBytes:result.bytes}));
  };
  if(process.env.TEMO_TEST_BACKUP_S3==='1')await require('./backup-s3-lab.cjs')(transfer);
  else await transfer(store);
 }
 restoreStart=elapsed();
 run('createdb',dest,null,password);
 try{run('pg_restore',['-e','-1','-d',target,...dest.slice(0,-1)],plain,password);}
 finally{plain.fill(0);dek.fill(0);}
 const restored=elapsed();
 const cfg={host:'127.0.0.1',port:55439,database:target,options:'-c search_path=temo,extensions,public'};
 const reader=new Client({...cfg,user:'fixture_admin',password});
 const api=new Client({...cfg,user:role,password:key});
 try{
  await reader.connect();
  await reader.query('revoke temporary,create on database temo_recovery_drill from public');
  const actual=await snapshot(reader);
  try{assertRecoveryManifest(expected,actual);}catch(error){t.diagnostic('drift '+JSON.stringify(error.differences));throw error;}
  if(volume){
   // The volume helper already verified the disposable cluster and source name.
   await reader.query('alter database temo_preview allow_connections false');
   try{
    const probe=new Client({...cfg,user:'fixture_admin',password,database:'temo_preview'});
    try{await assert.rejects(probe.connect(),{code:'55000'});}finally{await probe.end();}
    await volume.verify(reader);
    t.diagnostic('SEG04J: source refused new connections; independent receipts checked');
   }finally{await reader.query('alter database temo_preview allow_connections true');}
  }
  await api.connect();
  assert.deepEqual((await inspectDatabasePrivileges(api)).blockers,[]);
  assert.deepEqual((await api.query("select datos_nuevos from temo.bitacora where tabla='simulacro'")).rows,[{datos_nuevos:amounts}]);
  await assert.rejects(api.query('delete from temo.bitacora where false'),{code:'42501'});
  if(state){
   const {BatchDraftStore}=require('../../dist/modules/transactions/batch-draft-store');
   const {actor,peer,pending,done,draftKey}=state;
   const restoredDb={transaction:async work=>{
    await api.query('begin');
    try{const result=await work(api);await api.query('commit');return result;}
    catch(error){await api.query('rollback');throw error;}
   }};
   const store=new BatchDraftStore(restoredDb,draftKey);
   assert.deepEqual(await store.load(actor,done.shiftId,done.requestId),{status:'confirmed'});
   assert.deepEqual(await store.save(actor,done),{status:'confirmed'});
   assert.equal(await store.load(peer,pending.shiftId),null);
   await assert.rejects(new BatchDraftStore(restoredDb,randomBytes(32)).load(actor,pending.shiftId),e=>e.getStatus?.()===409);
   assertRecoveryManifest(expected,await snapshot(reader));
   const countRecoveries=async()=>Number((await reader.query("select count(*) from temo.bitacora where id_usuario=$1 and id_registro=$2 and datos_nuevos->>'evento'='RECUPERAR_BORRADOR'",[actor.id,pending.shiftId])).rows[0].count);
   const before=await countRecoveries();
   const recovered=await store.load(actor,pending.shiftId,pending.requestId);
   assert.equal(recovered.status,'review');
   assert.deepEqual(recovered.draft,pending.draft);
   const receipts=async c=>(await c.query("select id_solicitud from temo.solicitudes_financieras where id_usuario=$1 and operacion='CREAR_TRANSACCIONES' order by id_solicitud",[actor.id])).rows.map(r=>r.id_solicitud);
   assert.deepEqual(await receipts(api),[done.requestId]);
   assert.deepEqual((await receipts(admin)).filter(id=>id!==done.requestId),[pending.requestId]);
   assert.equal(await countRecoveries(),before+1);
   if(process.env.TEMO_TEST_TRANSFER_EFFECTS==='1')
     await t.test('SEG04L transfer evidence on restored clone',sub=>require('./transfer-effects.cjs')(reader,restoredDb,pending.shiftId,sub));
  }
  await api.query(add,[{recovered:true}]);
  assert.equal((await api.query("select distinct numero_auditoria from temo.bitacora where tabla='simulacro'")).rowCount,2);
  const checked=elapsed();
  if(volume)t.diagnostic(JSON.stringify({fetchDecryptMs:opened-fetchStart,createRestoreMs:restored-restoreStart,checkMs:checked-restored,localRecoveryMs:checked-fetchStart,peakNodeKiB:process.resourceUsage().maxRSS}));
  assertRecoveryManifest(later,await snapshot(admin));
  t.diagnostic(JSON.stringify({backupMs,restoreMs:restored-begin,verifiedMs:elapsed()-begin,tables:actual.tables.length,sequences:actual.sequences.length,structure:actual.structuralItems}));
 }finally{await api.end();await reader.end();}
};

