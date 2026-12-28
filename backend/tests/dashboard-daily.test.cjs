const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Client}=require('pg');
const {ShiftsService}=require('../dist/modules/shifts/shifts.service');
const {HandoversService}=require('../dist/modules/shifts/handovers.service');
const counts=n=>({NIO:[{denomination:100,piles25:0,loose:n}],USD:[{denomination:1,piles25:0,loose:3}]});
const denied=e=>[403,409].includes(e?.getStatus?.());
test('dashboard daily scope and cash differences with real SQL rollback',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:15000});
 await c.connect();await c.query('begin');let sequence=0,beforeWrite=null,failAudit=false;
 const query=(sql,args)=>{if(sql==='set transaction isolation level repeatable read read only')return Promise.resolve({rows:[]});if(failAudit&&/insert into temo.bitacora/i.test(sql))throw new Error('QA audit unavailable');return c.query(sql,args);};
 const db={query,transaction:async work=>{
  if(beforeWrite){const hook=beforeWrite;beforeWrite=null;await hook();}
  const save='mutation_'+(++sequence);await c.query('savepoint '+save);
  try{const result=await work({query});await c.query('release savepoint '+save);return result;}
  catch(e){await c.query('rollback to savepoint '+save);await c.query('release savepoint '+save);throw e;}
 }};
 const service=new ShiftsService(db);
 try{
  if(process.env.TEMO_TEST_EXPLICIT_PROFILE==='1'){
   assert.notEqual(process.env.TEMO_TEST_RESTRICTED_ROLE,'1');
   const {scopeDatabase,createExplicitPreviewRole}=require('./helpers/explicit-sql-profile.cjs');
   scopeDatabase(c,db,await createExplicitPreviewRole(c));
  }
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  const prefix='DASHBOARD_'+randomUUID().replaceAll('-','').slice(0,16);
  async function actor(role,index){return (await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,estado,debe_cambiar_contrasena)
   select id_rol,'Mutation','QA',$1,'not-a-login-credential','ACTIVO',false from temo.roles where codigo=$2
   returning id_usuario as id,usuario as username,version_sesion as "sessionVersion",$2::text as "roleCode"`,[prefix+index,role])).rows[0];}
  const admin=await actor('JEFA',0),owner=await actor('CAJERO',1),peer=await actor('CAJERO',2),other=await actor('CAJERO',3),transfer=await actor('TRANSFERISTA',4);
  await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[admin.id]);
  const branches=[];
  for(let i=0;i<2;i++)branches.push((await c.query(`insert into temo.sucursales(codigo,nombre,estado) values($1,$1,'ACTIVO') returning id_sucursal as id,nombre`,[prefix+i])).rows[0]);
  const inputs=[],shifts=[];
  for(const [index,user] of [owner,peer,other].entries()){
   const branch=branches[index===2?1:0];
   await c.query('insert into temo.usuarios_sucursales(id_usuario,id_sucursal) values($1,$2)',[user.id,branch.id]);
   const input={branchId:branch.id,branch:branch.nombre,register:'QA '+index,cashier:user.username,counts:counts(1),balances:[],notes:'QA fixture',prepared:false};inputs.push(input);
   shifts.push(await service.create(input,admin));
  }
  const id=shifts[0].database_id;

  // Fixtures live in one outer rollback transaction. Only SET TRANSACTION is intercepted;
  // every report calculation/permission and dataset query uses PostgreSQL.
  const day='2026-11-27',next='2026-11-28';
  await c.query("update temo.turnos set fecha_apertura='2026-11-27T15:00:00Z' where id_turno=any($1::uuid[])",[shifts.map(s=>s.database_id)]);
  const report=()=>service.dashboard(admin,day,next,day);
  const own=data=>data.cashDifferences.filter(row=>shifts.some(s=>s.database_id===row.shift_id));
  await t.test('non administrators are rejected',async()=>{for(const user of [owner,peer,other,transfer])await assert.rejects(service.dashboard(user,day,next,day),e=>e.getStatus()===403);});
  await t.test('open counts and registered difference match Arqueo per cashier and branch',async()=>{
   await service.saveCashCount(id,{counts:counts(2),changeNio:10},owner);
   const rows=own(await report());assert.equal(rows.length,3);const mine=rows.find(r=>r.shift_id===id);
   assert.ok(Math.abs(mine.differenceNio-90)<.000001);assert.ok(Math.abs(mine.differenceUsd-90/36.4)<.000001);assert.equal(mine.registeredNio,10);assert.equal(new Set(rows.map(r=>r.branch_id)).size,2);
  });
  await t.test('closed shift uses closing count instead of its current count',async()=>{
   await service.close(id,{counts:counts(3),balances:[],changeNio:10,observations:'QA'},admin);
   const mine=own(await report()).find(r=>r.shift_id===id);assert.equal(mine.state,'CERRADO');assert.ok(Math.abs(mine.differenceNio-190)<.000001);
  });
  await t.test('incomplete counts remain unknown instead of becoming a zero balance',async()=>{
   await c.query("delete from temo.arqueos where id_turno=$1 and tipo='ACTUAL' and id_moneda=(select id_moneda from temo.monedas where codigo='USD')",[shifts[1].database_id]);
   const row=own(await report()).find(r=>r.shift_id===shifts[1].database_id);assert.equal(row.complete,false);assert.equal(row.differenceNio,null);
  });
  await t.test('selected day honors Managua midnight independently of SQL timezone',async()=>{
   await c.query("update temo.turnos set fecha_apertura='2026-11-28T05:59:59Z' where id_turno=$1",[shifts[2].database_id]);
   for(const zone of ['UTC','America/Managua','Asia/Tokyo']){
    await c.query("select set_config('TimeZone',$1,true)",[zone]);assert.equal(own(await report()).length,3);
   }
   await c.query("update temo.turnos set fecha_apertura='2026-11-28T06:00:00Z' where id_turno=$1",[shifts[2].database_id]);assert.equal(own(await report()).length,2);
   assert.equal(own(await service.dashboard(admin,day,next,next)).length,1);
  });
  await t.test('pending summaries separate currencies and paid rows and use creation day',async()=>{
   const {TransactionsService}=require('../dist/modules/transactions/transactions.service');
   const {createTransactionBatchSchema}=require('../dist/modules/transactions/transaction-batch.schema');
   const transactions=new TransactionsService(db);
   await c.query("insert into temo.cuentas_sucursales(id_sucursal,id_cuenta) select $1,cb.id_cuenta from temo.cuentas_bancarias cb join temo.entidades_bancarias e using(id_entidad) where cb.estado='ACTIVO' and e.codigo='BAC' on conflict do nothing",[branches[1].id]);
   const records=[];
   for(const currency of ['NIO','USD']){
    const group=await transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:shifts[2].database_id,userId:other.id,rates:{buy:36.4,sell:37},transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount:10,description:'QA',pendingName:prefix}],settlement:{primaryRateKind:currency==='USD'?'VENTA':'COMPRA',changeRateKind:'COMPRA',expectedChange:{NIO:0,USD:0},primaryCounts:{NIO:[],USD:[]},changeCounts:{NIO:[],USD:[]}}}),{actor:other});
    records.push((await c.query("update temo.pagos_pendientes set fecha_creacion='2026-11-27T15:00:00Z' where id_transaccion=$1 returning id_pendiente",[group.transactions[0].id])).rows[0].id_pendiente);
   }
   let rows=(await report()).pendings.filter(r=>r.cashier_id===other.id);assert.equal(rows.length,2);assert.equal(rows.reduce((n,r)=>n+r.count,0),2);assert.ok(rows.every(r=>Number(r.outstanding)===10));
   await c.query("update temo.pagos_pendientes set estado='PAGADO',saldo_pendiente=0 where id_pendiente=$1",[records[0]]);
   rows=(await report()).pendings.filter(r=>r.cashier_id===other.id);assert.equal(rows.find(r=>r.state==='PAGADO').outstanding,'0.0000');assert.equal(Number(rows.find(r=>r.state==='PAGADO').original),10);
   await c.query("update temo.pagos_pendientes set fecha_creacion='2026-11-28T06:00:00Z' where id_pendiente=$1",[records[1]]);
   rows=(await report()).pendings.filter(r=>r.cashier_id===other.id);assert.equal(rows.length,1);assert.equal(rows[0].state,'PAGADO');
  });
 }finally{await c.query('rollback');await c.end();}
});

test('dashboard uses a real repeatable-read read-only database transaction', {skip:!process.env.TEMO_TEST_PREVIEW}, async()=>{
 const {ConfigService}=require('@nestjs/config');const {DatabaseService}=require('../dist/modules/database/database.service');
 const db=new DatabaseService(new ConfigService({DATABASE_URL:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',DATABASE_SSL:'false',APP_ENV:'development'}));
 try{
  const service=new ShiftsService({transaction:work=>db.transaction(async client=>{const result=await work(client);const settings=(await client.query("select current_setting('transaction_isolation') as isolation,current_setting('transaction_read_only') as readonly")).rows[0];assert.equal(settings.isolation,'repeatable read');assert.equal(settings.readonly,'on');return result;})});
  const result=await service.dashboard({roleCode:'JEFA'},'1900-01-01','1900-01-01','1900-01-01');assert.equal(result.tableDay,'1900-01-01');assert.equal(result.cashDifferences.length,0);assert.equal(result.pendings.length,0);
 }finally{await db.onModuleDestroy();}
});
