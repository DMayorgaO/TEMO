// SEG-04M. Called only after transfer-effects verifies the disposable database.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');

module.exports=async function revisions({service,actor,shiftId,rows,one,currency,cash}){
  const account=async bank=>(await one('select id_cuenta from temo.cuentas_bancarias where alias=$1',[bank+' '+currency+' 01'])).id_cuenta;
  const bac=await account('BAC'),pex=await account('PEX');
  const input={shiftId,currency,type:cash?'EFECTIVO':'DIGITAL',direction:'INGRESO',
    amount:100,description:'QA initial',requestId:randomUUID(),
    cashLines:cash?[{denomination:100,piles25:0,loose:1}]:[],...(cash?{}:{accountId:bac})};
  const counts=()=>one(`select coalesce(sum(d.cantidad) filter(where n.valor=100),0)::int large,
    coalesce(sum(d.cantidad) filter(where n.valor=50),0)::int small,
    (select monto_total::float8 from temo.arqueos where id_turno=$1 and tipo='ACTUAL' and id_moneda=m.id_moneda) total
    from temo.arqueos a join temo.arqueos_denominaciones d using(id_arqueo)
    join temo.denominaciones n using(id_denominacion) join temo.monedas m on m.id_moneda=a.id_moneda
    where a.id_turno=$1 and a.tipo='ACTUAL' and m.codigo=$2 group by m.id_moneda`,[shiftId,currency]);
  const zero={large:0,small:0,total:0};
  assert.deepEqual(await counts(),zero);
  const original=await service.create(input,actor);
  const id=original.database_id;
  const query=sql=>rows(sql,[id]);
  const version=async()=>(await one('select version_edicion::text v from temo.transferencias where id_transferencia=$1',[id])).v;
  const v1=await version();
  const edit={...input,requestId:randomUUID(),expectedVersion:v1,amount:150,description:'QA revised',
    cashLines:cash?[{denomination:50,piles25:0,loose:3}]:[],...(cash?{}:{accountId:pex,direction:'EGRESO'})};
  const read=async()=>({
    record:await query('select * from temo.transferencias where id_transferencia=$1'),
    lines:await query('select valor::int,montones_25,sueltos from temo.transferencias_denominaciones join temo.denominaciones using(id_denominacion) where id_transferencia=$1'),
    physical:await query('select id_turno,id_moneda,direccion,monto,es_reverso from temo.movimientos_efectivo where id_transferencia=$1 order by monto,es_reverso'),
    digital:await query('select id_cuenta,id_moneda,direccion,monto,es_reverso from temo.movimientos_cuentas where id_transferencia=$1 order by monto,es_reverso'),
    audit:await query("select accion,id_usuario,datos_anteriores,datos_nuevos from temo.bitacora where tabla='transferencias' and id_registro=$1 order by numero_auditoria"),
    notices:await query('select * from temo.notificaciones_usuarios where id_transferencia=$1 order by id_usuario_destino'),
    counts:await counts(),
    receipts:await query("select operacion,id_solicitud,resultado from temo.solicitudes_financieras where resultado->>'database_id'=$1 order by operacion")
  });
  const before=await read();
  assert.deepEqual(before.counts,cash?{large:1,small:0,total:100}:zero);
  if(cash){
    // Failure after reversing the old effect must roll back the entire edit.
    const bad={...edit,direction:'EGRESO',requestId:randomUUID()};
    await assert.rejects(service.update(id,bad,actor),e=>e.getStatus?.()===400&&/suficientes/.test(e.message));
    assert.deepEqual(await read(),before);
  }
  const revised=await service.update(id,edit,actor);
  const v2=await version();
  assert.ok(BigInt(v2)>BigInt(v1));
  const reason='QA cancellation';
  const cancel={requestId:randomUUID(),expectedVersion:v2};
  const conflict=e=>e.getStatus?.()===409;
  const middle=await read();
  assert.equal((await service.update(id,edit,actor)).database_id,id);
  await assert.rejects(service.update(id,{...edit,requestId:randomUUID()},actor),conflict);
  await assert.rejects(service.update(id,{...edit,description:'different'},actor),conflict);
  await assert.rejects(service.void(id,reason,actor,{...cancel,expectedVersion:v1}),conflict);
  assert.deepEqual(await read(),middle);
  assert.deepEqual(await service.void(id,reason,actor,cancel),{ok:true});
  const end=await read();
  assert.ok(BigInt(await version())>BigInt(v2));
  assert.deepEqual(await service.void(id,reason,actor,cancel),{ok:true});
  await assert.rejects(service.void(id,'changed reason',actor,cancel),conflict);
  await assert.rejects(service.void(id,reason,actor,{...cancel,requestId:randomUUID()}),conflict);
  assert.deepEqual(await read(),end);
  const effect=(amount,direction,reverse)=>({id_moneda:original.id_moneda,direccion:direction,monto:amount.toFixed(4),
    es_reverso:reverse,...(cash?{id_turno:shiftId}:{id_cuenta:amount===100?bac:pex})});
  const movements=[effect(100,'ENTRA',false),effect(100,'SALE',true),
    effect(150,cash?'ENTRA':'SALE',false),effect(150,cash?'SALE':'ENTRA',true)];
  for(const state of [middle,end]){
    const annulled=state===end;
    const active=movements.slice(0,annulled?4:3);
    assert.deepEqual(state.physical,cash?active:[]);
    assert.deepEqual(state.digital,cash?[]:active);
    assert.deepEqual(state.counts,cash&&!annulled?{large:0,small:3,total:150}:zero);
    assert.deepEqual(state.lines,cash?[{valor:50,montones_25:0,sueltos:3}]:[]);
    assert.deepEqual(state.notices,before.notices);
    assert.equal(state.record[0].estado,annulled?'INACTIVO':'ACTIVO');
    assert.equal(state.record[0].id_usuario_modificacion,actor.id);
    assert.equal(state.record[0].id_usuario_anulacion,annulled?actor.id:null);
    assert.equal(state.record[0].id_cuenta,cash?null:pex);
    assert.equal(state.record[0].monto,'150.0000');
    assert.deepEqual(state.audit.map(a=>a.accion),annulled?['CREAR','ACTUALIZAR','ANULAR']:['CREAR','ACTUALIZAR']);
    assert.ok(state.audit.every(a=>a.id_usuario===actor.id));
    assert.deepEqual(state.audit[1].datos_anteriores,before.audit[0].datos_nuevos);
    assert.deepEqual(state.audit[1].datos_nuevos,{...before.audit[0].datos_nuevos,monto:150,descripcion:edit.description,
      direccion:cash?'ENTRA':'SALE',cuenta:cash?null:'PEX '+currency+' 01',settlement:{primaryCounts:{[currency]:edit.cashLines}}});
  }
  assert.deepEqual(end.audit[2].datos_anteriores,middle.audit[1].datos_nuevos);
  assert.deepEqual(end.audit[2].datos_nuevos,{...middle.audit[1].datos_nuevos,estado:'INACTIVO',motivo_anulacion:reason});
  for(const [op,request,result] of [['CREAR',input,original],['EDITAR',edit,revised],['ANULAR',cancel,{ok:true}]]){
    const receipt=await one('select resultado from temo.solicitudes_financieras where id_usuario=$1 and operacion=$2 and id_solicitud=$3',
      [actor.id,op+'_TRANSFERENCIA',request.requestId]);
    assert.deepEqual(receipt.resultado,JSON.parse(JSON.stringify(result)));
  }
};
