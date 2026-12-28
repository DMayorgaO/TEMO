const assert=require('node:assert/strict');
const {randomUUID,randomBytes}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {BatchDraftStore}=require('../../dist/modules/transactions/batch-draft-store');

module.exports=async function drill({admin,role,db,loginSecret,reconnect,onCut}){
 assert.equal(role,'temo_api');
 assert.equal(Number(admin.connectionParameters.port),55439);
 if(!(await admin.query("select to_regclass('temo.borradores_lote') present")).rows[0].present)
  await admin.query(readFileSync(require.resolve('../../../database/init/057_batch_drafts.sql'),'utf8'));
 if(!(await admin.query("select 1 from information_schema.columns where table_schema='temo' and table_name='borradores_lote' and column_name='clase'")).rowCount)
  await admin.query(readFileSync(require.resolve('../../../database/init/058_transfer_drafts.sql'),'utf8'));
 if(!(await admin.query("select 1 from pg_trigger where tgname='borrar_edicion_confirmada'")).rowCount)
  await admin.query(readFileSync(require.resolve('../../../database/init/059_edit_drafts.sql'),'utf8'));
 if(!(await admin.query("select 1 from pg_trigger where tgname='borrar_liquidacion_confirmada'")).rowCount)
  await admin.query(readFileSync(require.resolve('../../../database/init/060_payment_drafts.sql'),'utf8'));
 if(process.env.TEMO_TEST_RELEASE_DRAFTS!=='1')await admin.query('grant select,insert,update,delete on temo.borradores_lote to '+role);
 const one=async(sql,args)=>(await admin.query(sql,args)).rows[0];
 await admin.query("insert into temo.roles(codigo,nombre) values('CAJERO','QA')");
 const user=name=>one(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
 select id_rol,'QA','QA',$1,'synthetic',false from temo.roles where codigo='CAJERO'
 returning id_usuario id,version_sesion "sessionVersion",'CAJERO' "roleCode"`,[name]);
 const actor=await user('QA_OWNER'),peer=await user('QA_PEER');
 await admin.query(`insert into temo.sucursales(codigo,nombre) values('BR','BR');
 insert into temo.cajas(id_sucursal,codigo,nombre) select id_sucursal,'BOX','BOX' from temo.sucursales where codigo='BR'`);
 await admin.query("insert into temo.jornadas(fecha,id_sucursal,id_usuario_apertura) select current_date,id_sucursal,$1 from temo.sucursales where codigo='BR'",[actor.id]);
 const {shift}=await one(`insert into temo.turnos(id_jornada,id_sucursal,id_caja,id_cajero,id_usuario_apertura)
 select id_jornada,id_sucursal,id_caja,$1,$1 from temo.cajas join temo.jornadas using(id_sucursal) returning id_turno shift`,[actor.id]);
 const key=randomBytes(32),store=new BatchDraftStore(db,key);
 const row={entity:'BAC',movementCode:'DC',currency:'NIO',amountValue:'3655.00',pendingName:'PRIVATE_QA',description:'',
 cashCountNio:{},cashCountUsd:{usd100:{groups:'0',loose:'1'}},changeCashCountNio:{},changeCashCountUsd:{},
 exchangeRateType:'Compra',changeExchangeRateType:'Venta'};
 const draft={drafts:[row,{...row,currency:'USD'}],activeTabIndex:1,cashView:'received',selectedSettlementPendingIds:[randomUUID()],
 specialExchangeRateEnabled:true,exchangeRate:{buy:'36.40',sell:'37.00'}};
 const input={shiftId:shift,requestId:randomUUID(),revision:null,draft};
 const code=n=>e=>e.getStatus?.()===n;
 assert.throws(()=>store.save(actor,{...input,draft:{...draft,token:'private'}}));
 await assert.rejects(store.save(peer,input),code(403));
 const {BatchDraftGateway}=require('../../dist/modules/transactions/batch-draft-gateway');
 const gateway=new BatchDraftGateway(db,{get:k=>k==='BATCH_DRAFT_KEY'?key.toString('hex'):undefined});
 gateway.onModuleDestroy();
 await assert.rejects(gateway.handle(actor,{action:'load',shiftId:shift,userId:actor.id}),code(400));
 const first=await gateway.handle(actor,{action:'save',input});
 assert.equal((await gateway.handle(actor,{action:'load',shiftId:shift})).status,'review');
 assert.equal((await admin.query("select 1 from temo.bitacora where datos_nuevos->>'evento'='RECUPERAR_BORRADOR'")).rowCount,1);
 const tr={shiftId:shift,requestId:randomUUID(),revision:null,draft:{type:'EFECTIVO',direction:'EGRESO',currency:'USD',accountId:'',amount:'100',description:'PRIVATE_TR',piles:{usd100:{loose:'1'}}}};
 const saveTr=(owner,input)=>gateway.handle(owner,{action:'save',input},true);
 await assert.rejects(saveTr(peer,tr),code(403));
 await assert.rejects(saveTr(actor,{...tr,draft:{...tr.draft,type:'DIGITAL'}}),code(400));
 const savedTr=await saveTr(actor,tr);
 assert.deepEqual((await gateway.handle(actor,{action:'load',shiftId:shift},true)).draft,tr.draft);
 await assert.rejects(store.discard(actor,{shiftId:shift,requestId:tr.requestId,revision:savedTr.revision}),code(409));
 await assert.rejects(saveTr(actor,{...tr,requestId:randomUUID()}),code(409));
 await db.query("insert into temo.solicitudes_financieras(id_usuario,operacion,id_solicitud,huella,resultado) values($1,'CREAR_TRANSFERENCIA',$2,repeat('b',64),'{}')",[actor.id,tr.requestId]);
 assert.equal((await gateway.handle(actor,{action:'load',shiftId:shift,requestId:tr.requestId},true)).status,'confirmed');
 assert.equal((await gateway.handle(actor,{action:'load',shiftId:shift},true)).status,'empty');
 assert.equal((await store.load(actor,shift)).status,'review');
 for(const roleCode of ['TRANSFERISTA','JEFA']){
   await admin.query("insert into temo.roles(codigo,nombre) values($1,$2)",[roleCode,roleCode]);
   const manager=await one(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
    select id_rol,'QA','QA',$2,'synthetic',false from temo.roles where codigo=$1
    returning id_usuario id,version_sesion "sessionVersion"`,[roleCode,roleCode]);
   manager.roleCode=roleCode;
   const digital={...tr,requestId:randomUUID(),draft:{...tr.draft,type:'DIGITAL',direction:'INGRESO',accountId:randomUUID(),piles:{}}};
   if(roleCode==='JEFA'){
     await assert.rejects(saveTr(manager,digital),code(403));
     await admin.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[manager.id]);
   }
   const {revision}=await saveTr(manager,digital);
   assert.equal((await gateway.handle(actor,{action:'load',shiftId:shift},true)).status,'empty');
   assert.deepEqual((await gateway.handle(manager,{action:'load',shiftId:shift},true)).draft,digital.draft);
   await gateway.handle(manager,{action:'discard',input:{requestId:digital.requestId,shiftId:shift,revision}},true);
   await admin.query('delete from temo.borradores_lote where id_usuario=$1 and contenido is null',[manager.id]);
 }
 const raw=await one('select contenido,vence from temo.borradores_lote');
 assert.ok(!raw.contenido.includes(Buffer.from('PRIVATE_QA')));
 assert.equal(await store.load(peer,shift),null);
 await assert.rejects(store.save(actor,{...input,requestId:randomUUID()}),code(409));
 await assert.rejects(new BatchDraftStore(db,randomBytes(32)).load(actor,shift),code(409));
 // Child gets ephemeral credentials through stdin only. No credentials in argv/logs.
 const child=require('node:child_process').spawnSync(process.execPath,[__filename],{
  input:JSON.stringify({role,loginSecret,key:key.toString('hex'),shift,actor,draft}),
  timeout:20000,windowsHide:true,stdio:['pipe','ignore','ignore']
 });
 assert.equal(child.status,0,'fresh Node process must recover all draft fields');
 const other=reconnect();
 try{
  const restarted=new BatchDraftStore(other,key);
  assert.deepEqual((await restarted.load(actor,shift)).draft,draft);
  const edit={...input,revision:first.revision};
  await admin.query("update temo.borradores_lote set actualizado=clock_timestamp()+interval '1 second'");
  await assert.rejects(store.save(actor,edit),code(429));
  await admin.query("update temo.borradores_lote set actualizado=clock_timestamp()-interval '2 seconds'");
  const race=await Promise.allSettled([store.save(actor,edit),restarted.save(actor,edit)]);
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(race.find(r=>r.status==='rejected').reason.getStatus(),409);
  const current=await restarted.load(actor,shift);
  assert.deepEqual((await one('select vence from temo.borradores_lote')).vence,raw.vence);
  const cancel={shiftId:shift,requestId:input.requestId,revision:current.revision};
  await assert.rejects(store.discard(actor,{...cancel,revision:first.revision}),code(409));
  await store.discard(actor,cancel);
  assert.equal((await one('select contenido from temo.borradores_lote')).contenido,null);
  await assert.rejects(store.save(actor,input),code(409));
 }finally{await other.onModuleDestroy();}
 const next={...input,requestId:randomUUID()};
 await store.save(actor,next);
 await admin.query("update temo.borradores_lote set vence=clock_timestamp()-interval '1 second'");
 assert.equal(await store.load(actor,shift),null);
 await gateway.cleanup();
 assert.equal(await store.purge(),0);
 assert.equal((await admin.query('select 1 from temo.borradores_lote')).rowCount,0);
 const done={...input,requestId:randomUUID()};
 await store.save(actor,done);
 const receipt="insert into temo.solicitudes_financieras(id_usuario,operacion,id_solicitud,huella,resultado) values($1,'CREAR_TRANSACCIONES',$2,repeat('a',64),'{}')";
 await assert.rejects(db.transaction(async c=>{
  await c.query(receipt,[actor.id,done.requestId]);
  assert.equal((await c.query('select 1 from temo.borradores_lote')).rowCount,0);
  throw Error('rollback');
 }),/rollback/);
 assert.deepEqual((await store.load(actor,shift)).draft,draft);
 await db.query(receipt,[actor.id,done.requestId]);
 assert.equal(await store.load(actor,shift),null);
 assert.deepEqual(await gateway.handle(actor,{action:'load',shiftId:shift,requestId:done.requestId}),{status:'confirmed'});
 assert.deepEqual(await store.save(actor,done),{status:'confirmed'});
 const pending={...input,requestId:randomUUID()};
 await store.save(actor,pending);
 if(onCut)await onCut({actor,peer,pending,done,receipt,draftKey:key});
 await db.query('update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[actor.id]);
 await assert.rejects(store.load(actor,shift),code(403));
 assert.equal((await admin.query('select 1 from temo.borradores_lote')).rowCount,0);
};

if(require.main===module){
 const {DatabaseService}=require('../../dist/modules/database/database.service');
 const {role,loginSecret,key,shift,actor,draft}=JSON.parse(readFileSync(0,'utf8'));
 assert.equal(role,'temo_api');
 assert.match(loginSecret,/^[a-f0-9]{64}$/);
 const config={APP_ENV:'development',DATABASE_URL:'postgresql://'+role+':'+loginSecret+'@127.0.0.1:55439/temo_preview'};
 const db=new DatabaseService({get:(name,fallback)=>config[name]??fallback});
 new BatchDraftStore(db,Buffer.from(key,'hex')).load(actor,shift)
  .then(result=>assert.deepEqual(result.draft,draft))
  .catch(()=>{process.exitCode=1;}).finally(()=>db.onModuleDestroy());
}
