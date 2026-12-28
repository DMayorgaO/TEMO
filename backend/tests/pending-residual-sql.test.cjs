require('reflect-metadata');
const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),{Client}=require('pg');
const {TransactionsService}=require('../dist/modules/transactions/transactions.service');
const {ShiftsService}=require('../dist/modules/shifts/shifts.service');
const {TransfersService}=require('../dist/modules/transfers/transfers.service');
const {createTransactionBatchSchema}=require('../dist/modules/transactions/transaction-batch.schema');
const counts=n=>({NIO:n?[{denomination:10,piles25:0,loose:n/10}]:[],USD:[]});
const settlement=n=>({primaryRateKind:'COMPRA',changeRateKind:'COMPRA',expectedChange:{NIO:0,USD:0},primaryCounts:counts(n),changeCounts:counts(0)});

test('Residual cross-currency compensation: SQL edit, reversal and prior payments', {skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:15000});
 await c.connect();await c.query('begin');let seq=0,failure=false;
 const db={query:(sql,args)=>c.query(sql,args),transaction:async work=>{
  const save='scope_'+(++seq);await c.query('savepoint '+save);
  try{const result=await work({query:(sql,args)=>{if(failure&&sql.includes('insert into temo.bitacora'))throw new Error('synthetic audit failure');return c.query(sql,args);}});await c.query('release savepoint '+save);return result;}
  catch(e){await c.query('rollback to savepoint '+save);await c.query('release savepoint '+save);throw e;}
 }};
 try{
  if(process.env.TEMO_TEST_EXPLICIT_PROFILE==='1'){
   assert.notEqual(process.env.TEMO_TEST_RESTRICTED_ROLE,'1','Choose one SQL profile');
   const {createExplicitPreviewRole,scopeDatabase}=require('./helpers/explicit-sql-profile.cjs');
   scopeDatabase(c,db,await createExplicitPreviewRole(c));
  }
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(c);
  const prefix='SCOPE_'+randomUUID().replaceAll('-','').slice(0,16),actors={};
  for(const [name,role] of [['admin','JEFA'],['owner','CAJERO'],['peer','CAJERO'],['other','CAJERO'],['transfer','TRANSFERISTA']]){
   actors[name]=(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,estado,debe_cambiar_contrasena)
    select id_rol,$1,'QA',$2,'not-a-login-credential','ACTIVO',false from temo.roles where codigo=$3
    returning id_usuario as id,version_sesion as "sessionVersion",usuario as username,$3::text as "roleCode"`,[prefix,prefix+name,role])).rows[0];
  }
  await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[actors.admin.id]);
  const branches=[];
  for(let i=0;i<2;i++){
   const branch=(await c.query(`insert into temo.sucursales(codigo,nombre,estado) values($1,$1,'ACTIVO') returning id_sucursal as id,nombre`,[prefix+i])).rows[0];branches.push(branch);
   await c.query(`insert into temo.cuentas_sucursales(id_sucursal,id_cuenta) select $1,cb.id_cuenta from temo.cuentas_bancarias cb join temo.entidades_bancarias e using(id_entidad) where cb.estado='ACTIVO' and e.codigo='BAC'`,[branch.id]);
  }
  const shifts=new ShiftsService(db),transactions=new TransactionsService(db),transfers=new TransfersService(db),records={};
  for(const [index,name] of ['owner','peer','other'].entries()){
   const actor=actors[name],branch=branches[index===2?1:0];
   await c.query('insert into temo.usuarios_sucursales(id_usuario,id_sucursal) values($1,$2)',[actor.id,branch.id]);
   const shift=await shifts.create({branchId:branch.id,branch:branch.nombre,register:'QA '+index,cashier:actor.username,counts:{NIO:[{denomination:1,piles25:40,loose:0}],USD:[{denomination:1,piles25:4,loose:0}]},balances:[],notes:prefix,prepared:false},actors.admin);
   const group=async(currency,amount,cash,pending=false)=>transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:shift.database_id,userId:actor.id,rates:{buy:36.4,sell:37},transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount,description:prefix,...(pending?{pendingName:prefix+name}:{})}],settlement:{...settlement(cash),primaryRateKind:currency==='USD'?'VENTA':'COMPRA'}}),{actor});
   const normal=await group('NIO',10,10),dollar=await group('USD',10,370),pending=await group('NIO',10,0,true);
   const pendingId=(await c.query('select id_pendiente from temo.pagos_pendientes where id_transaccion=$1',[pending.transactions[0].id])).rows[0].id_pendiente;
   const transfer=await transfers.create({shiftId:shift.database_id,type:'EFECTIVO',direction:'EGRESO',currency:'NIO',amount:100,cashLines:counts(100).NIO,description:prefix},actor);
   records[name]={shift:shift.database_id,normal:normal.transactions[0].id,dollar:dollar.transactions[0].id,pending:pending.transactions[0].id,pendingId,transfer:transfer.database_id};
  }
  const rates={buy:36.4,sell:37},actor=actors.owner,shift=records.owner.shift;
  const cash=(currency,n)=>({NIO:[],USD:[],[currency]:n?[{denomination:1,piles25:0,loose:n}]:[]});
  const version=async id=>(await c.query('select g.version_edicion::text v from temo.transacciones t join temo.grupos_transacciones g using(id_grupo_transacciones) where id_transaccion=$1',[id])).rows[0].v;
  const snapshot=async()=>{
   const result={};
   const queries={
    transacciones:'select t.* from temo.transacciones t where id_turno=any($1::uuid[])',
    transacciones_montos:'select m.* from temo.transacciones_montos m join temo.transacciones t using(id_transaccion) where t.id_turno=any($1::uuid[])',
    grupos_transacciones:'select g.* from temo.grupos_transacciones g where exists(select 1 from temo.transacciones t where t.id_grupo_transacciones=g.id_grupo_transacciones and t.id_turno=any($1::uuid[]))',
    pagos_pendientes:'select p.* from temo.pagos_pendientes p join temo.transacciones t using(id_transaccion) where t.id_turno=any($1::uuid[])',
    abonos_pendientes:'select p.* from temo.abonos_pendientes p where id_turno_aplicacion=any($1::uuid[])',
    arqueos:'select a.* from temo.arqueos a where id_turno=any($1::uuid[])',
    arqueos_denominaciones:'select d.* from temo.arqueos_denominaciones d join temo.arqueos a using(id_arqueo) where a.id_turno=any($1::uuid[])',
    movimientos_efectivo:'select m.* from temo.movimientos_efectivo m where id_turno=any($1::uuid[])',
    movimientos_cuentas:'select m.* from temo.movimientos_cuentas m join temo.transacciones t using(id_transaccion) where t.id_turno=any($1::uuid[])',
    saldos_turno_cuentas:'select s.* from temo.saldos_turno_cuentas s where id_turno=any($1::uuid[])',
    bitacora:'select b.* from temo.bitacora b where id_usuario=any($1::uuid[])',
    solicitudes_financieras:'select r.* from temo.solicitudes_financieras r where id_usuario=any($1::uuid[])',
   };
   for(const [table,sql] of Object.entries(queries)){
    const ids=['bitacora','solicitudes_financieras'].includes(table)?Object.values(actors).map(a=>a.id):Object.values(records).map(r=>r.shift);
    const data=(await c.query(`select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text),'[]') data from (${sql}) x`,[ids])).rows[0].data;
    result[table]=require('node:crypto').createHash('sha256').update(JSON.stringify(data)).digest('hex');
   }
   return result;
  };
  const integritySql=require('node:fs').readFileSync(require.resolve('../../scripts/lib/shift-integrity.sql'),'utf8');
  const inspect=async(id=shift)=>{
   await c.query('savepoint diagnostic');
   try{
    await c.query("set local statement_timeout='3s'");
    await c.query('set local transaction_read_only=on');
    return (await c.query(integritySql,[id])).rows[0];
   }finally{await c.query('rollback to diagnostic');await c.query('release diagnostic');}
  };
  const clean=async()=>assert.deepEqual((await inspect()).issues,{});
  await t.test('shift integrity: coverage and isolation',async()=>{
   const before=await snapshot(),report=await inspect();
   assert.deepEqual(report.issues,{});
   assert.equal(report.transactions,3);assert.equal(report.transfers,1);
   assert.equal(report.receipts,3);assert.equal(report.unlinked,1);
   assert.equal(report.balances,0);assert.ok(report.cash>0);assert.equal(report.pending,1);
   assert.equal(await inspect(randomUUID()),undefined);
   assert.deepEqual(await snapshot(),before);
  });
  const probe=async(name,work)=>t.test(name,async()=>{
   await c.query('savepoint synthetic_gap');
   try{await work();assert.deepEqual((await inspect(records.peer.shift)).issues,{});}
   finally{await c.query('rollback to synthetic_gap');await c.query('release synthetic_gap');}
   await clean();
  });
  for(const batch of [false,true])await probe('Payment draft identity, version race and receipt '+(batch?'batch':'single'),async()=>{
   const {BatchDraftGateway}=require('../dist/modules/transactions/batch-draft-gateway');
   const key=require('node:crypto').randomBytes(32).toString('hex');
   const gateway=new BatchDraftGateway(db,{get:k=>k==='BATCH_DRAFT_KEY'?key:undefined});
   gateway.onModuleDestroy();
   const ids=batch?[records.owner.pendingId,records.peer.pendingId]:[records.owner.pendingId];
   const selection={method:batch?'EFECTIVO':'INDIVIDUAL',rows:ids.map(id=>({id,balance:batch?'10.0000':'10',currency:'NIO',type:'POR_COBRAR'}))};
   const call=(action,input,owner=actor)=>gateway.payment(owner,{selection,action,input});
   const {shiftId,version}=await call('load');
   assert.equal(shiftId,shift);
   const requestId=randomUUID();
   const draft={cash:{cashCountNio:{nio10:{loose:String(ids.length)}},cashCountUsd:{},changeCashCountNio:{},changeCashCountUsd:{},cashView:'received',exchangeRate:{buy:'36.40',sell:'37'},specialExchangeRateEnabled:false,changeExchangeRateType:'Compra'}};
   const input={requestId,shiftId,version,draft,revision:null};
   assert.equal((await call('save',input)).status,'saved');
   assert.deepEqual((await call('load')).draft,draft);
   assert.equal((await call('load',undefined,actors.peer)).status,'empty');
   await assert.rejects(call('load',undefined,actors.other),e=>e.getStatus()===409);
   await assert.rejects(call('save',input),e=>e.getStatus()===409);
   const payment={requestId,rates,settlement:settlement(ids.length*10),paymentVersion:version};
   const pay=()=>batch?transactions.payPendingBatch({...payment,method:'EFECTIVO',pendingIds:ids},actor):transactions.payPending(ids[0],payment,actor);
   await c.query('savepoint stale_payment');
   await c.query('update temo.pagos_pendientes set saldo_pendiente=9 where id_pendiente=$1',[ids.at(-1)]);
   await assert.rejects(call('load'),e=>e.getStatus()===409);
   await assert.rejects(pay(),e=>e.getStatus()===409);
   assert.equal((await c.query('select 1 from temo.solicitudes_financieras where id_solicitud=$1',[requestId])).rowCount,0);
   await c.query('rollback to stale_payment');
   const receipt=await pay();
   assert.equal(receipt.estado,'PAGADO');
   assert.equal((await c.query('select 1 from temo.borradores_lote where id_solicitud=$1',[requestId])).rowCount,0);
   assert.equal((await pay()).estado,'PAGADO');
   await assert.rejects(call('load'),e=>e.getStatus()===409);
  });
  await probe('Version-bound edit drafts preserve ownership and reject superseded financial records',async()=>{
   const {BatchDraftGateway}=require('../dist/modules/transactions/batch-draft-gateway');
   const key=require('node:crypto').randomBytes(32).toString('hex');
   const gateway=new BatchDraftGateway(db,{get:k=>k==='BATCH_DRAFT_KEY'?key:undefined});
   gateway.onModuleDestroy();
   const anchor=records.owner.normal;
   const group=(await c.query('select id_grupo_transacciones id from temo.transacciones where id_transaccion=$1',[anchor])).rows[0].id;
   const cash={type:'EFECTIVO',direction:'EGRESO',currency:'NIO',accountId:'',amount:'90',description:prefix,piles:{}};
   const state={drafts:[{entity:'BAC',movementCode:'DC',currency:'NIO',amountValue:'10',pendingName:'',description:prefix,cashCountNio:{},cashCountUsd:{},changeCashCountNio:{},changeCashCountUsd:{},exchangeRateType:'Compra',changeExchangeRateType:'Compra'}],activeTabIndex:0,cashView:'received',selectedSettlementPendingIds:[],specialExchangeRateEnabled:false,exchangeRate:{buy:'36.40',sell:'37'}};
   for(const transfer of [false,true]){
    const id=transfer?records.owner.transfer:group;
    const ver=transfer?(await c.query('select version_edicion::text v from temo.transferencias where id_transferencia=$1',[id])).rows[0].v:await version(anchor);
    const check=transfer?transfers.authorizeTransferDraft.bind(transfers):transactions.authorizeGroupDraft.bind(transactions);
    const requestId=randomUUID(),draft=transfer?cash:{anchor,ids:[anchor],removed:[],state};
    const save={action:'save',input:{shiftId:shift,requestId,revision:null,draft}},load={action:'load',shiftId:shift};
    const call=(command,owner=actor,v=ver)=>gateway.handle(owner,{id,version:v,command},transfer,check);
    await assert.rejects(call(save,actors.other),e=>e.getStatus()===403);
    await assert.rejects(call(save,actor,'9999999999999999'),e=>e.getStatus()===409);
    assert.equal((await call(save)).status,'saved');
    assert.deepEqual((await call(load)).draft,draft);
    assert.equal((await call(load,actors.admin)).status,'empty');
    await c.query('savepoint closed_edit_draft');
    try{
      await c.query("update temo.turnos set estado='CERRADO' where id_turno=$1",[shift]);
      await assert.rejects(call(load),e=>[403,409].includes(e.getStatus()));
      if(transfer)await assert.rejects(call(save,actors.admin),e=>e.getStatus()===409);
      else {
        const current=await version(anchor);
        const adminSave={action:'save',input:{...save.input,requestId:randomUUID()}};
        assert.equal((await call(adminSave,actors.admin,current)).status,'saved');
        assert.deepEqual((await call(load,actors.admin,current)).draft,draft);
      }
    }finally{await c.query('rollback to closed_edit_draft');await c.query('release closed_edit_draft');}
    if(transfer)await transfers.update(id,{shiftId:shift,type:'EFECTIVO',direction:'EGRESO',currency:'NIO',amount:90,cashLines:counts(90).NIO,description:prefix,requestId,expectedVersion:ver},actor);
    else await c.query('update temo.grupos_transacciones set version_edicion=version_edicion+1 where id_grupo_transacciones=$1',[group]);
    await assert.rejects(call(load),e=>e.getStatus()===409);
    if(transfer)assert.equal((await c.query('select 1 from temo.borradores_lote where id_solicitud=$1',[requestId])).rowCount,0);
    else assert.equal((await call(load,actor,await version(anchor))).status,'empty');
   }
  });
  for(const [code,sql,id] of [
   ['PENDIENTE','update temo.pagos_pendientes set saldo_pendiente=saldo_pendiente-0.01 where id_pendiente=$1',records.owner.pendingId],
   ['ARQUEO',"update temo.arqueos set monto_total=monto_total+0.01 where id_turno=$1 and tipo='ACTUAL' and monto_total>500",shift],
   ['MOVIMIENTO','update temo.movimientos_cuentas set monto=monto+0.01 where id_transaccion=$1',records.owner.normal],
   ['TRANSFERENCIA','update temo.transferencias set monto=monto+0.01 where id_transferencia=$1',records.owner.transfer],
  ])await probe(code+' detects one cent',async()=>{
   assert.equal((await c.query(sql,[id])).rowCount,1);
   assert.deepEqual((await inspect()).issues,{[code]:1});
  });
  await probe('duplicate receipt, wrong members and unmatched actor audit',async()=>{
   await c.query(`insert into temo.solicitudes_financieras(id_usuario,operacion,id_solicitud,huella,resultado)
    select $1,'CREAR_TRANSACCIONES',$2,repeat('a',64),jsonb_build_object('groupId',id_grupo_transacciones)
    from temo.transacciones where id_transaccion=$3`,[actors.peer.id,randomUUID(),records.owner.normal]);
   assert.deepEqual((await inspect()).issues,{RECIBO_DUPLICADO:1,RECIBO_GRUPO:1,AUDITORIA:1});
  });
  await probe('closed BAC calculated balance versus legitimate system difference',async()=>{
   await c.query(`insert into temo.saldos_turno_cuentas(id_turno,id_cuenta,saldo_inicial,saldo_final_calculado,saldo_final_sistema,fecha_registro_cierre)
    select $1,id_cuenta,100,80,79,now() from temo.movimientos_cuentas where id_transaccion=$2
    on conflict(id_turno,id_cuenta) do update set saldo_inicial=100,saldo_final_calculado=80,saldo_final_sistema=79,fecha_registro_cierre=now()`,[shift,records.owner.normal]);
   await c.query("update temo.turnos set estado='CERRADO' where id_turno=$1",[shift]);
   assert.ok((await inspect()).balances>0);await clean();
   await c.query('update temo.saldos_turno_cuentas set saldo_final_calculado=80.01 where id_turno=$1 and saldo_inicial=100',[shift]);
   assert.deepEqual((await inspect()).issues,{SALDO_CIERRE:1});
  });
  await probe('draft encryption, receipt reconciliation and live authorization',async()=>{
   const {BatchDraftProtection}=require('../dist/modules/transactions/batch-draft-protection');
   const key=require('node:crypto').randomBytes(32),vault=new BatchDraftProtection(key);
   const scope={shiftId:shift,requestId:randomUUID()};
   const draft={rows:[{currency:'NIO',amount:'3655.00'},{currency:'USD',amount:'100.00'}],rate:'36.55',pending:[records.owner.pendingId]};
   const sealed=vault.seal(actor,scope,draft);
   assert.ok(!sealed.includes(Buffer.from('3655.00')));
   assert.notDeepEqual(sealed,vault.seal(actor,scope,draft));
   const recover=(data=sealed,who=actor,target=scope,instance=vault)=>db.transaction(client=>instance.recover(client,who,target,data));
   assert.deepEqual(await recover(sealed,actor,scope,new BatchDraftProtection(key)),{status:'review',draft});
   const damaged=Buffer.from(sealed);damaged[14]^=1;
   for(const data of [damaged,sealed.subarray(1),vault.seal(actor,scope,draft,Date.now()-7200000),vault.seal(actor,scope,draft,Date.now()+60000)])
    await assert.rejects(recover(data),e=>e.getStatus()===409);
   await assert.rejects(recover(sealed,actor,scope,new BatchDraftProtection(Buffer.alloc(32))),e=>e.getStatus()===409);
   await assert.rejects(recover(sealed,actor,{...scope,requestId:randomUUID()}),e=>e.getStatus()===409);
   await assert.rejects(recover(sealed,actors.peer),e=>e.getStatus()===403);
   await assert.rejects(recover(sealed,actors.peer,{...scope,shiftId:records.peer.shift}),e=>e.getStatus()===409);
   await assert.rejects(recover(sealed,{...actor,sessionVersion:actor.sessionVersion+1}),e=>e.getStatus()===403);
   const existing=(await c.query("select id_solicitud from temo.solicitudes_financieras where id_usuario=$1 and operacion='CREAR_TRANSACCIONES' limit 1",[actor.id])).rows[0];
   const done={...scope,requestId:existing.id_solicitud};
   assert.deepEqual(await recover(vault.seal(actor,done,draft),actor,done),{status:'confirmed'});
   for(const state of ['PENDIENTE_APROBACION','CERRADO']){
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[shift,state]);
    await assert.rejects(recover(),e=>e.getStatus()===403);
   }
  });
  await probe('missing bank line is reported separately under current catalog',async()=>{
   assert.equal((await inspect()).missing_by_current_catalog,0);
   await c.query('delete from temo.movimientos_cuentas where id_transaccion=$1',[records.owner.normal]);
   assert.equal((await inspect()).missing_by_current_catalog,1);
  });
  await probe('cash transfer edit, reversal and cancellation remain balanced',async()=>{
   const id=records.owner.transfer;
   const current=async()=>(await c.query('select version_edicion::text v from temo.transferencias where id_transferencia=$1',[id])).rows[0].v;
   await transfers.update(id,{shiftId:shift,type:'EFECTIVO',direction:'EGRESO',currency:'NIO',amount:90,cashLines:counts(90).NIO,description:prefix,requestId:randomUUID(),expectedVersion:await current()},actor);
   await clean();
   await transfers.void(id,'QA reversal',actor,{requestId:randomUUID(),expectedVersion:await current()});
   await clean();
  });
  const money=async()=>{const d=await shifts.detail(shift,actor);for(const section of Object.values(d.cashCounts))for(const value of Object.values(section))value.lines=value.lines.filter(l=>l.piles25*25+l.loose>0);return {cash:d.cashCounts,expected:d.expectedCash,balances:d.balances.map(r=>[r.account_id,r.calculated,r.system])};};
  for(const mode of ['sale','sale-D','buy','buy-D'])for(const prior of [false,true])await t.test(`${mode}, residual cash and prior payment=${prior}`,async()=>{
   await c.query('savepoint residual');try{
    const sale=mode.startsWith('sale'),special=mode.endsWith('-D'),currency=sale?'NIO':'USD',debtCurrency=sale?'USD':'NIO';
    const buy=special?36.55:36.4,debt=sale?10:buy*10,withdraw=sale?500:15,deposit=sale?100:3,change=sale?30:2,increment=sale?10:1;
    const kind=sale?'VENTA':'COMPRA';
    const source=await transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:shift,userId:actor.id,rates,transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:debtCurrency,amount:debt+(prior?5:0),pendingName:prefix}],settlement:{...settlement(0),primaryRateKind:debtCurrency==='USD'?'VENTA':'COMPRA'}}),{actor});
    const id=(await c.query('select id_pendiente from temo.pagos_pendientes where id_transaccion=$1',[source.transactions[0].id])).rows[0].id_pendiente;
    if(prior){
     await c.query(`insert into temo.abonos_pendientes(id_pendiente,id_transaccion,id_turno_aplicacion,id_moneda,monto,id_usuario_creacion,tasa_compra_usada,tasa_venta_usada)
      select id_pendiente,id_transaccion,$2,id_moneda,5,$3,36.4,37 from temo.pagos_pendientes where id_pendiente=$1`,[id,shift,actor.id]);
     await c.query("update temo.pagos_pendientes set saldo_pendiente=$2,estado='ABONADO' where id_pendiente=$1",[id,debt]);
    }
    const oldPayments=(await c.query('select * from temo.abonos_pendientes where id_pendiente=$1 order by id_abono',[id])).rows;
    const beforeMoney=await money();
    const rows=[{entityCode:'BAC',movementCode:'RE',currencyCode:currency,amount:withdraw,settlement:{...settlement(0),primaryRateKind:kind,changeRateKind:kind}},
     {entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount:deposit,settlement:{...settlement(0),primaryRateKind:sale?'COMPRA':'VENTA',changeRateKind:kind,changeCounts:cash(currency,change)}}];
    const payload=createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:shift,userId:actor.id,rates,...(special?{specialExchangeRate:36.55}:{}),pendingSettlementIds:[id],transactions:rows,settlement:settlement(0)});
    const created=await transactions.createBatch(payload,{actor}),ids=created.transactions.map(r=>r.id);
    const payments=async()=>(await c.query('select * from temo.abonos_pendientes where id_pendiente=$1 order by id_abono',[id])).rows;
    const verifyPayments=async()=>{
     const ps=await payments();assert.equal(ps.length,oldPayments.length+1);
     for(const old of oldPayments)assert.deepEqual(ps.find(p=>p.id_abono===old.id_abono),old);
     const added=ps.find(p=>!oldPayments.some(o=>o.id_abono===p.id_abono));
     assert.equal(Number(added.monto),debt);assert.equal(Number(added.tasa_compra_usada),buy);assert.equal(Number(added.tasa_venta_usada),37);
     const pending=(await c.query('select estado,saldo_pendiente from temo.pagos_pendientes where id_pendiente=$1',[id])).rows[0];assert.equal(pending.estado,'PAGADO');assert.equal(Number(pending.saldo_pendiente),0);
    };
    await verifyPayments();await clean();
    const cashTotal=m=>m.cash.ACTUAL[currency].total;
    assert.equal(cashTotal(await money()),cashTotal(beforeMoney)-change,'Only delivered residual affects physical currency');
    const otherCurrency=currency==='USD'?'NIO':'USD';
    assert.equal((await money()).cash.ACTUAL[otherCurrency].total,beforeMoney.cash.ACTUAL[otherCurrency].total);
    const saved=await snapshot();
    await transactions.createBatch(payload,{actor});assert.deepEqual(await snapshot(),saved);
    // Compensated payments must be reversed with their group, not independently.
    await assert.rejects(()=>transactions.reopenPendingPayment(id,actor),e=>e.getStatus()===409);
    await transactions.reopenPaymentBatch(id,(await payments()).map(p=>p.id_abono),actor).then(()=>assert.fail('Expected protected compensation rejection'),e=>assert.equal(e.getStatus(),409));
    assert.deepEqual(await snapshot(),saved);
    const edit={requestId:randomUUID(),expectedVersion:await version(ids[0]),preferential:special,voidIds:[],updates:ids.map((id,i)=>({id,data:{...rows[i],pendingName:'',description:prefix,rates:{buy,sell:37},amount:rows[i].amount+(i===0?increment:0),settlement:i===0?rows[i].settlement:{...rows[i].settlement,changeCounts:cash(currency,change+increment)}}}))};
    const beforeEdit=await snapshot();
    await assert.rejects(()=>transactions.updateGroup(ids[0],edit,actors.other),e=>e.getStatus()===403);
    assert.deepEqual(await snapshot(),beforeEdit);
    failure=true;try{await assert.rejects(()=>transactions.updateGroup(ids[0],edit,actor),/synthetic audit failure/);}finally{failure=false;}
    assert.deepEqual(await snapshot(),beforeEdit,'Failed audit rolls back amounts, cash, payments and receipt');
    await transactions.updateGroup(ids[0],edit,actor);await verifyPayments();await clean();
    assert.equal(cashTotal(await money()),cashTotal(beforeMoney)-change-increment);
    const audit=(await c.query("select datos_nuevos from temo.bitacora where id_registro=$1 and accion='ACTUALIZAR' and tabla='grupos_transacciones' limit 1",[created.groupId])).rows[0];
    assert.equal(audit.datos_nuevos.compensationConversions.length,1);
    const conversion=audit.datos_nuevos.compensationConversions[0];
    assert.equal(conversion.kind,kind);assert.equal(conversion.rate,sale?37:buy);
    assert.ok(Math.abs(conversion.amount-(sale?370:10))<1e-8,'Conversion consumes only the outstanding debt once');
    const edited=await snapshot();await transactions.updateGroup(ids[0],edit,actor);assert.deepEqual(await snapshot(),edited);
    const invalid=structuredClone(edit);invalid.requestId=randomUUID();invalid.expectedVersion=await version(ids[0]);invalid.updates[0].data.amount=1;
    await assert.rejects(()=>transactions.updateGroup(ids[0],invalid,actor));assert.deepEqual(await snapshot(),edited);
    const cancel={requestId:randomUUID(),expectedVersion:await version(ids[0]),preferential:special,updates:[],voidIds:ids};
    await transactions.updateGroup(ids[0],cancel,actor);
    assert.deepEqual(await payments(),oldPayments,'Reversal preserves earlier payments');
    assert.equal(Number((await c.query('select saldo_pendiente from temo.pagos_pendientes where id_pendiente=$1',[id])).rows[0].saldo_pendiente),debt);
    assert.deepEqual(await money(),beforeMoney,'Cash, expected funds and bank balances restored');
    await clean();
    const reversed=await snapshot();await transactions.updateGroup(ids[0],cancel,actor);assert.deepEqual(await snapshot(),reversed);
    // D is scoped to the group. A later ordinary deposit must use normal rates.
    const next=await transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:shift,userId:actor.id,rates,
     transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:'NIO',amount:364}],settlement:{...settlement(0),primaryCounts:cash('USD',10)}}),{actor});
    const normal=(await c.query('select tasa_compra_usada,tasa_venta_usada from temo.transacciones where id_transaccion=$1',[next.transactions[0].id])).rows[0];
    assert.equal(Number(normal.tasa_compra_usada),36.4);assert.equal(Number(normal.tasa_venta_usada),37);
    assert.deepEqual(await payments(),oldPayments);
   }finally{await c.query('rollback to savepoint residual');await c.query('release savepoint residual');}
  });
 }finally{await c.query('rollback');await c.end();}
});
