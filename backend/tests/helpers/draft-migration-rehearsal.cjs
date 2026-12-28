// SEG-13A. Only invoked on the newly initialized, schema-only disposable cluster.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

module.exports=async function rehearse(admin,dir){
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
 await admin.query('begin');
 try{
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
  const before=await state();
  assert.equal(before[0].users,'0');
  assert.equal(before[0].transactions,'0');
  await admin.query('savepoint before_drafts');
  for(const sql of files)await admin.query(sql);
  await admin.query('rollback to savepoint before_drafts');
  assert.equal(await present(),false);
  assert.deepEqual(await state(),before);
  for(const [i,sql] of files.entries()){
   await admin.query(sql);
   assert.equal((await triggers()).length,i+2);
  }
  assert.ok((await triggers()).every(row=>row.tgenabled==='O'));
  assert.deepEqual(await state(),before);
  await admin.query('commit');
 }catch(e){await admin.query('rollback');throw e;}
};