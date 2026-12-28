const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{Client}=require('pg');
const {ShiftsService}=require('../dist/modules/shifts/shifts.service');
const {TransfersService}=require('../dist/modules/transfers/transfers.service');
const options={connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:8000};

test('digital transfer assignment changes serialize before live validation in create and edit',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client(options),worker=new Client(options);await c.connect();await worker.connect();
 const users=[],branches=[],accounts=[],transfers=[];let shift,pending,afterWork;
 const db={query:(sql,args)=>c.query(sql,args),transaction:async work=>{await c.query('begin');try{const result=await work(c);await c.query('commit');return result;}catch(error){await c.query('rollback');throw error;}}};
 const workerDb={query:(sql,args)=>worker.query(sql,args),transaction:async work=>{await worker.query('begin');try{
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(worker);
  const result=await work(worker);if(afterWork)await afterWork();return result;
 }finally{await worker.query('rollback');}}};
 const prefix='ASSIGN_'+randomUUID().replaceAll('-','').slice(0,12);
 try{
  for(const role of ['JEFA','CAJERO','TRANSFERISTA'])users.push((await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
   select id_rol,'Assignment','Fixture',$1,'not-a-login-credential',false from temo.roles where codigo=$2 returning id_usuario id,usuario username,version_sesion as "sessionVersion",$2::text as "roleCode"`,[prefix+role,role])).rows[0]);
  const [admin,owner,operator]=users;await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[admin.id]);
  for(let i=0;i<2;i++)branches.push((await c.query("insert into temo.sucursales(codigo,nombre,estado) values($1,$1,'ACTIVO') returning id_sucursal id,nombre",[prefix+i])).rows[0]);
  await c.query('insert into temo.usuarios_sucursales(id_usuario,id_sucursal) values($1,$2)',[owner.id,branches[0].id]);
  shift=await new ShiftsService(db).create({branchId:branches[0].id,branch:branches[0].nombre,register:prefix,cashier:owner.username,counts:{NIO:[],USD:[]},balances:[],notes:prefix,prepared:false},admin);
  for(const currency of ['NIO','USD']){
   const account=(await c.query(`insert into temo.cuentas_bancarias(id_entidad,id_moneda,tipo_cuenta,consecutivo,alias,estado)
    select e.id_entidad,m.id_moneda,'CUENTA_REAL',coalesce((select max(consecutivo)+1 from temo.cuentas_bancarias where id_entidad=e.id_entidad and id_moneda=m.id_moneda),1),$1,'ACTIVO'
    from temo.entidades_bancarias e cross join temo.monedas m where e.codigo='BAC' and m.codigo=$2 returning id_cuenta id`,[prefix+currency,currency])).rows[0];accounts.push(account);
   const input={shiftId:shift.database_id,type:'DIGITAL',direction:'INGRESO',currency,accountId:account.id,amount:10,cashLines:[],description:prefix};
   const original=await new TransfersService(db).create(input,operator);transfers.push(original.database_id);
   const reset=async()=>{await c.query("update temo.cuentas_bancarias set estado='ACTIVO' where id_cuenta=$1",[account.id]);await c.query("update temo.sucursales set estado='ACTIVO' where id_sucursal=$1",[branches[0].id]);await c.query('delete from temo.cuentas_sucursales where id_cuenta=$1',[account.id]);};
   for(const operation of ['create','edit'])for(const scope of ['assigned','global'])for(const change of ['other-branch','inactive-account','inactive-branch','compatible'])await t.test(`${operation} ${currency} ${scope} ${change}`,async()=>{
    await reset();if(scope==='assigned')await c.query('insert into temo.cuentas_sucursales(id_cuenta,id_sucursal) values($1,$2)',[account.id,branches[0].id]);
    const before=(await c.query('select monto,estado,version_edicion from temo.transferencias where id_transferencia=$1',[original.database_id])).rows;
    const effectBefore=(await c.query('select count(*)::int n from temo.movimientos_cuentas where id_cuenta=$1',[account.id])).rows[0].n;
    await c.query('begin');await c.query('select pg_advisory_xact_lock(741260810)');
    if(change==='other-branch'){await c.query('delete from temo.cuentas_sucursales where id_cuenta=$1',[account.id]);await c.query('insert into temo.cuentas_sucursales(id_cuenta,id_sucursal) values($1,$2)',[account.id,branches[1].id]);}
    if(change==='inactive-account')await c.query("update temo.cuentas_bancarias set estado='INACTIVO' where id_cuenta=$1",[account.id]);
    if(change==='inactive-branch')await c.query("update temo.sucursales set estado='INACTIVO' where id_sucursal=$1",[branches[0].id]);
    if(change==='compatible'){
     if(scope==='assigned')await c.query('delete from temo.cuentas_sucursales where id_cuenta=$1',[account.id]);
     else await c.query('insert into temo.cuentas_sucursales(id_cuenta,id_sucursal) values($1,$2)',[account.id,branches[0].id]);
    }
    const service=new TransfersService(workerDb),body={...input,amount:20,requestId:randomUUID()};let finished=false;
    pending=(operation==='create'?service.create(body,operator):service.update(original.database_id,body,operator)).then(value=>({value}),error=>({error})).finally(()=>{finished=true;});
    try{
     let waiting=false;const deadline=Date.now()+3000;
     while(Date.now()<deadline&&!finished){waiting=(await c.query('select cardinality(pg_blocking_pids($1))>0 waiting',[worker.processID])).rows[0].waiting;if(waiting)break;await new Promise(resolve=>setTimeout(resolve,10));}
     assert.equal(waiting,true,'The transfer must wait for the catalog transaction before reading its scope');
     await c.query('commit');const result=await pending;
     if(change==='compatible'){assert.ok(result.value,'compatible scope remains writable');assert.equal(Number(result.value.monto),20);}
     else assert.equal(result.error?.getStatus?.(),400,'changed scope is rejected');
     assert.deepEqual((await c.query('select monto,estado,version_edicion from temo.transferencias where id_transferencia=$1',[original.database_id])).rows,before);
     assert.equal((await c.query('select count(*)::int n from temo.movimientos_cuentas where id_cuenta=$1',[account.id])).rows[0].n,effectBefore);
     assert.equal((await c.query('select count(*)::int n from temo.solicitudes_financieras where id_solicitud=$1',[body.requestId])).rows[0].n,0);
    }finally{await c.query('rollback');await pending;pending=null;await reset();}
   });
   await t.test(`scope lock survives completed effects until transaction ends ${currency}`,async()=>{
    await reset();let entered,release;const ready=new Promise(resolve=>{entered=resolve;}),hold=new Promise(resolve=>{release=resolve;});
    afterWork=async()=>{entered();await hold;};pending=new TransfersService(workerDb).create({...input,requestId:randomUUID()},operator).then(value=>({value}),error=>({error}));
    try{
     await Promise.race([ready,pending.then(()=>{throw Error('transfer ended before boundary');})]);
     await c.query('begin');assert.equal((await c.query('select pg_try_advisory_xact_lock(741260810) locked')).rows[0].locked,false,'catalog writer cannot cross the financial transaction');
     assert.equal((await c.query('select pg_try_advisory_xact_lock_shared(741260810) locked')).rows[0].locked,true,'another transfer can hold the shared scope lock');await c.query('rollback');
     release();assert.ok((await pending).value);await c.query('begin');assert.equal((await c.query('select pg_try_advisory_xact_lock(741260810) locked')).rows[0].locked,true);
    }finally{await c.query('rollback');release();await pending;pending=null;afterWork=null;}
   });
  }
 }finally{
  await c.query('rollback');if(pending)await pending;await worker.end();
  await db.transaction(async client=>{
   await client.query('delete from temo.bitacora where id_usuario=any($1::uuid[])',[users.map(u=>u.id)]);
   if(shift){await client.query('delete from temo.notificaciones_usuarios where id_turno=$1',[shift.database_id]);await client.query('delete from temo.movimientos_cuentas where id_transferencia=any($1::uuid[])',[transfers]);await client.query('delete from temo.transferencias where id_turno=$1',[shift.database_id]);await client.query('delete from temo.turnos where id_turno=$1',[shift.database_id]);}
   await client.query('delete from temo.cuentas_bancarias where id_cuenta=any($1::uuid[])',[accounts.map(a=>a.id)]);
   await client.query('delete from temo.jornadas where id_sucursal=any($1::uuid[])',[branches.map(b=>b.id)]);await client.query('delete from temo.cajas where id_sucursal=any($1::uuid[])',[branches.map(b=>b.id)]);
   await client.query('delete from temo.usuarios_sucursales where id_usuario=any($1::uuid[])',[users.map(u=>u.id)]);await client.query('delete from temo.sucursales where id_sucursal=any($1::uuid[])',[branches.map(b=>b.id)]);await client.query('delete from temo.usuarios where id_usuario=any($1::uuid[])',[users.map(u=>u.id)]);
  });await c.end();
 }
});
