require('reflect-metadata');
const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto'),{Client}=require('pg');
const {Module,UnauthorizedException}=require('@nestjs/common');
const {NestFactory,Reflector}=require('@nestjs/core');
const {AuthGuard}=require('../dist/modules/auth/auth.guard');
const {DatabaseService}=require('../dist/modules/database/database.service');
const {TransactionsController}=require('../dist/modules/transactions/transactions.controller');
const {TransactionsService}=require('../dist/modules/transactions/transactions.service');
const {ShiftsController}=require('../dist/modules/shifts/shifts.controller');
const {ShiftsService}=require('../dist/modules/shifts/shifts.service');
const {HandoversService}=require('../dist/modules/shifts/handovers.service');
const {TransfersController}=require('../dist/modules/transfers/transfers.controller');
const {TransfersService}=require('../dist/modules/transfers/transfers.service');
const {DollarPurchasesController}=require('../dist/modules/dollar-purchases/dollar-purchases.controller');
const {DollarPurchasesService}=require('../dist/modules/dollar-purchases/dollar-purchases.service');
const {DirectoryController}=require('../dist/modules/directory/directory.controller');
const {DirectoryService}=require('../dist/modules/directory/directory.service');
const {CatalogsController}=require('../dist/modules/catalogs/catalogs.controller');
const {CatalogsService}=require('../dist/modules/catalogs/catalogs.service');
const {createTransactionBatchSchema}=require('../dist/modules/transactions/transaction-batch.schema');
const counts=n=>({NIO:n?[{denomination:10,piles25:0,loose:n/10}]:[],USD:[]});
const settlement=n=>({primaryRateKind:'COMPRA',changeRateKind:'COMPRA',expectedChange:{NIO:0,USD:0},primaryCounts:counts(n),changeCounts:counts(0)});

test('HTTP and real SQL scope matrix: roles, branches, shift states, shared pending, totals and exports', {skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:15000});
 await c.connect();await c.query('begin');let seq=0,app,checked=0;
 const db={query:(sql,args)=>c.query(sql,args),transaction:async work=>{
  const save='scope_'+(++seq);await c.query('savepoint '+save);
  try{const result=await work(c);await c.query('release savepoint '+save);return result;}
  catch(e){await c.query('rollback to savepoint '+save);await c.query('release savepoint '+save);throw e;}
 }};
 try{
  await require('./helpers/handover-fixture-locks.cjs')(c);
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
  const shifts=new ShiftsService(db),transactions=new TransactionsService(db),transfers=new TransfersService(db),purchases=new DollarPurchasesService(db),records={};
  for(const [index,name] of ['owner','peer','other'].entries()){
   const actor=actors[name],branch=branches[index===2?1:0];
   await c.query('insert into temo.usuarios_sucursales(id_usuario,id_sucursal) values($1,$2)',[actor.id,branch.id]);
   const shift=await shifts.create({branchId:branch.id,branch:branch.nombre,register:'QA '+index,cashier:actor.username,counts:counts(1000),balances:[],notes:prefix,prepared:false},actors.admin);
   const group=async(currency,amount,cash,pending=false)=>transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:shift.database_id,userId:actor.id,rates:{buy:36.4,sell:37},transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount,description:prefix,...(pending?{pendingName:prefix+name}:{})}],settlement:{...settlement(cash),primaryRateKind:currency==='USD'?'VENTA':'COMPRA'}}),{actor});
   const normal=await group('NIO',10,10),dollar=await group('USD',10,370),pending=await group('NIO',10,0,true);
   const pendingId=(await c.query('select id_pendiente from temo.pagos_pendientes where id_transaccion=$1',[pending.transactions[0].id])).rows[0].id_pendiente;
   const transfer=await transfers.create({shiftId:shift.database_id,type:'EFECTIVO',direction:'EGRESO',currency:'NIO',amount:100,cashLines:counts(100).NIO,description:prefix},actor);
   records[name]={shift:shift.database_id,normal:normal.transactions[0].id,dollar:dollar.transactions[0].id,pending:pending.transactions[0].id,pendingId,transfer:transfer.database_id};
  }
  class Fixture{}Module({controllers:[TransactionsController,ShiftsController,TransfersController,DollarPurchasesController,DirectoryController,CatalogsController],providers:[{provide:DatabaseService,useValue:db},{provide:TransactionsService,useValue:transactions},{provide:ShiftsService,useValue:shifts},{provide:HandoversService,useValue:new HandoversService(db,shifts)},{provide:TransfersService,useValue:transfers},{provide:DollarPurchasesService,useValue:purchases},{provide:DirectoryService,useValue:new DirectoryService(db)},{provide:CatalogsService,useValue:new CatalogsService(db)}]})(Fixture);
  app=await NestFactory.create(Fixture,{logger:false});app.setGlobalPrefix('api');
  // Tokens identify synthetic fixture users only; AuthGuard and every route/service/SQL are real.
  app.useGlobalGuards(new AuthGuard(new Reflector(),{validateAccessToken:async token=>{if(!actors[token])throw new UnauthorizedException();return actors[token];}}));
  await app.listen(0,'127.0.0.1');const base=await app.getUrl();
  const invoke=async(path,actor,status=200,body,method=body?'POST':'GET')=>{
   const response=await fetch(base+'/api'+path,{method,headers:{authorization:'Bearer '+actor,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});checked++;
   assert.equal(response.status,status,`${actor} ${path} expected ${status}, got ${response.status}`);
   return response.json();
  };
  const ownIds=name=>['normal','dollar','pending'].map(key=>records[name][key]);
  const allIds=Object.values(records).flatMap(row=>['normal','dollar','pending'].map(key=>row[key]));
  const ownFiltered=(rows,ids=allIds)=>rows.filter(row=>ids.includes(row.database_id)).map(row=>row.database_id).sort();
  const auditCount=async()=>(await c.query("select count(*)::int n from temo.bitacora where accion='EXPORTAR' and id_usuario=any($1::uuid[])",[Object.values(actors).map(a=>a.id)])).rows[0].n;
  for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])await t.test('scope in source state '+state,async()=>{
   await c.query('savepoint phase');try{
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);
    const active=state!=='CERRADO';
    for(const name of Object.keys(actors)){
     const boss=name==='admin',owner=name==='owner',cashier=['owner','peer','other'].includes(name);
     await invoke('/shifts/'+records.owner.shift,name,boss||owner?200:404);
     const transferAllowed=boss||name==='transfer'||owner&&active;
     await invoke('/transfers/'+records.owner.transfer,name,transferAllowed?200:403);
     await invoke('/transactions/'+records.owner.normal+'/detail',name,boss||owner&&active?200:403);
     // Peer sees a pending group of the same branch/day, never an unrelated group.
     const pendingAllowed=boss||owner&&active||name==='peer';
     await invoke('/transactions/'+records.owner.pending+'/group-detail',name,pendingAllowed?200:403);
     await invoke('/transactions/pending/'+records.owner.pendingId+'/payments',name,pendingAllowed?200:403);
     if(cashier||boss){
      const expected=boss?allIds:owner&&!active?[]:ownIds(name);
      const listed=await invoke('/transactions?limit=200',name);assert.deepEqual(ownFiltered(listed),[...expected].sort());
      const table=await invoke('/transactions/table?search='+prefix+'&limit=1',name);assert.equal(table.total,expected.length);assert.equal(table.rows.length,Math.min(1,expected.length));
      const exported=await invoke('/transactions/export-filtered',name,201,{format:'EXCEL',query:{search:prefix,limit:'1'}});assert.deepEqual(ownFiltered(exported),[...expected].sort());
      const pendingRows=await invoke('/transactions/pending',name);
      const expectedPending=boss?Object.values(records).map(r=>r.pendingId):name==='other'?[records.other.pendingId]:owner&&!active?[]:owner&&state==='EN_REVISION'?[records.owner.pendingId]:[records.owner.pendingId,records.peer.pendingId];
      const actualPending=pendingRows.filter(row=>Object.values(records).some(r=>r.pendingId===row.database_id)).map(row=>row.database_id);
      assert.deepEqual(actualPending.sort(),expectedPending.sort());
     }else{
      await invoke('/transactions/table?search='+prefix,name,403);await invoke('/dollar-purchases',name,403);
     }
     const transferRows=await invoke('/transfers',name);const expectedTransfers=boss||name==='transfer'?Object.values(records).map(r=>r.transfer):owner&&!active?[]:[records[name].transfer];
     assert.deepEqual(ownFiltered(transferRows,Object.values(records).map(r=>r.transfer)),expectedTransfers.sort());
    }
    const before=await auditCount();
    await invoke('/transactions/export','peer',403,{format:'PDF',ids:[records.peer.normal,records.owner.normal]});
    await invoke('/shifts/export','peer',403,{format:'EXCEL',ids:[records.peer.shift,records.owner.shift]});
    assert.equal(await auditCount(),before,'Denied mixed exports cannot be audited as successful');
    const exported=await invoke('/transactions/export','admin',201,{format:'PDF',ids:[records.peer.normal,records.owner.normal]});assert.equal(exported.length,2);
   }finally{await c.query('rollback to savepoint phase');await c.query('release savepoint phase');}
  });
  await t.test('another day removes shared pending access while own live shift stays visible',async()=>{
   await c.query('savepoint phase');try{
    await c.query("update temo.turnos set fecha_apertura=fecha_apertura-interval '1 day' where id_turno=$1",[records.owner.shift]);
    await invoke('/transactions/'+records.owner.pending+'/detail','peer',403);
    await invoke('/transactions/pending/'+records.owner.pendingId+'/payments','peer',403);
    await invoke('/transactions/'+records.owner.pending+'/detail','owner');
    const rows=await invoke('/transactions/pending','peer');assert.ok(!rows.some(row=>row.database_id===records.owner.pendingId));
   }finally{await c.query('rollback to savepoint phase');await c.query('release savepoint phase');}
  });
  for(const timezone of ['UTC','America/Managua','Asia/Tokyo'])for(const sameDay of [false,true])await t.test(`pending sharing uses Managua day in ${timezone}: shared=${sameDay}`,async()=>{
   await c.query('savepoint phase');try{
    await c.query("select set_config('TimeZone',$1,true)",[timezone]);
    const source=sameDay?'2026-11-20T23:30:00Z':'2026-11-21T00:30:00Z';
    const target=sameDay?'2026-11-21T01:30:00Z':'2026-11-21T15:00:00Z';
    await c.query('update temo.turnos set fecha_apertura=$2 where id_turno=$1',[records.owner.shift,source]);
    await c.query('update temo.turnos set fecha_apertura=$2 where id_turno=$1',[records.peer.shift,target]);
    await invoke('/transactions/'+records.owner.pending+'/detail','peer',sameDay?200:403);
    await invoke('/transactions/'+records.owner.pending+'/group-detail','peer',sameDay?200:403);
    await invoke('/transactions/pending/'+records.owner.pendingId+'/payments','peer',sameDay?200:403);
    const rows=await invoke('/transactions/pending','peer');assert.equal(rows.some(row=>row.database_id===records.owner.pendingId),sameDay);
    await c.query('update temo.pagos_pendientes set fecha_creacion=$2 where id_pendiente=$1',[records.owner.pendingId,source]);
    const rates={buy:36.4,sell:37};
    const writes=[
     ['/transactions/pending/'+records.owner.pendingId+'/pay',{requestId:randomUUID(),rates,settlement:settlement(10)}],
     ['/transactions/pending/pay-batch',{requestId:randomUUID(),pendingIds:[records.owner.pendingId],method:'EFECTIVO',rates,settlement:settlement(10)}],
     ['/transactions/batch',{requestId:randomUUID(),shiftId:records.peer.shift,userId:actors.peer.id,rates,pendingSettlementIds:[records.owner.pendingId],transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:'NIO',amount:10,description:prefix}],settlement:settlement(20)}],
    ];
    for(const [path,payload] of writes){
     await c.query('savepoint payment');try{
      const before=(await c.query('select estado,saldo_pendiente from temo.pagos_pendientes where id_pendiente=$1',[records.owner.pendingId])).rows[0];
      const auditBefore=(await c.query('select count(*)::int n from temo.bitacora')).rows[0].n;
      await invoke(path,'peer',sameDay?201:409,payload);
      const after=(await c.query('select estado,saldo_pendiente from temo.pagos_pendientes where id_pendiente=$1',[records.owner.pendingId])).rows[0];
      if(sameDay){assert.equal(after.estado,'PAGADO');assert.equal(Number(after.saldo_pendiente),0);}
      else{assert.deepEqual(after,before);assert.equal((await c.query('select count(*)::int n from temo.bitacora')).rows[0].n,auditBefore);}
     }finally{await c.query('rollback to savepoint payment');await c.query('release savepoint payment');}
    }

   }finally{await c.query('rollback to savepoint phase');await c.query('release savepoint phase');}
  });
  const transferSnapshot=async()=>{
   const result={};
   for(const table of ['transferencias','transferencias_denominaciones','movimientos_efectivo','movimientos_cuentas']){
    result[table]=(await c.query(`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) as data from temo.${table} r where id_transferencia=$1`,[records.owner.transfer])).rows[0].data;
   }
   result.cash=(await c.query("select coalesce(jsonb_agg(to_jsonb(a) order by id_arqueo),'[]'::jsonb) data from temo.arqueos a where id_turno=$1",[records.owner.shift])).rows[0].data;
   result.denominations=(await c.query("select coalesce(jsonb_agg(to_jsonb(d) order by d.id_arqueo,d.id_denominacion),'[]'::jsonb) data from temo.arqueos_denominaciones d join temo.arqueos a using(id_arqueo) where a.id_turno=$1",[records.owner.shift])).rows[0].data;
   for(const table of ['bitacora','solicitudes_financieras'])result[table]=(await c.query(`select count(*)::int n from temo.${table}`)).rows[0].n;
   return result;
  };
  for(const currency of ['NIO','USD'])for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))for(const operation of ['edit','void'])await t.test(`transfer ${operation}: ${currency}, ${name}, ${state}`,async()=>{
   const originalTransfer=records.owner.transfer;
   await c.query('savepoint transfer_matrix');try{
    if(currency==='USD'){
     await transfers.create({shiftId:records.owner.shift,type:'EFECTIVO',direction:'INGRESO',currency,amount:500,cashLines:counts(500).NIO,description:prefix},actors.admin);
     records.owner.transfer=(await transfers.create({shiftId:records.owner.shift,type:'EFECTIVO',direction:'EGRESO',currency,amount:100,cashLines:counts(100).NIO,description:prefix},actors.owner)).database_id;
    }
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);
    const version=(await c.query('select version_edicion::text version from temo.transferencias where id_transferencia=$1',[records.owner.transfer])).rows[0].version;
    const manager=['admin','transfer'].includes(name);
    const status=manager?(state==='CERRADO'?409:operation==='edit'?200:201):name!=='owner'||state==='CERRADO'?403:state==='PENDIENTE_APROBACION'?409:operation==='edit'?200:201;
    const requestId=randomUUID();
    const payload=operation==='edit'?{requestId,expectedVersion:version,shiftId:records.owner.shift,type:'EFECTIVO',direction:'EGRESO',currency,amount:110,cashLines:counts(110).NIO,description:prefix}:{requestId,expectedVersion:version,reason:'Synthetic scope check'};
    const route='/transfers/'+records.owner.transfer+(operation==='void'?'/void':'');
    const method=operation==='edit'?'PUT':'POST',before=await transferSnapshot();
    await invoke(route,name,status,payload,method);
    const after=await transferSnapshot();
    if(status>=400)assert.deepEqual(after,before,'Denied request must leave financial state, receipt and audit unchanged');
    else{
     const stored=(await c.query('select monto,estado,id_turno from temo.transferencias where id_transferencia=$1',[records.owner.transfer])).rows[0];
     assert.equal(stored.id_turno,records.owner.shift);
     if(operation==='edit')assert.equal(Number(stored.monto),110);else assert.equal(stored.estado,'INACTIVO');
     const currency=before.transferencias[0].id_moneda;
     const cash=snapshot=>Number(snapshot.cash.find(a=>a.tipo==='ACTUAL'&&a.id_moneda===currency).monto_total);
     assert.equal(cash(after)-cash(before),operation==='edit'?-10:100,'Physical cash must reflect exactly the authorized change');
     assert.equal(after.bitacora,before.bitacora+1);
     assert.equal(after.solicitudes_financieras,before.solicitudes_financieras+1);
     await invoke(route,name,status,payload,method);
     assert.deepEqual(await transferSnapshot(),after,'Replay cannot duplicate financial effects or successful audit');
    }
   }finally{records.owner.transfer=originalTransfer;await c.query('rollback to savepoint transfer_matrix');await c.query('release savepoint transfer_matrix');}
  });
  for(const name of ['admin','owner','transfer'])await t.test('transfer cannot be moved to another shift by '+name,async()=>{
   const version=(await c.query('select version_edicion::text version from temo.transferencias where id_transferencia=$1',[records.owner.transfer])).rows[0].version;
   const before=await transferSnapshot();
   await invoke('/transfers/'+records.owner.transfer,name,403,{requestId:randomUUID(),expectedVersion:version,shiftId:records.other.shift,type:'EFECTIVO',direction:'EGRESO',currency:'NIO',amount:100,cashLines:counts(100).NIO},'PUT');
   assert.deepEqual(await transferSnapshot(),before);
  });
  const accounts={};
  for(const currency of ['NIO','USD'])accounts[currency]=(await c.query("select cb.id_cuenta from temo.cuentas_bancarias cb join temo.monedas m using(id_moneda) join temo.entidades_bancarias e using(id_entidad) where e.codigo='BAC' and m.codigo=$1 and cb.estado='ACTIVO' limit 1",[currency])).rows[0].id_cuenta;
  const creationSnapshot=async()=>({cash:await transferSnapshot(),totals:(await c.query(`select
   (select count(*)::int from temo.transferencias) transfers,
   (select count(*)::int from temo.movimientos_efectivo) cash_movements,
   (select count(*)::int from temo.movimientos_cuentas) digital_movements`)).rows[0]});
  for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))for(const currency of ['NIO','USD'])for(const type of ['EFECTIVO','DIGITAL'])for(const direction of ['INGRESO','EGRESO'])await t.test(`create transfer: ${name} ${state} ${currency} ${type} ${direction}`,async()=>{
   await c.query('savepoint creation_matrix');try{
    await transfers.create({shiftId:records.owner.shift,type:'EFECTIVO',direction:'INGRESO',currency:'USD',amount:500,cashLines:counts(500).NIO,description:prefix},actors.admin);
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);
    const manager=['admin','transfer'].includes(name);
    const status=manager?(['ABIERTO','PENDIENTE_APROBACION'].includes(state)?201:400):name!=='owner'?403:state==='PENDIENTE_APROBACION'?409:state!=='ABIERTO'?400:type==='DIGITAL'||direction==='INGRESO'?403:201;
    const payload={requestId:randomUUID(),shiftId:records.owner.shift,type,direction,currency,amount:10,description:prefix,cashLines:type==='EFECTIVO'?counts(10).NIO:[],...(type==='DIGITAL'?{accountId:accounts[currency]}:{})};
    const before=await creationSnapshot();
    const result=await invoke('/transfers',name,status,payload);
    const after=await creationSnapshot();
    if(status>=400)assert.deepEqual(after,before);
    else{
     assert.equal(after.totals.transfers,before.totals.transfers+1);
     const stored=(await c.query('select id_turno,id_cuenta,id_moneda from temo.transferencias where id_transferencia=$1',[result.database_id])).rows[0];
     assert.equal(stored.id_turno,records.owner.shift);
     assert.equal(stored.id_cuenta,type==='DIGITAL'?accounts[currency]:null);
     const cash=snapshot=>Number(snapshot.cash.cash.find(a=>a.tipo==='ACTUAL'&&a.id_moneda===stored.id_moneda).monto_total);
     assert.equal(cash(after)-cash(before),type==='DIGITAL'?0:direction==='INGRESO'?10:-10);
     assert.equal(after.totals.cash_movements-before.totals.cash_movements,type==='EFECTIVO'?1:0);
     assert.equal(after.totals.digital_movements-before.totals.digital_movements,type==='DIGITAL'?1:0);
     const effect=(await c.query(`select m.codigo currency,mv.direccion,mv.monto from temo.${type==='DIGITAL'?'movimientos_cuentas':'movimientos_efectivo'} mv join temo.monedas m using(id_moneda) where id_transferencia=$1`,[result.database_id])).rows;
     assert.equal(effect.length,1);assert.equal(effect[0].currency,currency);assert.equal(effect[0].direccion,direction==='INGRESO'?'ENTRA':'SALE');assert.equal(Number(effect[0].monto),10);
     if(type==='DIGITAL'){assert.deepEqual(after.cash.cash,before.cash.cash);assert.deepEqual(after.cash.denominations,before.cash.denominations);}
     await invoke('/transfers',name,201,payload);
     assert.deepEqual(await creationSnapshot(),after,'creation replay must not duplicate effects');
    }
   }finally{await c.query('rollback to savepoint creation_matrix');await c.query('release savepoint creation_matrix');}
  });
  for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))await t.test(`transfer context: ${name} ${state}`,async()=>{
   await c.query('savepoint context_matrix');try{
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);
    const result=await invoke('/transfers/context',name),manager=['admin','transfer'].includes(name);
    const expected=manager?(['ABIERTO','PENDIENTE_APROBACION'].includes(state)?Object.values(records).map(r=>r.shift):[records.peer.shift,records.other.shift]):name==='owner'?(state==='ABIERTO'?[records.owner.shift]:[]):[records[name].shift];
    assert.deepEqual(result.shifts.filter(row=>Object.values(records).some(r=>r.shift===row.id)).map(row=>row.id).sort(),expected.sort());
    if(!manager)assert.deepEqual(result.accounts,[]);
    else{
     for(const currency of ['NIO','USD'])assert.ok(result.accounts.some(row=>row.id===accounts[currency]&&row.currency===currency));
     for(const account of result.accounts)assert.deepEqual(Object.keys(account).sort(),['id','alias','currency','entity','branch_id'].sort(),'context exposes only operational account fields');
    }
   }finally{await c.query('rollback to savepoint context_matrix');await c.query('release savepoint context_matrix');}
  });
  for(const operation of ['create','edit'])for(const name of ['admin','transfer'])for(const currency of ['NIO','USD'])for(const mismatch of ['branch','currency','inactive','missing'])await t.test(`digital ${operation} rejects ${mismatch}: ${name} ${currency}`,async()=>{
   await c.query('savepoint account_matrix');try{
    if(mismatch==='branch'){
     await c.query('delete from temo.cuentas_sucursales where id_cuenta=$1',[accounts[currency]]);
     await c.query('insert into temo.cuentas_sucursales(id_cuenta,id_sucursal) values($1,$2)',[accounts[currency],branches[1].id]);
    }
    if(mismatch==='inactive')await c.query("update temo.cuentas_bancarias set estado='INACTIVO' where id_cuenta=$1",[accounts[currency]]);
    if(mismatch==='inactive')assert.ok(!(await invoke('/transfers/context',name)).accounts.some(row=>row.id===accounts[currency]));
    const before=await creationSnapshot();
    const version=(await c.query('select version_edicion::text version from temo.transferencias where id_transferencia=$1',[records.owner.transfer])).rows[0].version;
    await invoke('/transfers'+(operation==='edit'?'/'+records.owner.transfer:''),name,400,{requestId:randomUUID(),...(operation==='edit'?{expectedVersion:version}:{}),shiftId:records.owner.shift,type:'DIGITAL',direction:'INGRESO',currency,accountId:mismatch==='missing'?randomUUID():accounts[mismatch==='currency'?(currency==='NIO'?'USD':'NIO'):currency],amount:10,cashLines:[]},operation==='edit'?'PUT':'POST');
    assert.deepEqual(await creationSnapshot(),before);
   }finally{await c.query('rollback to savepoint account_matrix');await c.query('release savepoint account_matrix');}
  });
  for(const name of ['admin','transfer'])for(const currency of ['NIO','USD'])await t.test(`global account remains available: ${name} ${currency}`,async()=>{
   await c.query('savepoint global_account');try{
    await c.query('delete from temo.cuentas_sucursales where id_cuenta=$1',[accounts[currency]]);
    assert.ok((await invoke('/transfers/context',name)).accounts.some(row=>row.id===accounts[currency]&&row.branch_id===null));
    const before=await creationSnapshot();
    const result=await invoke('/transfers',name,201,{requestId:randomUUID(),shiftId:records.owner.shift,type:'DIGITAL',direction:'INGRESO',currency,accountId:accounts[currency],amount:10,cashLines:[]});
    assert.equal((await c.query('select id_cuenta from temo.transferencias where id_transferencia=$1',[result.database_id])).rows[0].id_cuenta,accounts[currency]);
    const after=await creationSnapshot();assert.deepEqual(after.cash.cash,before.cash.cash);assert.deepEqual(after.cash.denominations,before.cash.denominations);
    assert.equal(after.totals.digital_movements,before.totals.digital_movements+1);
   }finally{await c.query('rollback to savepoint global_account');await c.query('release savepoint global_account');}
  });
  const transactionSnapshot=async()=>{
   const result={};
   const queries={
    transactions:'select t.* from temo.transacciones t where t.id_turno=$1',
    groups:'select g.* from temo.grupos_transacciones g where exists(select 1 from temo.transacciones t where t.id_grupo_transacciones=g.id_grupo_transacciones and t.id_turno=$1)',
    cash:'select a.* from temo.arqueos a where a.id_turno=$1',
    denominations:'select d.* from temo.arqueos_denominaciones d join temo.arqueos a using(id_arqueo) where a.id_turno=$1',
    cashMovements:'select m.* from temo.movimientos_efectivo m where m.id_turno=$1',
    bankMovements:'select m.* from temo.movimientos_cuentas m join temo.transacciones t using(id_transaccion) where t.id_turno=$1',
    corrections:'select h.* from temo.correcciones_transacciones_cerradas h join temo.transacciones t using(id_transaccion) where t.id_turno=$1',
   };
   for(const [key,sql] of Object.entries(queries))result[key]=(await c.query(`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) data from (${sql}) r`,[records.owner.shift])).rows[0].data;
   result.foreign=(await c.query("select jsonb_agg(to_jsonb(t) order by id_transaccion) data from temo.transacciones t where id_turno=any($1::uuid[])",[[records.peer.shift,records.other.shift]])).rows[0].data;
   for(const table of ['bitacora','solicitudes_financieras'])result[table]=(await c.query(`select count(*)::int n from temo.${table}`)).rows[0].n;
   return result;
  };
  const rates={buy:36.4,sell:37};
  const nioCurrency=(await c.query("select id_moneda from temo.monedas where codigo='NIO'")).rows[0].id_moneda;
  const transactionData=(currency,amount)=>({entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount,description:prefix+' changed',rates,settlement:{...settlement(amount*(currency==='USD'?37:1)),primaryRateKind:currency==='USD'?'VENTA':'COMPRA'}});
  const multi={};
  for(const currency of ['NIO','USD']){
   const result=await transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:records.owner.shift,userId:actors.owner.id,rates,transactions:[10,20].map(amount=>({entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount,description:prefix})),settlement:{...settlement(30*(currency==='USD'?37:1)),primaryRateKind:currency==='USD'?'VENTA':'COMPRA'}}),{actor:actors.owner});
   multi[currency]=result.transactions.map(row=>row.id);
  }
  for(const currency of ['NIO','USD'])for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))for(const operation of ['edit','void','group','group-void','group-mixed'])await t.test(`transaction ${operation}: ${currency} ${name} ${state}`,async()=>{
   await c.query('savepoint transaction_matrix');try{
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);
    const grouped=operation.startsWith('group');
    const id=grouped?multi[currency][0]:records.owner[currency==='NIO'?'normal':'dollar'];
    const version=(await c.query('select g.version_edicion::text version from temo.transacciones t join temo.grupos_transacciones g using(id_grupo_transacciones) where t.id_transaccion=$1',[id])).rows[0].version;
    const status=name==='admin'?(operation==='void'?201:200):name!=='owner'||state==='CERRADO'?403:state==='PENDIENTE_APROBACION'?409:operation==='void'?201:200;
    const request={requestId:randomUUID(),expectedVersion:version};
    const updates=operation==='group-void'?[]:(operation==='group-mixed'?multi[currency].slice(0,1):multi[currency]).map((id,index)=>({id,data:transactionData(currency,20+index*10)}));
    const voidIds=operation==='group-void'?multi[currency]:operation==='group-mixed'?multi[currency].slice(1):[];
    const payload=operation==='void'?request:operation==='edit'?{...transactionData(currency,20),...request}:{...request,updates,voidIds,preferential:false};
    const route='/transactions/'+id+(operation==='void'?'/void':grouped?'/group':'');
    const before=await transactionSnapshot();
    const response=await invoke(route,name,status,payload,operation==='void'?'POST':'PUT');
    const after=await transactionSnapshot();
    if(status>=400)assert.deepEqual(after,before,'Rejected transaction changes cannot affect money, corrections, receipts or audit');
    else{
     assert.equal(after.solicitudes_financieras,before.solicitudes_financieras+1);
     assert.ok(after.bitacora>before.bitacora);
     assert.deepEqual(after.foreign,before.foreign,'Other cashiers transactions remain untouched');
     if(state==='CERRADO'){
      assert.equal(response.historical,true);
      for(const key of ['transactions','cash','denominations','cashMovements','bankMovements'])assert.deepEqual(after[key],before[key],'Historical correction must preserve '+key);
      assert.equal(after.corrections.length,before.corrections.length+(grouped?2:1));
      const corrections=after.corrections.filter(h=>!before.corrections.some(old=>old.id_transaccion===h.id_transaccion));
      assert.equal(corrections.filter(h=>h.anulada).length,operation==='void'?1:voidIds.length);
      assert.deepEqual(corrections.filter(h=>!h.anulada).map(h=>Number(h.datos.amount)).sort((a,b)=>a-b),operation==='void'?[]:grouped?updates.map(row=>row.data.amount):[20]);
     }else{
      const nio=rows=>Number(rows.find(a=>a.tipo==='ACTUAL'&&a.id_moneda===nioCurrency).monto_total);
      assert.equal(nio(after.cash)-nio(before.cash),({edit:10,void:-10,group:20,'group-void':-30,'group-mixed':-10}[operation])*(currency==='USD'?37:1));
     }
     await invoke(route,name,status,payload,operation==='void'?'POST':'PUT');
     assert.deepEqual(await transactionSnapshot(),after,'Confirmed request replay must not duplicate effects');
    }
   }finally{await c.query('rollback to savepoint transaction_matrix');await c.query('release savepoint transaction_matrix');}
  });
  for(const name of ['owner','admin'])for(const invalid of ['missing','duplicate','foreign-group','foreign-owner'])await t.test(`group membership rejects ${invalid}: ${name}`,async()=>{
   const ids=[...multi.NIO];
   if(invalid==='missing')ids.pop();
   if(invalid==='duplicate')ids[1]=ids[0];
   if(invalid==='foreign-group')ids[1]=records.owner.normal;
   if(invalid==='foreign-owner')ids[1]=records.peer.normal;
   const version=(await transactions.groupDetail(multi.NIO[0],actors.owner)).editVersion;
   const before=await transactionSnapshot();
   await invoke('/transactions/'+multi.NIO[0]+'/group',name,409,{requestId:randomUUID(),expectedVersion:version,updates:ids.map(id=>({id,data:transactionData('NIO',20)})),voidIds:[],preferential:false},'PUT');
   assert.deepEqual(await transactionSnapshot(),before);
  });
  for(const currency of ['NIO','USD'])for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))await t.test(`create transaction: ${currency} ${name} ${state}`,async()=>{
   await c.query('savepoint transaction_creation');try{
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);
    const status=name==='transfer'?403:name==='owner'&&['ABIERTO','EN_REVISION'].includes(state)?201:409;
    const payload={requestId:randomUUID(),shiftId:records.owner.shift,userId:actors[name==='owner'?'peer':'owner'].id,rates,transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount:10,description:prefix}],settlement:{...settlement(currency==='USD'?370:10),primaryRateKind:currency==='USD'?'VENTA':'COMPRA'}};
    const before=await transactionSnapshot();
    const result=await invoke('/transactions/batch',name,status,payload);
    const after=await transactionSnapshot();
    if(status>=400)assert.deepEqual(after,before);
    else{
     assert.equal(result.transactions.length,1);
     const stored=after.transactions.find(t=>t.id_transaccion===result.transactions[0].id);
     assert.ok(stored);assert.equal(stored.id_cajero,actors.owner.id);assert.equal(stored.id_turno,records.owner.shift);assert.equal(stored.id_sucursal,branches[0].id);
     assert.equal(after.transactions.length,before.transactions.length+1);
     const cash=rows=>Number(rows.find(a=>a.tipo==='ACTUAL'&&a.id_moneda===nioCurrency).monto_total);
     assert.equal(cash(after.cash)-cash(before.cash),currency==='USD'?370:10);
     assert.deepEqual(after.foreign,before.foreign);
     assert.equal(after.solicitudes_financieras,before.solicitudes_financieras+1);
     await invoke('/transactions/batch',name,201,payload);
     assert.deepEqual(await transactionSnapshot(),after);
    }
   }finally{await c.query('rollback to savepoint transaction_creation');await c.query('release savepoint transaction_creation');}
  });
  // SEG-02C: payment authorization follows the applying shift, not the source cashier.
  const paymentPending={NIO:records.owner.pendingId};
  const usdPending=await transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:records.owner.shift,userId:actors.owner.id,rates,transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:'USD',amount:10,pendingName:prefix+' USD'}],settlement:{...settlement(0),primaryRateKind:'VENTA'}}),{actor:actors.owner});
  paymentPending.USD=(await c.query('select id_pendiente from temo.pagos_pendientes where id_transaccion=$1',[usdPending.transactions[0].id])).rows[0].id_pendiente;
  const fixtureShifts=Object.values(records).map(r=>r.shift);
  const currencyIds=Object.fromEntries((await c.query("select codigo,id_moneda from temo.monedas where codigo in ('NIO','USD')")).rows.map(r=>[r.codigo,r.id_moneda]));
  const paymentSnapshot=async()=>{
   const result={};
   const queries={
    pending:'select p.* from temo.pagos_pendientes p join temo.transacciones t using(id_transaccion) where t.id_turno=any($1::uuid[])',
    payments:'select p.* from temo.abonos_pendientes p where p.id_turno_aplicacion=any($1::uuid[])',
    cash:'select a.* from temo.arqueos a where a.id_turno=any($1::uuid[])',
    denominations:'select d.* from temo.arqueos_denominaciones d join temo.arqueos a using(id_arqueo) where a.id_turno=any($1::uuid[])',
    movements:'select m.* from temo.movimientos_efectivo m where m.id_turno=any($1::uuid[])',
    transactions:'select t.* from temo.transacciones t where t.id_turno=any($1::uuid[])',
    bank:'select m.* from temo.movimientos_cuentas m join temo.transacciones t using(id_transaccion) where t.id_turno=any($1::uuid[])',
   };
   for(const [key,sql] of Object.entries(queries))result[key]=(await c.query(`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) data from (${sql}) r`,[fixtureShifts])).rows[0].data;
   for(const table of ['bitacora','solicitudes_financieras','historial_pendientes'])result[table]=(await c.query(`select count(*)::int n from temo.${table}`)).rows[0].n;
   return result;
  };
  const nativeSettlement=(currency,amount)=>({...settlement(0),primaryRateKind:currency==='USD'?'VENTA':'COMPRA',primaryCounts:{NIO:[],USD:[],[currency]:amount?[{denomination:5,piles25:0,loose:amount/5}]:[]}});
  for(const currency of ['NIO','USD'])for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))for(const mode of ['single','EFECTIVO','DIGITAL','MIXTO'])await t.test(`pending ${currency} ${mode}: applying shift ${state}, actor ${name}`,async()=>{
   await c.query('savepoint pending_scope');try{
    const applying=records[name==='admin'?'owner':name]?.shift??records.owner.shift;
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[applying,state]);
    const allowed=(name==='admin'&&['ABIERTO','PENDIENTE_APROBACION'].includes(state))||(['owner','peer'].includes(name)&&state==='ABIERTO');
    const status=name==='transfer'?403:allowed?201:409;
    const id=paymentPending[currency],path=mode==='single'?`/transactions/pending/${id}/pay`:'/transactions/pending/pay-batch';
    const payload={requestId:randomUUID(),rates,...(mode==='single'?{settlement:nativeSettlement(currency,10)}:{pendingIds:[id],method:mode,...(mode!=='DIGITAL'?{settlement:nativeSettlement(currency,mode==='MIXTO'?5:10)}:{}),...(mode!=='EFECTIVO'?{digital:{entityCode:'BAC',movementCode:'RE',...(mode==='MIXTO'?{amount:5}:{})}}:{})})};
    const before=await paymentSnapshot();await invoke(path,name,status,payload);const after=await paymentSnapshot();
    if(!allowed)assert.deepEqual(after,before);
    else{
     const pending=after.pending.find(p=>p.id_pendiente===id);assert.equal(pending.estado,'PAGADO');assert.equal(Number(pending.saldo_pendiente),0);
     const added=after.payments.filter(p=>!before.payments.some(b=>b.id_abono===p.id_abono));
     assert.equal(added.length,mode==='MIXTO'?2:1);assert.equal(added.reduce((n,p)=>n+Number(p.monto),0),10);
     for(const p of added){assert.equal(p.id_turno_aplicacion,applying);assert.equal(p.id_usuario_creacion,actors[name].id);assert.equal(Number(p.tasa_compra_usada),36.4);assert.equal(Number(p.tasa_venta_usada),37);}
     for(const code of ['NIO','USD']){
      const physical=rows=>rows.filter(a=>a.tipo==='ACTUAL'&&a.id_turno===applying&&a.id_moneda===currencyIds[code]).reduce((sum,a)=>sum+Number(a.monto_total),0);
      assert.equal(physical(after.cash)-physical(before.cash),code!==currency||mode==='DIGITAL'?0:mode==='MIXTO'?5:10);
     }
     const newBank=after.bank.filter(m=>!before.bank.some(b=>b.id_movimiento_cuenta===m.id_movimiento_cuenta));
     assert.equal(newBank.length,['DIGITAL','MIXTO'].includes(mode)?1:0);
     for(const m of newBank){assert.equal(m.id_moneda,currencyIds[currency]);assert.equal(m.direccion,'ENTRA');assert.equal(Number(m.monto),mode==='MIXTO'?5:10);assert.equal(after.transactions.find(t=>t.id_transaccion===m.id_transaccion).id_turno,applying);}
     assert.deepEqual(after.cash.filter(a=>a.id_turno!==applying),before.cash.filter(a=>a.id_turno!==applying));
     assert.equal(after.solicitudes_financieras,before.solicitudes_financieras+1);assert.ok(after.bitacora>before.bitacora);
     await invoke(path,name,201,payload);assert.deepEqual(await paymentSnapshot(),after);
    }
   }finally{await c.query('rollback to savepoint pending_scope');await c.query('release savepoint pending_scope');}
  });
  for(const currency of ['NIO','USD'])for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))for(const mode of ['reopen','reopen-batch'])await t.test(`pending reversal ${currency} ${mode}: ${state}, actor ${name}`,async()=>{
   await c.query('savepoint pending_reverse');try{
    const id=paymentPending[currency],original=await paymentSnapshot();
    const paid=await invoke(`/transactions/pending/${id}/pay`,'owner',201,{requestId:randomUUID(),rates,settlement:nativeSettlement(currency,10)});
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);
    const allowed=name==='admin'&&['ABIERTO','PENDIENTE_APROBACION'].includes(state)||name==='owner'&&state==='ABIERTO';
    const status=allowed?201:name==='transfer'?403:mode==='reopen'?409:name==='owner'&&state==='PENDIENTE_APROBACION'?409:403;
    const before=await paymentSnapshot();await invoke(`/transactions/pending/${id}/${mode}`,name,status,mode==='reopen'?{}:{paymentIds:[paid.paymentId]});
    const after=await paymentSnapshot();
    if(!allowed)assert.deepEqual(after,before);
    else{
     assert.equal(after.pending.find(p=>p.id_pendiente===id).estado,'PENDIENTE');
     assert.equal(Number(after.pending.find(p=>p.id_pendiente===id).saldo_pendiente),10);
     assert.deepEqual(after.payments,original.payments);
     const balances=rows=>rows.filter(a=>a.tipo==='ACTUAL').map(a=>[a.id_turno,a.id_moneda,Number(a.monto_total)]).sort();
     assert.deepEqual(balances(after.cash),balances(original.cash));
     assert.deepEqual(after.bank,original.bank);assert.deepEqual(after.movements,original.movements);
     assert.ok(after.bitacora>before.bitacora);
    }
   }finally{await c.query('rollback to savepoint pending_reverse');await c.query('release savepoint pending_reverse');}
  });
  for(const name of ['owner','admin'])for(const invalid of ['duplicate','missing','currency','branch','day','direction','paid','cancelled'])await t.test(`pending incompatible batch ${invalid}, actor ${name}`,async()=>{
   await c.query('savepoint pending_invalid');try{
    const id=paymentPending.NIO;let second=records.peer.pendingId,status=409;
    if(invalid==='duplicate'){second=id;status=400;}
    if(invalid==='missing'){second=randomUUID();status=404;}
    if(invalid==='currency')second=paymentPending.USD;
    if(invalid==='branch')second=records.other.pendingId;
    if(invalid==='day')await c.query("update temo.pagos_pendientes set fecha_creacion=fecha_creacion-interval '1 day' where id_pendiente=$1",[second]);
    if(invalid==='direction')await c.query("update temo.pagos_pendientes set tipo='POR_PAGAR' where id_pendiente=$1",[second]);
    if(invalid==='paid')await invoke(`/transactions/pending/${second}/pay`,'peer',201,{requestId:randomUUID(),rates,settlement:settlement(10)});
    if(invalid==='cancelled')await c.query("update temo.pagos_pendientes set estado='CANCELADO' where id_pendiente=$1",[second]);
    const before=await paymentSnapshot();
    await invoke('/transactions/pending/pay-batch',name,status,{requestId:randomUUID(),rates,pendingIds:[id,second],method:'EFECTIVO',settlement:settlement(20)});
    assert.deepEqual(await paymentSnapshot(),before);
   }finally{await c.query('rollback to savepoint pending_invalid');await c.query('release savepoint pending_invalid');}
  });
  for(const name of ['owner','admin'])for(const invalid of ['missing','duplicate','foreign'])await t.test(`pending reversal rejects ${invalid} payment membership for ${name}`,async()=>{
   await c.query('savepoint pending_members');try{
    const id=paymentPending.NIO;
    const paid=await invoke('/transactions/pending/pay-batch','owner',201,{requestId:randomUUID(),rates,pendingIds:[id,records.peer.pendingId],method:'EFECTIVO',settlement:settlement(20)});
    const foreign=await invoke(`/transactions/pending/${records.other.pendingId}/pay`,'other',201,{requestId:randomUUID(),rates,settlement:settlement(10)});
    const ids=invalid==='missing'?paid.paymentIds.slice(0,1):invalid==='duplicate'?[paid.paymentIds[0],paid.paymentIds[0]]:[paid.paymentIds[0],foreign.paymentId];
    const before=await paymentSnapshot();
    await invoke(`/transactions/pending/${id}/reopen-batch`,name,409,{paymentIds:ids});
    await invoke(`/transactions/pending/${id}/reopen`,name,409,{});
    assert.deepEqual(await paymentSnapshot(),before);
    await invoke(`/transactions/pending/${id}/reopen-batch`,name,201,{paymentIds:paid.paymentIds});
    const after=await paymentSnapshot();
    for(const target of [id,records.peer.pendingId]){const p=after.pending.find(p=>p.id_pendiente===target);assert.equal(p.estado,'PENDIENTE');assert.equal(Number(p.saldo_pendiente),10);}
    assert.ok(after.payments.some(p=>p.id_abono===foreign.paymentId));
   }finally{await c.query('rollback to savepoint pending_members');await c.query('release savepoint pending_members');}
  });
  for(const conversion of [
   {debt:'USD',amount:10,withdrawal:'NIO',withdrawalAmount:370,kind:'VENTA'},
   {debt:'NIO',amount:364,withdrawal:'USD',withdrawalAmount:10,kind:'COMPRA'},
   {debt:'NIO',amount:365.5,withdrawal:'USD',withdrawalAmount:10,kind:'COMPRA',specialExchangeRate:36.55},
  ])for(const name of ['owner','peer','other'])await t.test(`pending cross currency ${conversion.withdrawal}->${conversion.debt} rate ${conversion.specialExchangeRate??conversion.kind}, actor ${name}`,async()=>{
   await c.query('savepoint pending_conversion');try{
    const source=await transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:records.owner.shift,userId:actors.owner.id,rates,transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:conversion.debt,amount:conversion.amount,pendingName:prefix+' conversion'}],settlement:{...settlement(0),primaryRateKind:conversion.debt==='USD'?'VENTA':'COMPRA'}}),{actor:actors.owner});
    const id=(await c.query('select id_pendiente from temo.pagos_pendientes where id_transaccion=$1',[source.transactions[0].id])).rows[0].id_pendiente;
    const payload={requestId:randomUUID(),shiftId:records[name].shift,rates,...(conversion.specialExchangeRate?{specialExchangeRate:conversion.specialExchangeRate}:{}),pendingSettlementIds:[id],transactions:[{entityCode:'BAC',movementCode:'RE',currencyCode:conversion.withdrawal,amount:conversion.withdrawalAmount,settlement:{...settlement(0),primaryRateKind:conversion.kind,changeRateKind:conversion.kind}}],settlement:settlement(0)};
    const before=await paymentSnapshot();await invoke('/transactions/batch',name,name==='other'?409:201,payload);const after=await paymentSnapshot();
    if(name==='other')assert.deepEqual(after,before);
    else{
     const p=after.pending.find(p=>p.id_pendiente===id);assert.equal(p.estado,'PAGADO');assert.equal(Number(p.saldo_pendiente),0);
     const added=after.payments.filter(p=>!before.payments.some(b=>b.id_abono===p.id_abono));assert.equal(added.length,1);
     assert.equal(Number(added[0].monto),conversion.amount);assert.equal(added[0].id_turno_aplicacion,records[name].shift);
     assert.equal(Number(added[0].tasa_compra_usada),conversion.specialExchangeRate??36.4);assert.equal(Number(added[0].tasa_venta_usada),37);
     // Conversion spends bank proceeds, not a fictitious physical cash delivery.
     assert.deepEqual(after.cash.filter(a=>a.tipo==='ACTUAL'),before.cash.filter(a=>a.tipo==='ACTUAL'));
     await invoke('/transactions/batch',name,201,payload);assert.deepEqual(await paymentSnapshot(),after);
     await invoke(`/transactions/pending/${id}/reopen`,name,409,{});
     await invoke(`/transactions/pending/${id}/reopen-batch`,name,409,{paymentIds:[added[0].id_abono]});
     assert.deepEqual(await paymentSnapshot(),after);
    }
   }finally{await c.query('rollback to savepoint pending_conversion');await c.query('release savepoint pending_conversion');}
  });
  // SEG-02D: the designated receiver has no open shift; peer/other keep theirs.
  actors.receiver=(await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,estado,debe_cambiar_contrasena)
   select id_rol,$1,'QA',$2,'not-a-login-credential','ACTIVO',false from temo.roles where codigo='CAJERO'
   returning id_usuario as id,version_sesion as "sessionVersion",usuario as username,'CAJERO' as "roleCode"`,[prefix,prefix+'receiver'])).rows[0];
  await c.query('insert into temo.usuarios_sucursales(id_usuario,id_sucursal) values($1,$2)',[actors.receiver.id,branches[0].id]);
  const handovers=new HandoversService(db,shifts),sourceShift=records.owner.shift;
  const shiftSnapshot=async()=>{
   const queries={
    shifts:'select s.* from temo.turnos s where s.id_sucursal=any($1::uuid[])',
    cash:'select a.* from temo.arqueos a join temo.turnos s using(id_turno) where s.id_sucursal=any($1::uuid[])',
    lines:'select d.* from temo.arqueos_denominaciones d join temo.arqueos a using(id_arqueo) join temo.turnos s using(id_turno) where s.id_sucursal=any($1::uuid[])',
    balances:'select b.* from temo.saldos_turno_cuentas b join temo.turnos s using(id_turno) where s.id_sucursal=any($1::uuid[])',
    handovers:'select h.* from temo.traspasos_turno h join temo.turnos s on s.id_turno=h.id_turno_origen where s.id_sucursal=any($1::uuid[])',
    requests:'select r.* from temo.solicitudes_cierre_turno r join temo.turnos s using(id_turno) where s.id_sucursal=any($1::uuid[])',
    notifications:'select n.* from temo.notificaciones_usuarios n join temo.turnos s using(id_turno) where s.id_sucursal=any($1::uuid[])',
   },snapshot={};
   for(const [key,sql] of Object.entries(queries))snapshot[key]=(await c.query(`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) data from (${sql}) r`,[branches.map(b=>b.id)])).rows[0].data;
   snapshot.audit=(await c.query('select count(*)::int n from temo.bitacora where id_usuario=any($1::uuid[])',[Object.values(actors).map(a=>a.id)])).rows[0].n;
   return snapshot;
  };
  const proposal=async(mode)=>({requestId:randomUUID(),receiverId:actors.receiver.id,expectedVersion:(await handovers.preview(sourceShift,actors.owner)).version,mode});
  for(const mode of ['CON_CIERRE','EN_REVISION'])for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))await t.test(`handover proposal ${mode} ${state} by ${name}`,async()=>{
   await c.query('savepoint shift_proposal');try{
    const payload=await proposal(mode);
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[sourceShift,state]);
    const before=await shiftSnapshot(),allowed=name==='owner'&&state==='ABIERTO';
    const status=['admin','transfer'].includes(name)?403:allowed?201:409;
    await invoke(`/shifts/${sourceShift}/handovers`,name,status,payload);const after=await shiftSnapshot();
    if(!allowed)assert.deepEqual(after,before);
    else{
     const added=after.handovers.filter(h=>!before.handovers.some(b=>b.id_traspaso===h.id_traspaso));
     assert.equal(added.length,1);assert.equal(added[0].modo,mode);assert.equal(added[0].id_receptor,actors.receiver.id);assert.equal(added[0].id_emisor,actors.owner.id);
     for(const key of ['shifts','cash','lines','balances'])assert.deepEqual(after[key],before[key]);
     assert.ok(after.audit>before.audit);
     await invoke(`/shifts/${sourceShift}/handovers`,name,201,payload);assert.deepEqual(await shiftSnapshot(),after);
    }
   }finally{await c.query('rollback to savepoint shift_proposal');await c.query('release savepoint shift_proposal');}
  });
  for(const mode of ['CON_CIERRE','EN_REVISION'])for(const action of ['accept','reject','cancel'])for(const name of Object.keys(actors))await t.test(`handover ${mode} ${action} by ${name}`,async()=>{
   await c.query('savepoint shift_resolve');try{
    const h=await invoke(`/shifts/${sourceShift}/handovers`,'owner',201,await proposal(mode));
    const before=await shiftSnapshot(),allowed=name===(action==='cancel'?'owner':'receiver');
    const status=['admin','transfer'].includes(name)?403:!['owner','receiver'].includes(name)?404:allowed?201:403;
    const result=await invoke(`/shifts/handovers/${h.id_traspaso}/${action}`,name,status,{});const after=await shiftSnapshot();
    if(!allowed)assert.deepEqual(after,before);
    else if(action==='accept'){
     assert.equal(result.estado,'ACEPTADO');assert.equal(after.shifts.length,before.shifts.length+1);
     const destination=after.shifts.find(s=>s.id_turno===result.id_turno_destino),source=after.shifts.find(s=>s.id_turno===sourceShift);
     assert.equal(destination.id_cajero,actors.receiver.id);assert.equal(destination.id_sucursal,source.id_sucursal);assert.equal(destination.id_caja,source.id_caja);
     assert.equal(destination.estado,'ABIERTO');assert.equal(source.estado,mode==='CON_CIERRE'?'CERRADO':'EN_REVISION');
     for(const code of ['NIO','USD']){
      const current=before.cash.find(a=>a.id_turno===sourceShift&&a.tipo==='ACTUAL'&&a.id_moneda===currencyIds[code]);
      const opening=after.cash.find(a=>a.id_turno===destination.id_turno&&a.tipo==='APERTURA'&&a.id_moneda===currencyIds[code]);
      assert.equal(Number(opening.monto_total),Number(current.monto_total));
      const lines=(snapshot,id)=>snapshot.lines.filter(d=>d.id_arqueo===id).map(d=>[d.id_denominacion,d.montones_25,d.sueltos]).sort();
      assert.deepEqual(lines(after,opening.id_arqueo),lines(before,current.id_arqueo));
     }
     const unaffected=rows=>rows.filter(s=>s.id_turno===records.peer.shift||s.id_turno===records.other.shift);
     assert.deepEqual(unaffected(after.shifts),unaffected(before.shifts));assert.ok(after.audit>before.audit);
     await invoke(`/shifts/handovers/${h.id_traspaso}/accept`,'receiver',201,{});assert.deepEqual(await shiftSnapshot(),after);
    }else{
     assert.equal(result.estado,action==='cancel'?'CANCELADO':'RECHAZADO');
     for(const key of ['shifts','cash','lines','balances'])assert.deepEqual(after[key],before[key]);
     assert.ok(after.audit>before.audit);
    }
   }finally{await c.query('rollback to savepoint shift_resolve');await c.query('release savepoint shift_resolve');}
  });
  for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))await t.test(`close request ${state} by ${name}`,async()=>{
   await c.query('savepoint close_scope');try{
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[sourceShift,state]);
    const before=await shiftSnapshot(),allowed=name==='owner'&&['ABIERTO','EN_REVISION'].includes(state);
    const status=['admin','transfer'].includes(name)?403:name!=='owner'||state==='CERRADO'?404:state==='PENDIENTE_APROBACION'?409:201;
    await invoke(`/shifts/${sourceShift}/close-request`,name,status,{observations:'QA scope close'});const after=await shiftSnapshot();
    if(!allowed)assert.deepEqual(after,before);
    else{
     assert.equal(after.shifts.find(s=>s.id_turno===sourceShift).estado,state==='EN_REVISION'?'EN_REVISION':'PENDIENTE_APROBACION');
     const request=after.requests.find(r=>r.id_turno===sourceShift);assert.equal(request.estado,'PENDIENTE');assert.equal(request.bloquea_cambios,true);
     for(const key of ['cash','lines','balances'])assert.deepEqual(after[key],before[key]);assert.ok(after.audit>before.audit);
     await invoke(`/shifts/${sourceShift}/cash-count`,'owner',409,{counts:counts(10),changeNio:0},'PUT');assert.deepEqual(await shiftSnapshot(),after);
    }
   }finally{await c.query('rollback to savepoint close_scope');await c.query('release savepoint close_scope');}
  });
  for(const state of ['ABIERTO','EN_REVISION'])for(const action of ['cancel-close-request','reject-close'])for(const name of Object.keys(actors))await t.test(`release close ${state} ${action} by ${name}`,async()=>{
   await c.query('savepoint close_release');try{
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[sourceShift,state]);
    await invoke(`/shifts/${sourceShift}/close-request`,'owner',201,{observations:'QA release'});
    const before=await shiftSnapshot(),allowed=name===(action==='reject-close'?'admin':'owner');
    await invoke(`/shifts/${sourceShift}/${action}`,name,allowed?201:403,{});const after=await shiftSnapshot();
    if(!allowed)assert.deepEqual(after,before);
    else{
     assert.equal(after.shifts.find(s=>s.id_turno===sourceShift).estado,state);
     const request=after.requests.find(r=>r.id_turno===sourceShift);assert.equal(request.estado,'CANCELADA');assert.equal(request.bloquea_cambios,false);
     for(const key of ['cash','lines','balances'])assert.deepEqual(after[key],before[key]);assert.ok(after.audit>before.audit);
     await invoke(`/shifts/${sourceShift}/cash-count`,'owner',200,{counts:counts(10),changeNio:0},'PUT');
     const corrected=await shiftSnapshot();assert.equal(Number(corrected.cash.find(a=>a.id_turno===sourceShift&&a.tipo==='ACTUAL'&&a.id_moneda===nioCurrency).monto_total),10);
     assert.deepEqual(corrected.cash.filter(a=>a.id_turno!==sourceShift),after.cash.filter(a=>a.id_turno!==sourceShift));
    }
   }finally{await c.query('rollback to savepoint close_release');await c.query('release savepoint close_release');}
  });
  for(const mode of ['CON_CIERRE','EN_REVISION'])for(const invalid of ['unassigned','inactive','role','busy','stale','expired','sender-revoked','receiver-revoked'])await t.test(`handover acceptance revalidates ${invalid}, ${mode}`,async()=>{
   await c.query('savepoint handover_revalidate');try{
    const h=await invoke(`/shifts/${sourceShift}/handovers`,'owner',201,await proposal(mode));
    if(invalid==='unassigned')await c.query('delete from temo.usuarios_sucursales where id_usuario=$1',[actors.receiver.id]);
    if(invalid==='inactive')await c.query("update temo.usuarios set estado='INACTIVO' where id_usuario=$1",[actors.receiver.id]);
    if(invalid==='role')await c.query("update temo.usuarios set id_rol=(select id_rol from temo.roles where codigo='TRANSFERISTA') where id_usuario=$1",[actors.receiver.id]);
    if(invalid==='busy')await shifts.create({branchId:branches[0].id,branch:branches[0].nombre,register:prefix+' busy',cashier:actors.receiver.username,counts:counts(0),balances:[],prepared:true},actors.admin);
    if(invalid==='stale')await c.query('update temo.turnos set cambio_nio=cambio_nio+1 where id_turno=$1',[sourceShift]);
    if(invalid==='expired')await c.query("update temo.traspasos_turno set fecha_limite=now()-interval '1 minute' where id_traspaso=$1",[h.id_traspaso]);
    if(invalid==='sender-revoked')await c.query("update temo.usuarios set estado='INACTIVO' where id_usuario=$1",[actors.owner.id]);
    if(invalid==='receiver-revoked')await c.query('update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[actors.receiver.id]);
    const before=await shiftSnapshot();
    await invoke(`/shifts/handovers/${h.id_traspaso}/accept`,'receiver',['inactive','role','receiver-revoked'].includes(invalid)?403:409,{});
    assert.deepEqual(await shiftSnapshot(),before);
   }finally{await c.query('rollback to savepoint handover_revalidate');await c.query('release savepoint handover_revalidate');}
  });
  for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))await t.test(`administrative close ${state} by ${name}`,async()=>{
   await c.query('savepoint admin_close');try{
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[sourceShift,state]);
    const before=await shiftSnapshot(),allowed=name==='admin'&&state!=='CERRADO';
    await invoke(`/shifts/${sourceShift}/close`,name,name!=='admin'?403:state==='CERRADO'?404:201,{counts:{NIO:counts(20).NIO,USD:[{denomination:5,piles25:0,loose:2}]},balances:[],changeNio:1,observations:'QA close matrix'});
    const after=await shiftSnapshot();
    if(!allowed)assert.deepEqual(after,before);
    else{
     const source=after.shifts.find(s=>s.id_turno===sourceShift);assert.equal(source.estado,'CERRADO');assert.equal(source.id_usuario_cierre,actors.admin.id);
     assert.equal(Number(source.efectivo_final_nio),20);assert.equal(Number(source.efectivo_final_usd),10);assert.equal(Number(source.cambio_nio),1);
     assert.deepEqual(after.cash.filter(a=>a.id_turno!==sourceShift),before.cash.filter(a=>a.id_turno!==sourceShift));assert.ok(after.audit>before.audit);
    }
   }finally{await c.query('rollback to savepoint admin_close');await c.query('release savepoint admin_close');}
  });
  for(const state of ['ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO'])for(const name of Object.keys(actors))await t.test(`handover read scope ${state} by ${name}`,async()=>{
   await c.query('savepoint handover_read');try{
    await c.query('update temo.turnos set estado=$2 where id_turno=$1',[sourceShift,state]);
    const before=await shiftSnapshot(),cashier=!['admin','transfer'].includes(name);
    const candidates=await invoke(`/shifts/${sourceShift}/handover-candidates`,name,cashier?200:403);
    if(cashier){if(name==='owner'&&state==='ABIERTO')assert.deepEqual(candidates.map(a=>a.id),[actors.receiver.id]);else assert.deepEqual(candidates,[]);}
    const status=!cashier?403:name==='owner'&&state==='PENDIENTE_APROBACION'?409:name==='owner'&&state==='ABIERTO'?200:403;
    await invoke(`/shifts/${sourceShift}/handover-preview`,name,status);
    assert.deepEqual(await shiftSnapshot(),before);
   }finally{await c.query('rollback to savepoint handover_read');await c.query('release savepoint handover_read');}
  });
  const directoryInput={requestId:randomUUID(),name:prefix+' directory',status:'ACTIVO',observations:'QA private observation',
   identifiers:[{institution:'BAC',type:'Cuenta',number:'000-000-111',currency:'NIO'},{institution:'BAC',type:'Cuenta',number:'000-000-222',currency:'USD'}],
   identities:[{number:'001-010101-0001A',holder:'QA private holder A'},{number:'001-010101-0002B',holder:'QA private holder B'}],references:['QA private reference A','QA private reference B']};
  const directoryRecord=await invoke('/directory','owner',201,directoryInput);
  const directorySnapshot=async()=>{
   const result={};
   result.entries=(await c.query("select coalesce(jsonb_agg(to_jsonb(d) order by id_destinatario),'[]'::jsonb) data from temo.directorio_destinatarios d where id_usuario_creacion=any($1::uuid[])",[Object.values(actors).map(a=>a.id)])).rows[0].data;
   const ids=result.entries.map(d=>d.id_destinatario);
   for(const table of ['directorio_identificadores','directorio_cedulas','directorio_referencias'])result[table]=(await c.query(`select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),'[]'::jsonb) data from temo.${table} r where id_destinatario=any($1::uuid[])`,[ids])).rows[0].data;
   for(const table of ['bitacora','solicitudes_financieras'])result[table]=(await c.query(`select count(*)::int n from temo.${table} where id_usuario=any($1::uuid[])`,[Object.values(actors).map(a=>a.id)])).rows[0].n;
   return result;
  };
  const invalidateActor=async(name,state)=>{
   const statements={revoked:'version_sesion=version_sesion+1',inactive:"estado='INACTIVO'",password:'debe_cambiar_contrasena=true',role:"id_rol=(select id_rol from temo.roles where codigo='TRANSFERISTA')"};
   if(state==='no-mfa')await c.query('delete from temo.usuario_mfa where id_usuario=$1',[actors[name].id]);
   else if(statements[state])await c.query(`update temo.usuarios set ${statements[state]} where id_usuario=$1`,[actors[name].id]);
  };
  for(const name of Object.keys(actors))for(const state of ['valid','revoked','inactive','password','role'])for(const operation of ['create','edit','deactivate'])await t.test(`directory ${operation}: ${name} ${state}`,async()=>{
   await c.query('savepoint directory_scope');try{
    await invalidateActor(name,state);
    const before=await directorySnapshot(),allowed=name!=='transfer'&&state==='valid';
    const input={...directoryInput,requestId:randomUUID(),...(operation==='create'?{}:{expectedVersion:directoryRecord.edit_version}),name:prefix+' changed',status:operation==='deactivate'?'INACTIVO':'ACTIVO',identifiers:[...directoryInput.identifiers].reverse(),identities:[...directoryInput.identities].reverse(),references:[...directoryInput.references].reverse()};
    const path=operation==='create'?'/directory':`/directory/${directoryRecord.database_id}`,method=operation==='create'?'POST':'PUT',success=operation==='create'?201:200;
    const saved=await invoke(path,name,allowed?success:403,input,method),after=await directorySnapshot();
    if(!allowed)assert.deepEqual(after,before);
    else{
     assert.equal(saved.status,input.status);assert.deepEqual(saved.identifiers.map(v=>v.number),input.identifiers.map(v=>v.number));assert.deepEqual(saved.identities.map(v=>v.number),input.identities.map(v=>v.number));assert.deepEqual(saved.references,input.references);
     assert.equal(after.solicitudes_financieras,before.solicitudes_financieras+1);assert.equal(after.bitacora,before.bitacora+1);
     await invoke(path,name,success,input,method);assert.deepEqual(await directorySnapshot(),after);
     if(operation!=='create'){await invoke(path,name,409,{...input,requestId:randomUUID()},method);assert.deepEqual(await directorySnapshot(),after);}
    }
   }finally{await c.query('rollback to savepoint directory_scope');await c.query('release savepoint directory_scope');}
  });
  for(const name of Object.keys(actors))await t.test(`directory shared reads preserve order for ${name}`,async()=>{
   const before=await directorySnapshot(),detail=await invoke(`/directory/${directoryRecord.database_id}`,name),list=await invoke('/directory',name);
   assert.deepEqual(detail.identifiers.map(v=>v.number),directoryInput.identifiers.map(v=>v.number));
   assert.deepEqual(detail.identities.map(v=>v.number),directoryInput.identities.map(v=>v.number));
   assert.equal(list.find(v=>v.database_id===directoryRecord.database_id).edit_version,detail.edit_version);
   assert.deepEqual(await directorySnapshot(),before);
  });
  const catalogSnapshot=async()=>{
   const result={};
   for(const table of ['usuarios','roles','entidades_bancarias','sucursales','cuentas_bancarias','cuentas_sucursales','usuarios_sucursales','movimientos','reglas_comisiones']){
    // Hash state inside SQL; never expose user rows or credentials on an assertion failure.
    result[table]=(await c.query(`select md5(coalesce(string_agg(to_jsonb(r)::text,'|' order by to_jsonb(r)::text),'')) digest from temo.${table} r`)).rows[0].digest;
   }
   result.audit=(await c.query('select count(*)::int n from temo.bitacora')).rows[0].n;
   return result;
  };
  for(const resource of ['users','roles','banks','branches','accounts','movements','commissions'])for(const method of ['POST','PUT'])for(const name of Object.keys(actors).filter(n=>n!=='admin'))await t.test(`catalog ${resource} ${method} denies ${name}`,async()=>{
   const before=await catalogSnapshot();await invoke(`/catalogs/${resource}${method==='PUT'?'/'+randomUUID():''}`,name,403,{code:prefix,name:'QA restricted'},method);assert.deepEqual(await catalogSnapshot(),before);
  });
  for(const resource of ['users','roles','banks','branches','accounts','movements','commissions'])for(const method of ['POST','PUT'])for(const state of ['no-mfa','revoked','inactive','password','role'])await t.test(`catalog ${resource} ${method} revalidates admin ${state}`,async()=>{
   await c.query('savepoint catalog_identity');try{
    await invalidateActor('admin',state);const before=await catalogSnapshot();
    await invoke(`/catalogs/${resource}${method==='PUT'?'/'+randomUUID():''}`,'admin',403,{code:prefix,name:'QA restricted'},method);assert.deepEqual(await catalogSnapshot(),before);
   }finally{await c.query('rollback to savepoint catalog_identity');await c.query('release savepoint catalog_identity');}
  });
  for(const operation of ['create','edit','deactivate'])await t.test(`catalog bank permits enrolled admin ${operation}`,async()=>{
   await c.query('savepoint catalog_allowed');try{
    const input={code:prefix+'BANK',name:'QA synthetic bank',shortName:'QA',kind:'BANCO_REAL',status:'ACTIVO'};
    const existing=operation==='create'?null:await invoke('/catalogs/banks','admin',201,input);
    const before=await catalogSnapshot(),payload={...input,name:'QA changed bank',status:operation==='deactivate'?'INACTIVO':'ACTIVO'};
    const result=await invoke('/catalogs/banks'+(existing?'/'+existing.id:''),'admin',existing?200:201,payload,existing?'PUT':'POST');
    const row=(await c.query('select codigo,nombre_largo,estado from temo.entidades_bancarias where id_entidad=$1',[result.id])).rows[0];
    assert.equal(row.codigo,payload.code.toUpperCase());assert.equal(row.nombre_largo,payload.name);assert.equal(row.estado,payload.status);
    const after=await catalogSnapshot();assert.equal(after.audit,before.audit+1);
    for(const table of Object.keys(before).filter(k=>!['audit','entidades_bancarias'].includes(k)))assert.equal(after[table],before[table]);
   }finally{await c.query('rollback to savepoint catalog_allowed');await c.query('release savepoint catalog_allowed');}
  });
  for(const resource of ['monedas','directorio_destinatarios','solicitudes_financieras','unsupported'])for(const method of ['POST','PUT'])await t.test(`catalog unsupported resource ${resource} ${method}`,async()=>{
   const before=await catalogSnapshot();await invoke(`/catalogs/${resource}${method==='PUT'?'/'+randomUUID():''}`,'admin',400,{code:prefix,name:'QA forbidden resource'},method);assert.deepEqual(await catalogSnapshot(),before);
  });
  console.log(`Real SQL HTTP scope matrix: ${checked} requests; no fixture records committed.`);
 }finally{if(app)await app.close();await c.query('rollback');await c.end();}
});
