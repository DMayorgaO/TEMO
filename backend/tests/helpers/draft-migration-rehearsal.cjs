// SEG-13A. Only invoked on the newly initialized, schema-only disposable cluster.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

module.exports=async function rehearse(admin,dir,t,connect){
 const {rows:[identity]}=await admin.query(`select current_setting('data_directory') dir,inet_server_port() port,
   host(inet_server_addr()) host,current_user username,current_database() db`);
 assert.equal(identity.host,'127.0.0.1');
 assert.equal(identity.port,55439);
 assert.equal(identity.username,'fixture_admin');
 assert.equal(identity.db,'temo_preview');
 assert.match(path.basename(dir),/^seg03c-[a-zA-Z0-9]+$/);
 assert.equal(fs.realpathSync(identity.dir),fs.realpathSync(dir));
 const query=async sql=>(await admin.query(sql)).rows;
 const present=async()=> (await query("select to_regclass('temo.borradores_lote') is not null present"))[0].present;
 const files=['057_batch_drafts','058_transfer_drafts','059_edit_drafts','060_payment_drafts']
   .map(name=>fs.readFileSync(path.resolve(__dirname,'../../../database/init',name+'.sql'),'utf8'));
 const state=async()=>query(`select (select count(*) from temo.usuarios) users,
   (select count(*) from temo.transacciones) transactions,(select count(*) from temo.solicitudes_financieras) receipts,
   (select count(*) from temo.bitacora) audit,
   (select jsonb_agg(jsonb_build_array(sequencename,last_value) order by sequencename) from pg_sequences where schemaname='temo') sequences`);
 const triggers=async()=>query(`select tgname,tgenabled from pg_trigger
   where tgfoid=to_regprocedure('temo.descartar_borradores_lote()') order by tgname`);
 const clearDrafts=async()=>{
  // Remove only the optional draft objects from the empty clone. No cascade.
  if(await present()){
   assert.equal((await query('select 1 from temo.borradores_lote limit 1')).length,0);
   await admin.query(`drop trigger if exists borrar_lotes_revocados on temo.usuarios;
     drop trigger if exists borrar_lote_confirmado on temo.solicitudes_financieras;
     drop trigger if exists borrar_transferencia_confirmada on temo.solicitudes_financieras;
     drop trigger if exists borrar_edicion_confirmada on temo.solicitudes_financieras;
     drop trigger if exists borrar_liquidacion_confirmada on temo.solicitudes_financieras;
     drop function temo.descartar_borradores_lote();
     drop table temo.borradores_lote`);
  }
 };
 await admin.query('begin');
 try{
  await clearDrafts();
  const before=await state();
  assert.equal(before[0].users,'0');
  assert.equal(before[0].transactions,'0');
  await admin.query('savepoint before_drafts');
  for(const sql of files)await admin.query(sql);
  await admin.query('rollback to savepoint before_drafts');
  assert.equal(await present(),false);
  assert.deepEqual(await state(),before);
  await admin.query(`create table public.temo_migrations_cloud(
    archivo text primary key,sha256 text not null,aplicada_en timestamptz not null default now())`);
  await admin.query('commit');
  const {draftFiles,checkDraftFiles,applyDraftRelease}=await import('../../../scripts/lib/draft-release.mjs');
  const history=()=>query('select * from public.temo_migrations_cloud order by archivo');
  const empty=async()=>{
    assert.deepEqual(await history(),[]);
    assert.equal(await present(),false);
    assert.deepEqual(await triggers(),[]);
    assert.deepEqual(await state(),before);
  };
  await t.test('reject incomplete or duplicate file lists',()=>{
    checkDraftFiles(draftFiles);
    assert.throws(()=>checkDraftFiles(draftFiles.slice(1)),/FILES/);
    assert.throws(()=>checkDraftFiles([...draftFiles,draftFiles[0]]),/FILES/);
  });
  await t.test('partial history or unrecorded objects block the batch',async()=>{
    await admin.query("insert into public.temo_migrations_cloud(archivo,sha256) values($1,'invalid')",[draftFiles[0]]);
    await assert.rejects(applyDraftRelease(admin),/HISTORY/);
    assert.equal((await history()).length,1);
    await admin.query('delete from public.temo_migrations_cloud');
    await admin.query('create table temo.borradores_lote(qa int)');
    await assert.rejects(applyDraftRelease(admin),/PARTIAL/);
    await admin.query('drop table temo.borradores_lote');
    await empty();
  });
  for(const file of draftFiles)await t.test('receipt failure rolls back '+file,async()=>{
    await admin.query("alter table public.temo_migrations_cloud add constraint qa_fail check(archivo <> '"+file+"')");
    await assert.rejects(applyDraftRelease(admin),{code:'23514'});
    await admin.query('alter table public.temo_migrations_cloud drop constraint qa_fail');
    await empty();
  });
  for(const after of [false,true])await t.test('disconnect '+(after?'after':'before')+' commit',async()=>{
    const c=connect();
    await c.connect();
    try{
      const interrupted={query:async(sql,args)=>{
        if(sql!=='COMMIT')return c.query(sql,args);
        assert.equal((await history()).length,0);
        assert.equal(await present(),false);
        if(after)await c.query(sql);
        await c.end();
        throw Error('connection lost');
      }};
      await assert.rejects(applyDraftRelease(interrupted),/resultado incierto/);
    }finally{await c.end();}
    if(!after)await empty();
  });
  const recorded=await history();
  assert.deepEqual(recorded.map(r=>r.archivo),draftFiles);
  assert.deepEqual(recorded.map(r=>r.sha256),files.map(sql=>require('node:crypto').createHash('sha256').update(sql).digest('hex')));
  await t.test('verified retry preserves timestamps and schema',async()=>{
    assert.equal(await applyDraftRelease(admin),'VERIFICADAS');
    assert.deepEqual(await history(),recorded);
    assert.equal((await triggers()).length,5);
    assert.ok((await triggers()).every(row=>row.tgenabled==='O'));
    assert.deepEqual(await state(),before);
  });
  await t.test('reject changed receipt and disabled trigger',async()=>{
    await admin.query("update public.temo_migrations_cloud set sha256='bad' where archivo=$1",[draftFiles[2]]);
    await assert.rejects(applyDraftRelease(admin),/HISTORY/);
    await admin.query('update public.temo_migrations_cloud set sha256=$1 where archivo=$2',[recorded[2].sha256,draftFiles[2]]);
    await admin.query('alter table temo.usuarios disable trigger borrar_lotes_revocados');
    await assert.rejects(applyDraftRelease(admin),/OBJECTS/);
    await admin.query('alter table temo.usuarios enable trigger borrar_lotes_revocados');
    assert.equal(await applyDraftRelease(admin),'VERIFICADAS');
  });
  await t.test('normal commit with the existing session lock',async()=>{
    await clearDrafts();
    await admin.query('delete from public.temo_migrations_cloud');
    await empty();
    await admin.query("select pg_advisory_lock(hashtext('temo-cloud-migrations'))");
    try{
      assert.equal(await applyDraftRelease(admin),'APLICADAS');
      assert.equal(await applyDraftRelease(admin),'VERIFICADAS');
      assert.deepEqual((await history()).map(r=>r.sha256),recorded.map(r=>r.sha256));
      assert.deepEqual(await state(),before);
    }finally{await admin.query("select pg_advisory_unlock(hashtext('temo-cloud-migrations'))");}
  });
  await admin.query('drop table public.temo_migrations_cloud');
 }catch(e){await admin.query('rollback');throw e;}
};
