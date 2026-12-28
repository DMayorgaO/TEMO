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
const {createTransactionBatchSchema}=require('../dist/modules/transactions/transaction-batch.schema');
const counts=n=>({NIO:n?[{denomination:10,piles25:0,loose:n/10}]:[],USD:[]});
const settlement=n=>({primaryRateKind:'COMPRA',changeRateKind:'COMPRA',expectedChange:{NIO:0,USD:0},primaryCounts:counts(n),changeCounts:counts(0)});

test('real read/export routes: GET HEAD scope, late identity, selections and audit', {skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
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
  const {AuthService}=require('../dist/modules/auth/auth.service');
  const {SensitiveResponseInterceptor}=require('../dist/common/sensitive-response.interceptor');
  const {runSessionOperationScope}=require('../dist/common/session-operation-scope');
  const {concatMap}=require('rxjs');
  const secret=randomBytes(48).toString('hex'),auth=new AuthService(db,{get:(key,fallback)=>key==='AUTH_SECRET'?secret:fallback});
  const tokens=Object.fromEntries(Object.entries(actors).map(([name,user])=>[name,auth.issueToken(user)]));
  const directory=await new DirectoryService(db).create({requestId:randomUUID(),name:prefix,status:'ACTIVO',observations:'',identifiers:[],identities:[],references:['synthetic']},actors.owner);
  const auditId=(await c.query('select id_bitacora from temo.bitacora where id_usuario=$1 limit 1',[actors.owner.id])).rows[0].id_bitacora;
  app=await NestFactory.create(Fixture,{logger:false});app.setGlobalPrefix('api');
  app.use((_req,_res,next)=>runSessionOperationScope(next));
  app.useGlobalGuards(new AuthGuard(new Reflector(),auth));
  app.useGlobalInterceptors(new SensitiveResponseInterceptor(db),{intercept:(_context,next)=>next.handle().pipe(concatMap(async value=>{
   if(lateActor)await c.query('update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[lateActor]);return value;
  }))});
  await app.listen(0,'127.0.0.1');const base=await app.getUrl();
  const invoke=async(path,name,status=200,body,method=body?'POST':'GET')=>{
   const response=await fetch(base+'/api'+path,{method,headers:{...(name?{authorization:'Bearer '+tokens[name]}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});checked++;
   assert.equal(response.status,status,`${method} ${path} ${name} status`);
   const text=await response.text();if(method==='HEAD'){assert.equal(text,'');return null;}if(!text){assert.equal(path,'/shifts/current');return null;}return JSON.parse(text);
  };
  const scenario=async(name,work)=>t.test(name,async()=>{await c.query('savepoint scenario');try{await work();}finally{lateActor=null;readHook=null;failAudit=false;await c.query('rollback to savepoint scenario');await c.query('release savepoint scenario');}});
  const all=['admin','owner','peer','other','transfer'],cash=all.filter(n=>n!=='transfer'),boss=['admin'];
  const reads=[
   ...['roles','usuarios','auditoria','auditoria/estado-captura','auditoria/'+auditId,'reglas-comisiones'].map(path=>['/catalogs/'+path,boss]),
   ...['cuentas-bancarias','sucursales','monedas','currencies','entidades-bancarias','operational-entities','movimientos-bancarios'].map(path=>['/catalogs/'+path,all]),
   ['/directory',all],['/directory/'+directory.database_id,all],['/dollar-purchases',cash],
   ['/shifts',all],['/shifts/open',all],['/shifts/current',all],['/shifts/access',['owner','peer','other']],['/shifts/notifications',all],['/shifts/dashboard',boss],['/shifts/handovers',cash],
   ['/shifts/'+records.owner.shift,['admin','owner'],404],
   ['/shifts/'+records.owner.shift+'/handover-candidates',['owner','peer','other']],['/shifts/'+records.owner.shift+'/handover-preview',['owner']],
   ['/transactions',cash],['/transactions/table?search='+prefix+'&limit=1',cash],['/transactions/pending',cash],
   ['/transactions/pending?limit=1&ids='+records.owner.pendingId,cash],
   ['/transactions/'+records.owner.normal+'/detail',['admin','owner']],
   ['/transactions/'+records.owner.pending+'/group-detail',['admin','owner','peer']],
   ['/transactions/pending/'+records.owner.pendingId+'/payments',['admin','owner','peer']],
   ['/transfers',all],['/transfers/context',all],['/transfers/'+records.owner.transfer,['admin','owner','transfer']],
  ];
  for(const [path,allowed,denied=403] of reads)for(const name of all)for(const method of ['GET','HEAD'])await scenario(`${method} ${path} ${name}`,async()=>{
   const result=await invoke(path,name,allowed.includes(name)?200:denied,undefined,method);
   if(method==='GET'&&allowed.includes(name)){
    if(path.startsWith('/transactions/pending?')){
      const visible=['admin','owner','peer'].includes(name);
      assert.equal(result.total,visible?1:0);
      assert.deepEqual(result.rows.map(row=>row.database_id),visible?[records.owner.pendingId]:[]);
      assert.equal(result.summary.POR_COBRAR.count+result.summary.POR_PAGAR.count,result.total);
    }
    if(path==='/shifts/open'||path==='/shifts')assert.deepEqual(result.filter(r=>Object.values(records).some(x=>x.shift===r.database_id)).map(r=>r.database_id).sort(),(name==='admin'?Object.values(records).map(x=>x.shift):records[name]?[records[name].shift]:[]).sort());
    if(path==='/directory/'+directory.database_id)assert.equal(result.name,prefix);
    if(path.endsWith('/handover-candidates')&&name!=='owner')assert.deepEqual(result,[]);
    if(path==='/shifts/current'&&['admin','transfer'].includes(name))assert.equal(result,null);
    if(path==='/catalogs/usuarios')assert.ok(!JSON.stringify(result).includes('contrasena_hash'));
   }
  });
  await scenario('Pending query rejects unknown parameters and malformed limits',async()=>{
    for(const suffix of ['role=JEFA','limit=0','limit=10&limit=20','sort=invalid']){
      await invoke('/transactions/pending?'+suffix,'owner',400);
    }
  });
  const {isSensitiveRead}=require('../dist/common/sensitive-read-policy');
  const canonical=path=>path.split('?')[0].replace(/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/g,':id');
  for(const [path,allowed] of reads)if(isSensitiveRead('GET','/api'+canonical(path)))for(const method of ['GET','HEAD'])await scenario(`late revocation ${method} ${path}`,async()=>{
   const name=allowed[0];lateActor=actors[name].id;
   const result=await invoke(path,name,401,undefined,method);if(method==='GET')assert.equal(result.statusCode,401);
  });
  const auditRows=async()=>(await c.query("select id_bitacora,datos_nuevos from temo.bitacora where accion='EXPORTAR' and id_usuario=any($1::uuid[]) order by fecha_creacion,id_bitacora",[Object.values(actors).map(a=>a.id)])).rows;
  const exports=[
   ['/transactions/export',{format:'EXCEL',ids:[records.owner.normal]},cash,'Transacciones',1],
   ['/transactions/export-filtered',{format:'PDF',query:{search:prefix,limit:'1',offset:'1'}},cash,'Transacciones',null],
   ['/shifts/export',{format:'PDF',ids:[records.owner.shift]},cash,'Turnos',1],
   ['/shifts/dashboard/export',{},boss,'Grafica de transacciones',null],
   ['/catalogs/auditoria/exportaciones',{format:'EXCEL',section:'Transacciones',rows:7},cash,'Transacciones',7],
   ...['roles','users','banks','branches','accounts','movements','commissions','audit'].map(resource=>['/catalogs/export/'+resource,{format:'EXCEL',ids:[]},boss,null,0]),
  ];
  for(const [path,body,allowed,section,count] of exports)for(const name of ['admin','owner','transfer'])await scenario(`export ${path} ${name}`,async()=>{
   const before=await auditRows(),permitted=allowed.includes(name);const result=await invoke(path,name,permitted?201:403,body);const after=await auditRows();
   assert.equal(after.length,before.length+(permitted?1:0));
   if(permitted){const event=after.find(r=>!before.some(b=>b.id_bitacora===r.id_bitacora))?.datos_nuevos??after.at(-1).datos_nuevos;
    if(section)assert.equal(event.apartado,section);
    if(count!==null)assert.equal(event[path.includes('auditoria/exportaciones')?'filas_declaradas':'filas_verificadas'],count);
    if(path==='/transactions/export-filtered'){assert.equal(result.length,name==='admin'?9:3);assert.equal(event.filas_verificadas,result.length);}
   }
  });
  for(const path of ['/transactions/export','/shifts/export'])for(const ids of [[randomUUID()],[records.peer[path.includes('shifts')?'shift':'normal']],[records.owner[path.includes('shifts')?'shift':'normal'],records.owner[path.includes('shifts')?'shift':'normal']]])await scenario(`selection rejection ${path} ${ids.length}`,async()=>{
   const before=await auditRows();await invoke(path,'owner',ids.length===2?400:403,{format:'PDF',ids});assert.deepEqual(await auditRows(),before);
  });
  for(const query of [{currency:'USD'},{currency:'NIO'},{entity:'BAC'},{pendingName:prefix+'owner'}])await scenario('filtered export '+JSON.stringify(query),async()=>{
   const filter={search:prefix,...query,limit:'1',offset:'1'},table=await invoke('/transactions/table?'+new URLSearchParams(filter),'owner');
   const result=await invoke('/transactions/export-filtered','owner',201,{format:'EXCEL',query:filter});assert.equal(result.length,table.total);assert.ok(result.length>=table.rows.length);
   if(query.currency)assert.ok(result.every(r=>r.moneda===query.currency));
  });
  for(const [path,body,allowed] of exports.filter(([path])=>!path.includes('auditoria/exportaciones')))await scenario('revoked during export '+path,async()=>{
   // Arm only after AuthGuard validates the token, at entry to the actual data service.
   const before=await auditRows(),name=allowed[0],original=auth.validateAccessToken.bind(auth);
   auth.validateAccessToken=async token=>{const user=await original(token);readHook=()=>c.query('update temo.usuarios set version_sesion=version_sesion+1 where id_usuario=$1',[user.id]);return user;};
   try{await invoke(path,name,403,body);assert.deepEqual(await auditRows(),before);}finally{auth.validateAccessToken=original;}
  });
  for(const [path,allowed] of reads)for(const method of ['GET','HEAD'])await scenario(`anonymous ${method} ${path}`,()=>invoke(path,null,401,undefined,method));
  for(const [path,allowed] of reads)for(const method of ['GET','HEAD'])await scenario(`scope injection ${method} ${path}`,()=>invoke(path+(path.includes('?')?'&':'?')+'userId='+actors.other.id,allowed[0],400,undefined,method));
  for(const [path,body,allowed] of exports)await scenario('strict export '+path,async()=>{
   const before=await auditRows();await invoke(path,allowed[0],400,{...body,userId:actors.other.id});assert.deepEqual(await auditRows(),before);
  });
  for(const [path,body,allowed] of exports)await scenario('mandatory audit failure '+path,async()=>{
   // A new format avoids the legitimate two-second grouping cache of auditExport.
   const input=path.includes('auditoria/exportaciones')?{...body,format:'PDF'}:body;
   const before=await auditRows();failAudit=true;await invoke(path,allowed[0],500,input);failAudit=false;assert.deepEqual(await auditRows(),before);
  });
  for(const [resource,source] of [['roles','roles'],['users','usuarios'],['banks','entidades-bancarias'],['branches','sucursales'],['accounts','cuentas-bancarias'],['movements','movimientos-bancarios'],['commissions','reglas-comisiones'],['audit','auditoria']])await scenario('catalog nonempty selection '+resource,async()=>{
   const rows=await invoke('/catalogs/'+source,'admin');
   // A resource may legitimately be empty in preview; still test forged selections.
   if(rows.length){const ids=[rows[0].id];const selected=await invoke('/catalogs/export/'+resource,'admin',201,{format:'PDF',ids});assert.deepEqual(selected,rows.slice(0,1));}
   const before=await auditRows();await invoke('/catalogs/export/'+resource,'admin',403,{format:'PDF',ids:[randomUUID()]});assert.deepEqual(await auditRows(),before);
  });
  for(const query of [{sort:'id;drop table usuarios'},{currency:['USD','NIO']},{startDate:'2026-02-30'},{startTime:'24:00'},{limit:'201'},{offset:'-1'},{role:'JEFA'}])await scenario('invalid filtered export '+JSON.stringify(query),async()=>{
   const before=await auditRows();await invoke('/transactions/export-filtered','owner',400,{format:'PDF',query});assert.deepEqual(await auditRows(),before);
  });
  for(const body of [{from:'2026-12-06'},{from:'2026-12-06',to:'2026-12-05'},{day:'2026-02-30'}])await scenario('invalid dashboard dates '+JSON.stringify(body),async()=>{
   const before=await auditRows();await invoke('/shifts/dashboard/export','admin',400,body);assert.deepEqual(await auditRows(),before);
  });
  for(const sort of ['id','registeredAt','entity','movement','amount','pendingName','operatorBranch'])await scenario('HTTP sorting and complete totals '+sort,async()=>{
   const query={search:prefix,limit:'200',sort,direction:'asc'};
   const asc=await invoke('/transactions/table?'+new URLSearchParams(query),'admin');
   const desc=await invoke('/transactions/table?'+new URLSearchParams({...query,direction:'desc'}),'admin');
   const page=await invoke('/transactions/table?'+new URLSearchParams({...query,limit:'1',offset:'1'}),'admin');
   assert.equal(asc.total,9);assert.deepEqual(asc.rows.map(r=>r.database_id),desc.rows.map(r=>r.database_id).reverse());
   assert.equal(page.rows.length,1);assert.equal(page.total,asc.total);assert.deepEqual(page.totals,asc.totals);
   assert.equal(page.rows[0].database_id,asc.rows[1].database_id);
  });
  console.log(`Read/export HTTP SQL: ${checked} requests; synthetic rollback; no production.`);
 }finally{if(app)await app.close();await c.query('rollback');await c.end();}
});
