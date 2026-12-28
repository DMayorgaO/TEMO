require('reflect-metadata');
const test=require('node:test'),assert=require('node:assert/strict');
const {randomUUID,randomBytes}=require('node:crypto'),{Client}=require('pg');
const {Module}=require('@nestjs/common');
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
const {AppController}=require('../dist/app.controller');
const {HealthController}=require('../dist/modules/health/health.controller');
const {createTransactionBatchSchema}=require('../dist/modules/transactions/transaction-batch.schema');
const counts=n=>({NIO:n?[{denomination:10,piles25:0,loose:n/10}]:[],USD:[]});
const settlement=n=>({primaryRateKind:'COMPRA',changeRateKind:'COMPRA',expectedChange:{NIO:0,USD:0},primaryCounts:counts(n),changeCounts:counts(0)});

test('remaining routes: account administration, prepared shifts, differences and notifications', {skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client({connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:15000});
 await c.connect();await c.query('begin');let seq=0,app,checked=0;
 let readHook=null,lateActor=null,failAudit=false;
 const query=async(sql,args)=>{
  // Dashboard isolation is tested separately; this rollback fixture already has an outer transaction.
  if(sql==='set transaction isolation level repeatable read read only')return {rows:[],rowCount:0};
  if(failAudit&&/insert into temo.bitacora/i.test(sql))throw Error('synthetic mandatory audit unavailable');
  const result=await c.query(sql,args);if(readHook){const hook=readHook;readHook=null;await hook();}return result;
 };
 const db={query,transaction:async work=>{
  const save='scope_'+(++seq);await c.query('savepoint '+save);
  try{const result=await work({query});await c.query('release savepoint '+save);return result;}
  catch(e){await c.query('rollback to savepoint '+save);await c.query('release savepoint '+save);throw e;}
 }};
 try{
 // This rollback-only matrix holds an outer transaction for all HTTP cases.
 // Take the same table lock order as handovers before creating fixtures: a
 // later lock upgrade can otherwise deadlock with autovacuum waiting on them.
 await c.query(`lock table temo.turnos,temo.arqueos,temo.arqueos_denominaciones,
  temo.saldos_turno_cuentas,temo.transacciones,temo.transacciones_montos,temo.transferencias,
  temo.movimientos_cuentas,temo.movimientos_efectivo,temo.abonos_pendientes,temo.pagos_pendientes,
  temo.tipos_cambio,temo.traspasos_turno,temo.usuarios,temo.roles,temo.usuarios_sucursales,
  temo.cajas,temo.sucursales,temo.cuentas_bancarias,temo.cuentas_sucursales in share row exclusive mode`);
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
  class Fixture{}Module({controllers:[AppController,HealthController,TransactionsController,ShiftsController,TransfersController,DollarPurchasesController,DirectoryController,CatalogsController],providers:[{provide:DatabaseService,useValue:db},{provide:TransactionsService,useValue:transactions},{provide:ShiftsService,useValue:shifts},{provide:HandoversService,useValue:new HandoversService(db,shifts)},{provide:TransfersService,useValue:transfers},{provide:DollarPurchasesService,useValue:purchases},{provide:DirectoryService,useValue:new DirectoryService(db)},{provide:CatalogsService,useValue:new CatalogsService(db)}]})(Fixture);
  const {AuthService}=require('../dist/modules/auth/auth.service');
  const {SensitiveResponseInterceptor}=require('../dist/common/sensitive-response.interceptor');
  const {runSessionOperationScope}=require('../dist/common/session-operation-scope');
  const {concatMap}=require('rxjs');
  const secret=randomBytes(48).toString('hex'),auth=new AuthService(db,{get:(key,fallback)=>key==='AUTH_SECRET'?secret:fallback});
  const tokens=Object.fromEntries(Object.entries(actors).map(([name,user])=>[name,auth.issueToken(user)]));
  const directory=await new DirectoryService(db).create({requestId:randomUUID(),name:prefix,status:'ACTIVO',observations:'',identifiers:[],identities:[],references:['synthetic']},actors.owner);
  const auditId=(await c.query('select id_bitacora from temo.bitacora where id_usuario=$1 limit 1',[actors.owner.id])).rows[0].id_bitacora;
  app=await NestFactory.create(Fixture,{logger:false});app.setGlobalPrefix('api',{exclude:[{path:'/',method:0}]});
  app.use((_req,_res,next)=>runSessionOperationScope(next));
  app.useGlobalGuards(new AuthGuard(new Reflector(),auth));
  app.useGlobalInterceptors(new SensitiveResponseInterceptor(db),{intercept:(_context,next)=>next.handle().pipe(concatMap(async value=>{
   if(lateActor)await c.query('update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[lateActor]);return value;
  }))});
  await app.listen(0,'127.0.0.1');const base=await app.getUrl();
  // Fail once if the local HTTP listener is unavailable, rather than reporting hundreds of misleading route failures.
  try{assert.equal((await fetch(base+'/',{signal:AbortSignal.timeout(5000)})).status,200);}catch(error){throw new Error('Local HTTP fixture startup failed: '+(error.cause?.code??error.cause?.message??error.message),{cause:error});}
  const invoke=async(path,name,status=200,body,method=body?'POST':'GET')=>{
   const response=await fetch(base+(path==='/'?'/':'/api'+path),{method,headers:{...(name?{authorization:'Bearer '+tokens[name]}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});checked++;
   assert.equal(response.status,status,`${method} ${path} ${name} status`);
   const text=await response.text();if(method==='HEAD'){assert.equal(text,'');return null;}if(!text){assert.equal(path,'/shifts/current');return null;}return JSON.parse(text);
  };
  const scenario=async(name,work)=>t.test(name,async()=>{await c.query('savepoint scenario');try{await work();}finally{lateActor=null;readHook=null;failAudit=false;await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}});
  const snapshot=async()=>{
   const result={};for(const table of ['usuarios','transacciones','grupos_transacciones','transferencias','turnos','jornadas','arqueos','arqueos_denominaciones','saldos_turno_cuentas','movimientos_efectivo','movimientos_cuentas','pagos_pendientes','abonos_pendientes','solicitudes_financieras','bitacora','notificaciones_usuarios','solicitudes_cierre_turno']){
    result[table]=(await c.query(`select md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]')) value from temo.${table} r`)).rows[0].value;
   }return result;
  };
  const names=Object.keys(actors),version=async id=>(await c.query('select version_sesion,debe_cambiar_contrasena from temo.usuarios where id_usuario=$1',[id])).rows[0];
  for(const path of ['/','/health'])for(const method of ['GET','HEAD'])for(const name of [null,'owner','admin'])await scenario(`public ${method} ${path} ${name}`,async()=>{
   const before=await snapshot(),result=await invoke(path,name,200,undefined,method);assert.deepEqual(await snapshot(),before);
   if(method==='GET'){assert.deepEqual(Object.keys(result).sort(),(path==='/'?['health','service','status']:['database','revision','serverTime','status']).sort());assert.equal(result.status,path==='/'?'online':'ok');}
  });
  for(const operation of ['reset-password','revoke-sessions'])for(const name of names)for(const target of ['owner','admin','transfer'])await scenario(`${operation} ${name} -> ${target}`,async()=>{
   const before=await snapshot(),previous=await version(actors[target].id),allowed=name==='admin'&&(operation==='revoke-sessions'||target==='owner');
   const body=operation==='reset-password'?{temporaryPassword:'NewTemporaryFixture123!'}:{};
   await invoke(`/catalogs/usuarios/${actors[target].id}/${operation}`,name,allowed?201:name==='admin'?400:403,body);
   if(!allowed)assert.deepEqual(await snapshot(),before);
   else{const after=await version(actors[target].id);assert.equal(after.version_sesion,previous.version_sesion+1);
    if(operation==='reset-password'){assert.equal(after.debe_cambiar_contrasena,true);assert.equal((await c.query("select contrasena_hash=crypt('NewTemporaryFixture123!',contrasena_hash) valid from temo.usuarios where id_usuario=$1",[actors[target].id])).rows[0].valid,true);}
    await invoke('/shifts/notifications',target,401);
   }
  });
  for(const operation of ['reset-password','revoke-sessions'])for(const condition of ['revoked','inactive','password','role-disabled','no-mfa','audit'])await scenario(`${operation} invalid administrator ${condition}`,async()=>{
   const id=actors.admin.id;
   if(condition==='revoked')await c.query('update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[id]);
   if(condition==='inactive')await c.query("update temo.usuarios set estado='INACTIVO' where id_usuario=$1",[id]);
   if(condition==='password')await c.query('update temo.usuarios set debe_cambiar_contrasena=true where id_usuario=$1',[id]);
   if(condition==='role-disabled')await c.query("update temo.roles set estado='INACTIVO' where codigo='JEFA'");
   if(condition==='no-mfa')await c.query('delete from temo.usuario_mfa where id_usuario=$1',[id]);
   failAudit=condition==='audit';const before=await snapshot();
   await invoke(`/catalogs/usuarios/${actors.owner.id}/${operation}`,'admin',condition==='audit'?500:condition==='password'?403:401,operation==='reset-password'?{temporaryPassword:'NewTemporaryFixture123!'}:{});
   assert.deepEqual(await snapshot(),before);
  });
  for(const operation of ['reset-password','revoke-sessions'])for(const invalid of ['missing','malformed','extra'])await scenario(`${operation} ${invalid} target contract`,async()=>{
   const target=invalid==='missing'?randomUUID():invalid==='malformed'?'invalid':actors.owner.id;
   const body={...(operation==='reset-password'?{temporaryPassword:'NewTemporaryFixture123!'}:{}),...(invalid==='extra'?{userId:actors.other.id}:{})};
   const before=await snapshot();await invoke(`/catalogs/usuarios/${target}/${operation}`,'admin',invalid==='missing'&&operation==='revoke-sessions'?404:400,body);assert.deepEqual(await snapshot(),before);
  });
  for(const prepared of [false,true])for(const name of names)await scenario(`create shift prepared=${prepared} by ${name}`,async()=>{
   await c.query("update temo.turnos set estado='CERRADO' where id_turno=$1",[records.owner.shift]);
   const input={branchId:branches[0].id,branch:branches[0].nombre,register:prefix+'new',cashier:actors.owner.username,counts:counts(100),balances:[],notes:prefix,prepared};
   const before=await snapshot(),result=await invoke('/shifts',name,name==='admin'?201:403,input);
   if(name!=='admin')assert.deepEqual(await snapshot(),before);
   else{assert.equal(result.estado,prepared?'PENDIENTE_APERTURA':'ABIERTO');assert.equal(Number(result.efectivo_inicial_nio),100);assert.equal(result.id_cajero,actors.owner.id);}
  });
  for(const state of ['PENDIENTE_APERTURA','ABIERTO','PENDIENTE_APROBACION','EN_REVISION','CERRADO','ANULADO'])for(const name of names)await scenario(`open prepared ${state} by ${name}`,async()=>{
   await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);const before=await snapshot();
   const allowed=state==='PENDIENTE_APERTURA'&&name==='owner',cashier=['owner','peer','other'].includes(name);
   await invoke(`/shifts/${records.owner.shift}/open-prepared`,name,allowed?201:!cashier?403:state==='PENDIENTE_APERTURA'?403:409,{});
   if(!allowed)assert.deepEqual(await snapshot(),before);
   else{assert.equal((await c.query('select estado from temo.turnos where id_turno=$1',[records.owner.shift])).rows[0].estado,'ABIERTO');const after=await snapshot();await invoke(`/shifts/${records.owner.shift}/open-prepared`,name,409,{});assert.deepEqual(await snapshot(),after);}
  });
  // F4B-3: preparation does not authorize opening after catalog availability changes.
  for(const condition of ['inactive-branch','inactive-register','removed-assignment','foreign-register','occupied-register'])await scenario(`prepared availability ${condition}`,async()=>{
   const id=records.owner.shift;
   await c.query("update temo.turnos set estado='PENDIENTE_APERTURA' where id_turno=$1",[id]);
   if(condition==='inactive-branch')await c.query("update temo.sucursales set estado='INACTIVO' where id_sucursal=$1",[branches[0].id]);
   if(condition==='inactive-register')await c.query("update temo.cajas set estado='INACTIVO' where id_caja=(select id_caja from temo.turnos where id_turno=$1)",[id]);
   if(condition==='removed-assignment')await c.query('delete from temo.usuarios_sucursales where id_usuario=$1 and id_sucursal=$2',[actors.owner.id,branches[0].id]);
   if(condition==='foreign-register')await c.query('update temo.turnos set id_caja=(select id_caja from temo.turnos where id_turno=$2) where id_turno=$1',[id,records.other.shift]);
   if(condition==='occupied-register')await c.query('update temo.turnos set id_caja=(select id_caja from temo.turnos where id_turno=$2) where id_turno=$1',[id,records.peer.shift]);
   const before=await snapshot();await invoke(`/shifts/${id}/open-prepared`,'owner',409,{});assert.deepEqual(await snapshot(),before);
  });
  for(const name of names)for(const stale of [false,true])await scenario(`handover difference ${name} stale=${stale}`,async()=>{
   const preview=await invoke(`/shifts/${records.owner.shift}/handover-preview`,'owner');const before=await snapshot();
   await invoke(`/shifts/${records.owner.shift}/handover-difference`,name,name==='owner'?(stale?409:201):403,{expectedVersion:stale?'0'.repeat(64):preview.version});
   if(name!=='owner'||stale)assert.deepEqual(await snapshot(),before);
   else{const after=await invoke(`/shifts/${records.owner.shift}/handover-preview`,'owner');assert.ok(Math.abs(Number(after.snapshot.pendingCashDifference))<0.0001);}
  });
  await scenario('bulk admin receipt is atomic, scoped to recipient and replayable',async()=>{
   const ids=(await c.query(`insert into temo.notificaciones_usuarios(id_usuario_destino,tipo,titulo,mensaje,id_turno)
    select $1,'PENDIENTE_PAGADO','Synthetic','Synthetic',$2 from generate_series(1,11) returning id_notificacion id`,
    [actors.admin.id,records.owner.shift])).rows.map(r=>r.id);
   const extra=ids.pop();
   const foreign=(await c.query("insert into temo.notificaciones_usuarios(id_usuario_destino,tipo,titulo,mensaje,id_turno) values($1,'PENDIENTE_PAGADO','Synthetic','Synthetic',$2) returning id_notificacion id",[actors.owner.id,records.owner.shift])).rows[0].id;
   const post=(body,status=201,name='admin')=>invoke('/shifts/notifications/'+ids[0]+'/acknowledge',name,status,body);
   const before=await snapshot();
   await post({ids},403,'owner');
   await post({ids:[...ids,foreign]},404);
   for(const invalid of [{ids:[]},{ids:[extra]},{ids:[...ids,ids[0]]},{ids,all:true},{ids:[ids[0],'invalid']},{ids:[...ids,...Array.from({length:191},()=>randomUUID())]}])await post(invalid,400);
   assert.deepEqual(await snapshot(),before);
   assert.deepEqual(await post({ids}),{acknowledged:10});
   const after=await snapshot();
   await post({ids});assert.deepEqual(await snapshot(),after);
   const unread=(await c.query('select id_notificacion id from temo.notificaciones_usuarios where id_notificacion=any($1::uuid[]) and fecha_lectura is null',[[...ids,extra,foreign]])).rows;
   assert.deepEqual(unread.map(r=>r.id).sort(),[extra,foreign].sort());
  });
  for(const mode of ['CON_CIERRE','EN_REVISION'])await scenario('cashier close notice after '+mode,async()=>{
   const id=(await c.query("insert into temo.solicitudes_cierre_turno(id_turno,id_usuario_solicitud,estado,fecha_revision,id_usuario_revision) values($1,$2,'ATENDIDA',now(),$3) returning id_solicitud_cierre id",[records.owner.shift,actors.owner.id,actors.admin.id])).rows[0].id;
   const visible=async()=>(await invoke('/shifts/notifications','owner')).some(row=>row.id===id&&row.kind==='SHIFT_CLOSED');
   assert.equal(await visible(),true);
   await c.query(`insert into temo.traspasos_turno(id_traspaso,id_turno_origen,id_turno_destino,id_emisor,id_receptor,estado,resumen,modo,fecha_resolucion)
    values($1,$2,$3,$4,$5,'ACEPTADO','{}',$6,now())`,[randomUUID(),records.owner.shift,records.peer.shift,actors.owner.id,actors.peer.id,mode]);
   assert.equal(await visible(),mode==='EN_REVISION');
   await invoke('/shifts/notifications/'+id+'/acknowledge','owner',201,{});
   assert.equal(await visible(),false);
  });
  for(const type of ['generic','close'])for(const name of names)await scenario(`acknowledge ${type} by ${name}`,async()=>{
   const id=type==='generic'?(await c.query(`insert into temo.notificaciones_usuarios(id_usuario_destino,tipo,titulo,mensaje,id_turno) values($1,'PENDIENTE_PAGADO','Synthetic','Synthetic',$2) returning id_notificacion id`,[actors.owner.id,records.owner.shift])).rows[0].id:
    (await c.query(`insert into temo.solicitudes_cierre_turno(id_turno,id_usuario_solicitud,estado) values($1,$2,'ATENDIDA') returning id_solicitud_cierre id`,[records.owner.shift,actors.owner.id])).rows[0].id;
   const before=await snapshot();await invoke(`/shifts/notifications/${id}/acknowledge`,name,name==='owner'?201:404,{});
   if(name!=='owner')assert.deepEqual(await snapshot(),before);
   else{const after=await snapshot();await invoke(`/shifts/notifications/${id}/acknowledge`,name,201,{});assert.deepEqual(await snapshot(),after);}
  });
  for(const name of names)await scenario(`notification missing ${name}`,async()=>{const before=await snapshot();await invoke(`/shifts/notifications/${randomUUID()}/acknowledge`,name,404,{});assert.deepEqual(await snapshot(),before);});
  const rates={buy:36.4,sell:37},pendingIds={NIO:records.owner.pendingId};
  const usd=await transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:records.owner.shift,userId:actors.owner.id,rates,transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:'USD',amount:10,pendingName:prefix}],settlement:{...settlement(0),primaryRateKind:'VENTA'}}),{actor:actors.owner});
  pendingIds.USD=(await c.query('select id_pendiente from temo.pagos_pendientes where id_transaccion=$1',[usd.transactions[0].id])).rows[0].id_pendiente;
  const native=(currency,amount)=>({...settlement(0),primaryRateKind:currency==='USD'?'VENTA':'COMPRA',primaryCounts:{NIO:[],USD:[],[currency]:[{denomination:5,piles25:0,loose:amount/5}]}});
  for(const currency of ['NIO','USD'])for(const state of ['ABONADO','VENCIDO'])for(const name of names)for(const mode of ['single','EFECTIVO','DIGITAL','MIXTO'])await scenario(`remaining pending ${state} ${currency} ${name} ${mode}`,async()=>{
   const id=pendingIds[currency],amount=state==='ABONADO'?5:10;
   // Construct a legacy partial balance consistently: original 10 = prior payment 5 + remaining 5.
   if(state==='ABONADO')await c.query(`insert into temo.abonos_pendientes(id_pendiente,id_transaccion,id_turno_aplicacion,id_moneda,monto,id_usuario_creacion,tasa_compra_usada,tasa_venta_usada)
    select id_pendiente,id_transaccion,$2,id_moneda,5,$3,36.4,37 from temo.pagos_pendientes where id_pendiente=$1`,[id,records.owner.shift,actors.owner.id]);
   await c.query('update temo.pagos_pendientes set estado=$2,saldo_pendiente=$3 where id_pendiente=$1',[id,state,amount]);
   const cashAmount=mode==='DIGITAL'?0:mode==='MIXTO'?amount/2:amount;
   const cash=native(currency,cashAmount);if(mode==='MIXTO')cash.primaryCounts[currency]=[{denomination:0.5,piles25:0,loose:cashAmount/0.5}];
   const body={requestId:randomUUID(),rates,...(mode==='single'?{settlement:cash}:{pendingIds:[id],method:mode,...(mode!=='DIGITAL'?{settlement:cash}:{}),...(mode!=='EFECTIVO'?{digital:{entityCode:'BAC',movementCode:'RE',...(mode==='MIXTO'?{amount:amount/2}:{})}}:{})})};
   // Fractional USD cash is paid in NIO at the existing sale rate; do not invent USD coins.
   if(currency==='USD'&&mode==='MIXTO'){body.settlement.primaryCounts={NIO:[{denomination:0.5,piles25:0,loose:cashAmount*37/0.5}],USD:[]};}
   const before=await snapshot(),allowed=['admin','owner','peer'].includes(name),path=mode==='single'?`/transactions/pending/${id}/pay`:'/transactions/pending/pay-batch';
   const previous=(await c.query('select id_abono,monto from temo.abonos_pendientes where id_pendiente=$1 order by id_abono',[id])).rows;
   await invoke(path,name,allowed?201:name==='transfer'?403:409,body);
   if(!allowed)assert.deepEqual(await snapshot(),before);
   else{
    const row=(await c.query('select estado,saldo_pendiente from temo.pagos_pendientes where id_pendiente=$1',[id])).rows[0];assert.equal(row.estado,'PAGADO');assert.equal(Number(row.saldo_pendiente),0);
    const paid=(await c.query('select id_abono,monto from temo.abonos_pendientes where id_pendiente=$1 order by id_abono',[id])).rows;
    const added=paid.filter(r=>!previous.some(p=>p.id_abono===r.id_abono));assert.equal(added.reduce((sum,r)=>sum+Number(r.monto),0),amount);assert.equal(added.length,mode==='MIXTO'?2:1);
    assert.deepEqual(paid.filter(r=>previous.some(p=>p.id_abono===r.id_abono)),previous);
    const after=await snapshot();await invoke(path,name,201,body);assert.deepEqual(await snapshot(),after);
   }
  });
  for(const operation of ['open-prepared','handover-difference'])await scenario(`mandatory audit rollback ${operation}`,async()=>{
   let body={};if(operation==='open-prepared')await c.query("update temo.turnos set estado='PENDIENTE_APERTURA' where id_turno=$1",[records.owner.shift]);
   else body={expectedVersion:(await invoke(`/shifts/${records.owner.shift}/handover-preview`,'owner')).version};
   const before=await snapshot();failAudit=true;await invoke(`/shifts/${records.owner.shift}/${operation}`,'owner',500,body);failAudit=false;assert.deepEqual(await snapshot(),before);
  });
  const groupIds={},transferIds={NIO:records.owner.transfer};
  for(const currency of ['NIO','USD']){
   const group=await transactions.createBatch(createTransactionBatchSchema.parse({requestId:randomUUID(),shiftId:records.owner.shift,userId:actors.owner.id,rates,transactions:[10,20].map(amount=>({entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount,settlement:native(currency,amount)})),settlement:settlement(0)}),{actor:actors.owner});
   groupIds[currency]=group.transactions.map(r=>r.id);
  }
  transferIds.USD=(await transfers.create({shiftId:records.owner.shift,type:'EFECTIVO',direction:'EGRESO',currency:'USD',amount:10,cashLines:native('USD',10).primaryCounts.USD,description:prefix},actors.owner)).database_id;
  for(const currency of ['NIO','USD'])for(const state of ['PENDIENTE_APERTURA','ANULADO'])for(const name of names)for(const operation of ['create-transaction','edit-transaction','void-transaction','create-transfer','void-transfer','edit-group','void-group'])await scenario(`unavailable shift ${currency} ${state} ${name} ${operation}`,async()=>{
   await c.query('update temo.turnos set estado=$2 where id_turno=$1',[records.owner.shift,state]);
   const requestId=randomUUID(),before=await snapshot();let path,body,method='POST',status;
   if(operation==='create-transaction'){
    path='/transactions/batch';body={requestId,shiftId:records.owner.shift,userId:actors.owner.id,rates,transactions:[{entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount:10}],settlement:native(currency,10)};status=name==='transfer'?403:409;
   }else if(operation==='edit-transaction'||operation==='void-transaction'){
    const expectedVersion=(await c.query('select g.version_edicion::text version from temo.transacciones t join temo.grupos_transacciones g using(id_grupo_transacciones) where t.id_transaccion=$1',[records.owner[currency==='NIO'?'normal':'dollar']])).rows[0].version;
    const edit=operation==='edit-transaction';path=`/transactions/${records.owner[currency==='NIO'?'normal':'dollar']}${edit?'':'/void'}`;method=edit?'PUT':'POST';body={requestId,expectedVersion,...(edit?{entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount:20,description:prefix,rates,settlement:native(currency,20)}:{})};status=['owner','admin'].includes(name)?409:403;
   }else if(operation==='create-transfer'){
    path='/transfers';body={requestId,shiftId:records.owner.shift,type:'EFECTIVO',direction:'EGRESO',currency,amount:10,cashLines:native(currency,10).primaryCounts[currency],description:prefix};status=['owner','admin','transfer'].includes(name)?400:403;
   }else if(operation==='edit-group'||operation==='void-group'){
    const ids=groupIds[currency],expectedVersion=(await c.query('select g.version_edicion::text v from temo.transacciones t join temo.grupos_transacciones g using(id_grupo_transacciones) where id_transaccion=$1',[ids[0]])).rows[0].v;
    path=`/transactions/${ids[0]}/group`;method='PUT';body={requestId,expectedVersion,preferential:false,updates:operation==='edit-group'?ids.map(id=>({id,data:{entityCode:'BAC',movementCode:'DC',currencyCode:currency,amount:20,rates,settlement:native(currency,20)}})):[],voidIds:operation==='void-group'?ids:[]};status=['owner','admin'].includes(name)?409:403;
   }else{
    const expectedVersion=(await c.query('select version_edicion::text version from temo.transferencias where id_transferencia=$1',[transferIds[currency]])).rows[0].version;
    path=`/transfers/${transferIds[currency]}/void`;body={requestId,expectedVersion,reason:'Synthetic unavailable shift'};status=['admin','transfer'].includes(name)?409:403;
   }
   await invoke(path,name,status,body,method);assert.deepEqual(await snapshot(),before);
  });
  for(const currency of ['NIO','USD'])for(const state of ['ABIERTO','EN_REVISION','PENDIENTE_APROBACION','PENDIENTE_APERTURA','CERRADO','ANULADO'])for(const name of names)for(const operation of ['cash-count','account-balances'])await scenario(`count/balance ${currency} ${state} ${name} ${operation}`,async()=>{
   const id=records.owner.shift;
   const account=(await shifts.detail(id,actors.owner)).balances.find(r=>r.currency===currency).account;
   await c.query('update temo.turnos set estado=$2 where id_turno=$1',[id,state]);
   const operational=['ABIERTO','EN_REVISION','PENDIENTE_APROBACION'].includes(state),allowed=operational&&(name==='admin'||name==='owner'&&state!=='PENDIENTE_APROBACION');
   const before=await snapshot();
   await invoke(`/shifts/${id}/${operation}`,name,allowed?200:name==='transfer'?403:name==='owner'&&state==='PENDIENTE_APROBACION'?409:404,operation==='cash-count'?{counts:native(currency,20).primaryCounts,changeNio:1}:{balances:[{account,amount:123.45}]},'PUT');
   if(!allowed)assert.deepEqual(await snapshot(),before);
   else{
    const d=await shifts.detail(id,actors.owner);
    if(operation==='cash-count'){assert.equal(d.cashCounts.ACTUAL[currency].total,20);assert.equal(d.cashCounts.ACTUAL[currency==='USD'?'NIO':'USD'].total,0);}
    else assert.equal(Number(d.balances.find(r=>r.account===account).system),123.45);
   }
  });
  for(const currency of ['NIO','USD'])for(const state of ['ABIERTO','EN_REVISION','PENDIENTE_APROBACION','PENDIENTE_APERTURA','CERRADO','ANULADO'])for(const name of names)await scenario(`historical correction ${currency} ${state} ${name}`,async()=>{
   const id=records.owner.shift;await c.query('update temo.turnos set estado=$2 where id_turno=$1',[id,state]);
   const before=await snapshot(),allowed=name==='admin'&&state==='CERRADO';
   await invoke(`/shifts/${id}/closed`,name,allowed?200:name==='admin'?409:403,{opening:{counts:native(currency,30).primaryCounts,balances:[],notes:prefix},closing:{counts:native(currency,20).primaryCounts,balances:[],changeNio:1,notes:prefix}},'PUT');
   if(!allowed)assert.deepEqual(await snapshot(),before);
   else{const d=await shifts.detail(id,actors.admin);assert.equal(d.cashCounts.APERTURA[currency].total,30);assert.equal(d.cashCounts.CIERRE_CONTADO[currency].total,20);const after=await snapshot();for(const table of ['transacciones','movimientos_cuentas','movimientos_efectivo','pagos_pendientes','abonos_pendientes'])assert.equal(after[table],before[table]);}
  });
  console.log(`Remaining routes HTTP/SQL: ${checked} requests; all synthetic changes rolled back.`);
 }finally{if(app)await app.close();await c.query('rollback');await c.end();}
});
