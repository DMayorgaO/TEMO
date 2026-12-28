const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{Client}=require('pg');
const {ShiftsService}=require('../dist/modules/shifts/shifts.service');
const options={connectionString:'postgresql://temo_preview@127.0.0.1:55433/temo_preview',options:'-c search_path=temo,extensions,public',statement_timeout:8000};

test('prepared shift opening waits for catalog updates before validating availability',{skip:!process.env.TEMO_TEST_PREVIEW},async t=>{
 const c=new Client(options),worker=new Client(options);await c.connect();await worker.connect();
 const users=[],branches=[],accounts=[],transfers=[];let shift,pending,afterWork;
 const db={query:(sql,args)=>c.query(sql,args),transaction:async work=>{await c.query('begin');try{const result=await work(c);await c.query('commit');return result;}catch(error){await c.query('rollback');throw error;}}};
 const workerDb={query:(sql,args)=>worker.query(sql,args),transaction:async work=>{await worker.query('begin');try{
  if(process.env.TEMO_TEST_RESTRICTED_ROLE==='1')await require('./helpers/restricted-role.cjs').useRestrictedPreviewRole(worker);
  const result=await work(worker);if(afterWork)await afterWork();return result;
 }finally{await worker.query('rollback');}}};
 const prefix='PREPARED_'+randomUUID().replaceAll('-','').slice(0,12);
 try{
  for(const role of ['JEFA','CAJERO','TRANSFERISTA'])users.push((await c.query(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
   select id_rol,'Assignment','Fixture',$1,'not-a-login-credential',false from temo.roles where codigo=$2 returning id_usuario id,usuario username,version_sesion as "sessionVersion",$2::text as "roleCode"`,[prefix+role,role])).rows[0]);
  const [admin,owner,operator]=users;await c.query("insert into temo.usuario_mfa(id_usuario,secreto_cifrado) values($1,'synthetic-not-otp')",[admin.id]);
  for(let i=0;i<2;i++)branches.push((await c.query("insert into temo.sucursales(codigo,nombre,estado) values($1,$1,'ACTIVO') returning id_sucursal id,nombre",[prefix+i])).rows[0]);
  await c.query('insert into temo.usuarios_sucursales(id_usuario,id_sucursal) values($1,$2)',[owner.id,branches[0].id]);
  shift=await new ShiftsService(db).create({branchId:branches[0].id,branch:branches[0].nombre,register:prefix,cashier:owner.username,counts:{NIO:[],USD:[]},balances:[],notes:prefix,prepared:true},admin);
  const reset=async()=>{
   await c.query("update temo.sucursales set estado='ACTIVO' where id_sucursal=$1",[branches[0].id]);
   await c.query("update temo.cajas set estado='ACTIVO' where id_caja=$1",[shift.id_caja]);
   await c.query('insert into temo.usuarios_sucursales(id_usuario,id_sucursal) values($1,$2) on conflict do nothing',[owner.id,branches[0].id]);
  };
  for(const change of ['inactive-branch','inactive-register','removed-assignment','compatible'])await t.test(change,async()=>{
   await reset();const before=(await c.query('select * from temo.turnos where id_turno=$1',[shift.database_id])).rows;
   const auditBefore=(await c.query('select count(*)::int n from temo.bitacora where id_usuario=$1',[owner.id])).rows[0].n;
   await c.query('begin');await c.query('select pg_advisory_xact_lock(741260810)');
   if(change==='inactive-branch')await c.query("update temo.sucursales set estado='INACTIVO' where id_sucursal=$1",[branches[0].id]);
   if(change==='inactive-register')await c.query("update temo.cajas set estado='INACTIVO' where id_caja=$1",[shift.id_caja]);
   if(change==='removed-assignment')await c.query('delete from temo.usuarios_sucursales where id_usuario=$1 and id_sucursal=$2',[owner.id,branches[0].id]);
   if(change==='compatible')await c.query('update temo.sucursales set nombre=$2 where id_sucursal=$1',[branches[0].id,prefix+' renamed']);
   let finished=false,reached=false;
   afterWork=async()=>{
    reached=true;assert.equal((await worker.query('select estado from temo.turnos where id_turno=$1',[shift.database_id])).rows[0].estado,'ABIERTO');
    // The shared administrative boundary must survive the financial effects.
    assert.equal((await c.query('select pg_try_advisory_xact_lock(741260810) locked')).rows[0].locked,false);
   };
   pending=new ShiftsService(workerDb).openPrepared(shift.database_id,owner).then(value=>({value}),error=>({error})).finally(()=>{finished=true;});
   try{
    let waiting=false;const deadline=Date.now()+3000;
    while(Date.now()<deadline&&!finished){waiting=(await c.query('select cardinality(pg_blocking_pids($1))>0 waiting',[worker.processID])).rows[0].waiting;if(waiting)break;await new Promise(resolve=>setTimeout(resolve,10));}
    assert.equal(waiting,true,'Opening must wait for the administrative transaction');
    await c.query('commit');const result=await pending;
    if(change==='compatible'){assert.ok(result.value);assert.equal(reached,true);}else{assert.equal(result.error?.getStatus?.(),409);assert.equal(reached,false);}
    assert.deepEqual((await c.query('select * from temo.turnos where id_turno=$1',[shift.database_id])).rows,before);
    assert.equal((await c.query('select count(*)::int n from temo.bitacora where id_usuario=$1',[owner.id])).rows[0].n,auditBefore);
   }finally{await c.query('rollback');await pending;pending=null;afterWork=null;await reset();}
  });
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
