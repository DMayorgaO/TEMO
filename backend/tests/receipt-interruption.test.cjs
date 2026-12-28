const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),{spawnSync}=require('node:child_process');
const {database,invoke}=require('./helpers/receipt-interruption.cjs');
const operations=['CREAR_TRANSACCIONES','EDITAR_TRANSACCION','ANULAR_TRANSACCION','EDITAR_GRUPO',
 'CREAR_TRANSFERENCIA','EDITAR_TRANSFERENCIA','ANULAR_TRANSFERENCIA','LIQUIDAR_PENDIENTE',
 'LIQUIDAR_PENDIENTES','CREAR_DIRECTORIO','EDITAR_DIRECTORIO'];
test('receipt interruption across processes',{skip:process.env.TEMO_TEST_PREVIEW!=='1'},async t=>{
 const db=database(),schema='qa_interrupt_'+randomUUID().replaceAll('-','');
 const actor={id:randomUUID(),roleCode:'CAJERO',sessionVersion:1};
 let created=false;
 try{
  await db.transaction(async c=>{
   await c.query(`create schema ${schema};
    create table ${schema}.roles(id_rol int primary key,codigo text,estado text);
    insert into ${schema}.roles values(1,'CAJERO','ACTIVO');
    create table ${schema}.usuarios(id_usuario uuid primary key,id_rol int,estado text,debe_cambiar_contrasena boolean,version_sesion int);
    create table ${schema}.solicitudes_financieras(like temo.solicitudes_financieras including all);
    create table ${schema}.effects(ref uuid,id uuid,amount numeric);
    create table ${schema}.audit(ref uuid,id uuid)`);
   await c.query(`insert into ${schema}.usuarios values($1,1,'ACTIVO',false,1)`,[actor.id]);
  });
  created=true;
  const snapshot=async ref=>(await db.query(`select
   (select count(*)::int from ${schema}.effects where ref=$1) effects,
   (select count(*)::int from ${schema}.audit where ref=$1) audits,
   (select resultado from ${schema}.solicitudes_financieras where id_solicitud=$1) receipt,
   (select count(*)::int from ${schema}.effects e join ${schema}.audit a using(ref,id)
    join ${schema}.solicitudes_financieras r on r.id_solicitud=e.ref and r.resultado->>'id'=e.id::text
    where e.ref=$1 and e.amount=10) matched`,[ref])).rows[0];
  for(const operation of operations)for(const phase of ['before','after'])await t.test(operation+' '+phase,async()=>{
   const requestId=randomUUID(),input={schema,actor,operation,requestId};
   const child=spawnSync(process.execPath,[require.resolve('./helpers/receipt-interruption.cjs'),phase,JSON.stringify(input)],
    {windowsHide:true,timeout:20000,stdio:'ignore'});
   assert.equal(child.status,phase==='before'?71:72);
   const first=await snapshot(requestId);
   if(phase==='before')assert.deepEqual(first,{effects:0,audits:0,matched:0,receipt:null});
   else assert.equal(first.matched,1);
   const result=await invoke(db,input);
   if(phase==='after')assert.deepEqual(result,first.receipt);
   const expected={effects:1,audits:1,matched:1,receipt:result};
   assert.deepEqual(await snapshot(requestId),expected);
   await assert.rejects(invoke(db,input,'forbidden'),/scope denied/);
   await assert.rejects(invoke(db,{...input,amount:11}),e=>e.getStatus()===409);
   await assert.rejects(invoke(db,{...input,actor:{...actor,sessionVersion:2}}),e=>e.getStatus()===403);
   assert.deepEqual(await invoke(db,input),result);
   assert.deepEqual(await snapshot(requestId),expected);
  });
 }finally{
  try{if(created){
   await db.query('drop schema '+schema+' cascade');
   assert.equal((await db.query('select to_regnamespace($1) present',[schema])).rows[0].present,null);
  }}finally{await db.onModuleDestroy();}
 }
});
