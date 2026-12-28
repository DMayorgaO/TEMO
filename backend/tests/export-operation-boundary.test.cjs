const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {DatabaseService}=require('../dist/modules/database/database.service');
const {authorizedExport,recordAuthorizedExport,recordRequestedExport}=require('../dist/common/export-selection');
const {runSessionOperationScope:scope,bindVerifiedSessionExpiry:bind}=require('../dist/common/session-operation-scope');

test('preview: export authorization and audit commit together under expiry and MFA checks',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const settings={APP_ENV:'development',DATABASE_URL:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',DATABASE_SSL:'false',DATABASE_POOL_MAX:2};
 const db=new DatabaseService({get:(k,d)=>settings[k]??d}),{Client}=require('pg'),locker=new Client({connectionString:settings.DATABASE_URL});await locker.connect();
 const schema='export_boundary_'+randomUUID().replaceAll('-','');const sql=s=>s.replaceAll('temo.',schema+'.');let expire=false,fail=false,pid;
 const realNow=Date.now;let now=Date.UTC(2026,10,30,12);Date.now=()=>now;
 const wrapped={transaction:work=>db.transaction(async client=>{pid=(await client.query('select pg_backend_pid() as pid')).rows[0].pid;return work({query:async(s,args)=>{const result=await client.query(sql(s),args);if(fail)await client.query('select 1/0');if(expire)now+=10000;return result;}});})};
 const admin={id:randomUUID(),roleCode:'JEFA',sessionVersion:1},cashier={id:randomUUID(),roleCode:'CAJERO',sessionVersion:1};
 const rows=[{id:randomUUID(),amount:20},{id:randomUUID(),amount:10}],input={format:'PDF',ids:rows.map(r=>r.id).reverse()};
 const exportRows=()=>authorizedExport(wrapped,{user:admin},'Usuarios',input,rows,r=>r.id);
 const count=async()=>(await db.query(`select count(*)::int as n from ${schema}.bitacora`)).rows[0].n;
 try{
  await db.query(`create schema ${schema}`);
  await db.query(`create table ${schema}.roles(id_rol integer primary key,codigo text,estado text);
   create table ${schema}.usuarios(id_usuario uuid primary key,id_rol integer,version_sesion integer,estado text,debe_cambiar_contrasena boolean);
   create table ${schema}.usuario_mfa(id_usuario uuid primary key);
   create table ${schema}.bitacora(id_usuario uuid,accion text,tabla text,id_registro uuid,datos_nuevos jsonb,direccion_ip inet)`);
  await db.query(`insert into ${schema}.roles values(1,'JEFA','ACTIVO'),(2,'CAJERO','ACTIVO')`);
  await db.query(`insert into ${schema}.usuarios values($1,1,1,'ACTIVO',false),($2,2,1,'ACTIVO',false)`,[admin.id,cashier.id]);await db.query(`insert into ${schema}.usuario_mfa values($1)`,[admin.id]);
  await t.test('authorized selection keeps order and records one verified event',async()=>{assert.deepEqual(await exportRows(),[rows[1],rows[0]]);assert.equal(await count(),1);});
  await t.test('missing administrator MFA rejects requested and authorized events without audit',async()=>{
   await db.query(`delete from ${schema}.usuario_mfa where id_usuario=$1`,[admin.id]);const before=await count();
   for(const record of [recordRequestedExport,recordAuthorizedExport])await assert.rejects(record(wrapped,{user:admin},'Usuarios','PDF',1),e=>e.getStatus()===403);
   assert.equal(await count(),before);await db.query(`insert into ${schema}.usuario_mfa values($1)`,[admin.id]);
  });
  for(const [label,run] of [
   ['selected PDF',exportRows],
   ['requested Excel',()=>recordRequestedExport(wrapped,{user:admin},'Usuarios','EXCEL',2)],
   ['verified PNG',()=>recordAuthorizedExport(wrapped,{user:admin},'Grafica de transacciones','PNG',31)],
  ])await t.test(label+': removal committed during identity wait blocks delivery and rolls back audit',async()=>{
   const before=await count();await locker.query('begin');
   await locker.query(`select 1 from ${schema}.usuarios where id_usuario=$1 for update`,[admin.id]);
   await locker.query(`delete from ${schema}.usuario_mfa where id_usuario=$1`,[admin.id]);pid=null;
   const operation=run().then(value=>({value}),error=>({error}));
   try{
    const deadline=realNow()+3000;let blocked=false;
    while(realNow()<deadline){if(pid)blocked=(await locker.query('select exists(select 1 from pg_locks where pid=$1 and not granted) as waiting',[pid])).rows[0].waiting;if(blocked)break;await new Promise(r=>setTimeout(r,10));}
    assert.equal(blocked,true,'export must actually wait for identity');
    await locker.query('commit');
    assert.equal((await operation).error?.getStatus?.(),403);
    assert.equal(await count(),before);
   }finally{await locker.query('rollback');await operation;await db.query(`insert into ${schema}.usuario_mfa values($1) on conflict do nothing`,[admin.id]);}
  });
  await t.test('authorized export holds enrollment until audit COMMIT; deletion proceeds afterwards',async()=>{
   let ready,release;const entered=new Promise(resolve=>{ready=resolve;}),resume=new Promise(resolve=>{release=resolve;});
   const held={transaction:work=>db.transaction(async client=>{const result=await work({query:(s,args)=>client.query(sql(s),args)});ready();await resume;return result;})};
   const operation=recordAuthorizedExport(held,{user:admin},'Usuarios','PDF',2);
   const before=await count();
   try{
    await Promise.race([entered,operation.then(()=>{throw Error('export ended before commit barrier');})]);
    await locker.query('begin');await locker.query("set local lock_timeout='150ms'");
    await assert.rejects(locker.query(`delete from ${schema}.usuario_mfa where id_usuario=$1`,[admin.id]),e=>e.code==='55P03');
    await locker.query('rollback');assert.equal(await count(),before);
    release();await operation;assert.equal(await count(),before+1);
    await locker.query(`delete from ${schema}.usuario_mfa where id_usuario=$1`,[admin.id]);
   }finally{await locker.query('rollback');release();await operation;await db.query(`insert into ${schema}.usuario_mfa values($1) on conflict do nothing`,[admin.id]);}
  });
  for(const record of [recordRequestedExport,recordAuthorizedExport])await t.test(record.name+' expires after INSERT: audit rolls back',async()=>{
   const before=await count();expire=true;
   try{await scope(async()=>{bind(now/1000+10);await assert.rejects(record(wrapped,{user:admin},'Usuarios','PDF',2),e=>e.getStatus()===401);});}finally{expire=false;}
   assert.equal(await count(),before);
  });
  await t.test('expiry after a real actor lock wait prevents delivery and rolls back audit',async()=>{
   const before=await count();await locker.query('begin');await locker.query(`select 1 from ${schema}.usuarios where id_usuario=$1 for update`,[admin.id]);pid=null;
   const operation=scope(()=>{bind(now/1000+10);return exportRows();});const rejection=assert.rejects(operation,e=>e.getStatus()===401);
   try{const deadline=realNow()+3000;let blocked=false;while(realNow()<deadline){if(pid)blocked=(await locker.query('select exists(select 1 from pg_locks where pid=$1 and not granted) as waiting',[pid])).rows[0].waiting;if(blocked)break;await new Promise(r=>setTimeout(r,10));}assert.equal(blocked,true);now+=10000;}finally{await locker.query('rollback');}
   await rejection;assert.equal(await count(),before);
  });
  await t.test('audit SQL failure prevents data delivery and preserves count',async()=>{
   const before=await count();fail=true;try{await assert.rejects(exportRows(),e=>e.code==='22012');}finally{fail=false;}assert.equal(await count(),before);
  });
  await t.test('fresh cashier export and PNG administrative audit retain role separation',async()=>{
   await recordAuthorizedExport(wrapped,{user:cashier},'Transacciones','EXCEL',rows.length);
   await assert.rejects(recordAuthorizedExport(wrapped,{user:cashier},'Usuarios','EXCEL',1),e=>e.getStatus()===403);
   await recordAuthorizedExport(wrapped,{user:admin},'Grafica de transacciones','PNG',31);
   const event=(await db.query(`select datos_nuevos from ${schema}.bitacora where datos_nuevos->>'formato'='PNG'`)).rows[0].datos_nuevos;assert.equal(event.filas_verificadas,31);
  });
 }finally{Date.now=realNow;await locker.query('rollback');await locker.end();await db.query(`drop schema if exists ${schema} cascade`);await db.onModuleDestroy();}
});
