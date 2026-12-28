// Only used on the restored, disposable fixture. Never replay a missing transfer.
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {TransfersService}=require('../../dist/modules/transfers/transfers.service');

module.exports=async function drill(c,db,shiftId,t){
  const rows=async(sql,args)=>(await c.query(sql,args)).rows;
  const one=async(...args)=>{
    const result=await rows(...args);
    assert.equal(result.length,1);
    return result[0];
  };
  const target=await one(`select current_database() db,current_user usr,host(inet_server_addr()) host,
    inet_server_port() port,current_setting('data_directory') dir`);
  const path=require('node:path');
  assert.equal(path.dirname(path.resolve(target.dir)),path.resolve(__dirname,'../../../tmp'));
  assert.match(path.basename(target.dir),/^seg03c-[a-zA-Z0-9]+$/);
  assert.deepEqual([target.db,target.usr,target.host,target.port],['temo_recovery_drill','fixture_admin','127.0.0.1',55439]);
  await c.query(`insert into temo.roles(codigo,nombre) values('TRANSFERISTA','QA operator') on conflict(codigo) do nothing;
    insert into temo.monedas(codigo,nombre,simbolo) values('NIO','QA NIO','C$'),('USD','QA USD','$') on conflict(codigo) do nothing;
    insert into temo.denominaciones(id_moneda,valor,etiqueta) select id_moneda,100,'100' from temo.monedas;
    insert into temo.entidades_bancarias(codigo,nombre_corto,nombre_largo,tipo,mostrar_como_banco,maneja_saldo,maneja_comision,estado)
    values('BAC','BAC','QA BAC','BANCO_REAL',true,true,true,'ACTIVO'),('PEX','PEX','QA PEX','SERVICIO_FINANCIERO',true,true,true,'ACTIVO');
    insert into temo.cuentas_bancarias(id_entidad,id_moneda,tipo_cuenta,consecutivo,alias,estado)
    select id_entidad,id_moneda,(case when e.codigo='PEX' then 'SALDO_OPERATIVO' else 'CUENTA_REAL' end)::temo.tipo_cuenta_bancaria,
    1,e.codigo||m.codigo,'ACTIVO' from temo.entidades_bancarias e cross join temo.monedas m`);
  const actor=await one(`insert into temo.usuarios(id_rol,nombres,apellidos,usuario,contrasena_hash,debe_cambiar_contrasena)
    select id_rol,'QA','QA','QA_OP','synthetic',false from temo.roles where codigo='TRANSFERISTA'
    returning id_usuario id,version_sesion "sessionVersion",'TRANSFERISTA' "roleCode"`);
  const shift=await one('select id_cajero,id_caja,id_sucursal from temo.turnos where id_turno=$1',[shiftId]);
  const recipients=await rows("select id_usuario from temo.usuarios join temo.roles using(id_rol) where (codigo='JEFA' and usuarios.estado='ACTIVO') or id_usuario=$1 order by id_usuario",[shift.id_cajero]);
  const service=new TransfersService(db);
  for(const currency of ['NIO','USD'])for(const bank of ['CASH','BAC','PEX'])for(const sign of [1,-1]){
    const cash=bank==='CASH',amount=cash?100:12.34;
    const {id_moneda:mid}=await one('select id_moneda from temo.monedas where codigo=$1',[currency]);
    const account=cash?null:(await one('select id_cuenta from temo.cuentas_bancarias where alias=$1',[bank+' '+currency+' 01'])).id_cuenta;
    const input={shiftId,requestId:randomUUID(),type:cash?'EFECTIVO':'DIGITAL',direction:sign===1?'INGRESO':'EGRESO',
      currency,amount,description:'QA effects',cashLines:cash?[{denomination:100,piles25:0,loose:1}]:[],
      ...(cash?{}:{accountId:account})};
    const balance=async()=>one(`select
      coalesce((select sum(a.monto_total*100) from temo.arqueos a where a.tipo='ACTUAL' and a.id_turno=$1 and a.id_moneda=$2),0)::int physical,
      coalesce((select sum(d.cantidad) from temo.arqueos a join temo.arqueos_denominaciones d using(id_arqueo)
        join temo.denominaciones n using(id_denominacion) where a.tipo='ACTUAL' and a.id_turno=$1 and a.id_moneda=$2 and n.valor=100),0)::int qty,
      coalesce((select sum(mc.monto*100*(case mc.direccion when 'ENTRA' then 1 else -1 end)*(case e.codigo when 'PEX' then -1 else 1 end))
        from temo.movimientos_cuentas mc join temo.transferencias tr using(id_transferencia)
        join temo.cuentas_bancarias cb on cb.id_cuenta=mc.id_cuenta join temo.entidades_bancarias e using(id_entidad)
        where tr.id_turno=$1 and tr.estado='ACTIVO' and mc.id_moneda=$2 and ($3::uuid is null or mc.id_cuenta=$3)),0)::int digital`,[shiftId,mid,account]);
    const before=await balance();
    const canonical=(k,v)=>k==='requestId'?undefined:v&&typeof v==='object'&&!Array.isArray(v)
      ?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v;
    const huella=createHash('sha256').update(JSON.stringify(input,canonical)).digest('hex');
    const result=await service.create(input,actor);
    const id=result.database_id;
    assert.ok(id);
    assert.equal((await service.create(input,actor)).database_id,id);
    await assert.rejects(service.create({...input,description:'conflict'},actor),e=>e.getStatus?.()===409);
    const direction=sign===1?'ENTRA':'SALE';
    const movement={id_moneda:mid,direccion:direction,monto:amount.toFixed(4),es_reverso:false};
    const expected={
      transfer:[{id_turno:shiftId,id_usuario_creacion:actor.id,id_cuenta:account,id_moneda:mid,direccion:direction,
        tipo:cash?'EFECTIVO':'CUENTA_BANCARIA',monto:amount.toFixed(4),estado:'ACTIVO',descripcion:input.description}],
      physical:cash?[{...movement,id_turno:shiftId,id_caja:shift.id_caja}]:[],
      digital:cash?[]:[{...movement,id_cuenta:account}],
      lines:cash?[{id_moneda:mid,valor:100,montones_25:0,sueltos:1}]:[],
      balance:{physical:before.physical+(cash?sign*10000:0),qty:before.qty+(cash?sign:0),
        digital:before.digital+(cash?0:sign*(bank==='PEX'?-1234:1234))},
      audit:[{id_usuario:actor.id,accion:'CREAR',datos_anteriores:null,datos_nuevos:{estado:'ACTIVO',tipo:result.tipo,
        direccion:direction,moneda:currency,monto:amount,descripcion:input.description,cuenta:cash?null:bank+' '+currency+' 01',
        turno:result.turno,motivo_anulacion:'',settlement:{primaryCounts:{[currency]:input.cashLines}}}}],
      receipt:[{resultado:JSON.parse(JSON.stringify(result)),huella}],
      notice:recipients.map(({id_usuario})=>({id_usuario_origen:actor.id,id_usuario_destino:id_usuario,id_turno:shiftId,tipo:'TRANSFERENCIA_REGISTRADA'}))
    };
    const byId=sql=>rows(sql,[id]);
    const evidence={
      transfer:await byId('select id_turno,id_usuario_creacion,id_cuenta,id_moneda,direccion,tipo,monto,estado,descripcion from temo.transferencias where id_transferencia=$1'),
      physical:await byId('select id_moneda,direccion,monto,es_reverso,id_turno,id_caja from temo.movimientos_efectivo where id_transferencia=$1'),
      digital:await byId('select id_moneda,direccion,monto,es_reverso,id_cuenta from temo.movimientos_cuentas where id_transferencia=$1'),
      lines:await byId('select id_moneda,valor::int,montones_25,sueltos from temo.transferencias_denominaciones join temo.denominaciones using(id_denominacion) where id_transferencia=$1'),
      balance:await balance(),
      audit:await byId("select id_usuario,accion,datos_anteriores,datos_nuevos from temo.bitacora where tabla='transferencias' and id_registro=$1"),
      receipt:await rows("select resultado,huella from temo.solicitudes_financieras where id_usuario=$1 and operacion='CREAR_TRANSFERENCIA' and id_solicitud=$2",[actor.id,input.requestId]),
      notice:await byId('select id_usuario_origen,id_usuario_destino,id_turno,tipo from temo.notificaciones_usuarios where id_transferencia=$1 order by id_usuario_destino')
    };
    // Independent read-only admission check. Missing or contradictory evidence must stop here.
    const validate=record=>assert.deepEqual(record,expected);
    validate(evidence);
    for(const field of Object.keys(expected)){
      const partial={...evidence};
      delete partial[field];
      assert.throws(()=>validate(partial),{code:'ERR_ASSERTION'});
    }
    assert.throws(()=>validate({...evidence,audit:[...evidence.audit,...evidence.audit]}),{code:'ERR_ASSERTION'});
    assert.throws(()=>validate({...evidence,balance:{...evidence.balance,digital:evidence.balance.digital+1}}),{code:'ERR_ASSERTION'});
    if(cash && sign===-1){
      const rejected={...input,requestId:randomUUID(),description:'QA insufficient '+currency};
      await assert.rejects(service.create(rejected,actor),e=>e.getStatus?.()===400 && /suficientes/.test(e.message));
      assert.deepEqual(await balance(),evidence.balance);
      assert.deepEqual(await rows('select 1 from temo.transferencias where descripcion=$1',[rejected.description]),[]);
      assert.deepEqual(await rows('select 1 from temo.solicitudes_financieras where id_solicitud=$1',[rejected.requestId]),[]);
    }
  }
  await c.query("insert into temo.denominaciones(id_moneda,valor,etiqueta,orden) select id_moneda,50,'50',2 from temo.monedas");
  for(const currency of ['NIO','USD'])for(const cash of [true,false]){
    await t.test('SEG04M '+currency+(cash?' cash':' digital'),()=>require('./transfer-revisions.cjs')({service,actor,shiftId,rows,one,currency,cash}));
  }
};
