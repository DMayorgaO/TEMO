-- One synthetic shift, one snapshot. No customer data or financial amounts in output.
with sh as (select id_turno,estado from temo.turnos where id_turno=$1::uuid),
tx as materialized (select t.* from temo.transacciones t join sh using(id_turno)),
groups_in_shift as (select distinct id_grupo_transacciones id from tx),
tf as materialized (select f.* from temo.transferencias f join sh using(id_turno)),
pending as (
 select p.*,coalesce(a.paid,0) paid from temo.pagos_pendientes p join tx using(id_transaccion)
 left join lateral (select sum(monto) paid from temo.abonos_pendientes a where a.id_pendiente=p.id_pendiente) a on true
),
cash as (
 select a.id_arqueo,a.monto_total,coalesce(sum(d.monto),0) counted
 from temo.arqueos a left join temo.arqueos_denominaciones d using(id_arqueo)
 where a.id_turno=$1 or a.id_grupo_transacciones in (select id from groups_in_shift)
 group by a.id_arqueo
),
-- Old lines and their reversals must cancel in the original currency and account.
lines as (
 select f.id_transferencia id,m.id_moneda currency,m.id_cuenta account,
 case m.direccion when 'ENTRA' then m.monto else -m.monto end amount
 from tf f join temo.movimientos_cuentas m using(id_transferencia)
 union all
 select f.id_transferencia,m.id_moneda,null,case m.direccion when 'ENTRA' then m.monto else -m.monto end
 from tf f join temo.movimientos_efectivo m using(id_transferencia)
 union all
 select id_transferencia,id_moneda,id_cuenta,case direccion when 'ENTRA' then -monto else monto end
 from tf where estado='ACTIVO'
),
ledger as (
 select m.id_cuenta,case m.direccion when 'ENTRA' then m.monto else -m.monto end delta
 from tx join temo.movimientos_cuentas m using(id_transaccion) where tx.estado<>'ANULADA'
 union all
 select m.id_cuenta,case m.direccion when 'ENTRA' then m.monto else -m.monto end
 from tf join temo.movimientos_cuentas m using(id_transferencia) where tf.estado='ACTIVO'
),
balances as (
 select s.id_cuenta,s.saldo_final_calculado stored,
 s.saldo_inicial + (case when e.codigo='PEX' then -1 else 1 end)*coalesce(l.delta,0) computed
 from temo.saldos_turno_cuentas s join sh using(id_turno)
 join temo.cuentas_bancarias c using(id_cuenta) join temo.entidades_bancarias e using(id_entidad)
 left join (select id_cuenta,sum(delta) delta from ledger group by id_cuenta) l using(id_cuenta)
 where sh.estado='CERRADO' and e.codigo<>'TELEDOLAR' and s.fecha_registro_cierre is not null
 and s.traspaso_base_ingresos is null and s.traspaso_base_egresos is null
),
created as (
 select id,'grupos_transacciones' kind from groups_in_shift union all select id_transferencia,'transferencias' from tf
),
receipts as (
 select g.id,'grupos_transacciones' kind,r.id_usuario,r.resultado
 from groups_in_shift g join temo.solicitudes_financieras r on r.resultado->>'groupId'=g.id::text
 where r.operacion='CREAR_TRANSACCIONES'
 union all
 select f.id_transferencia,'transferencias',r.id_usuario,r.resultado
 from tf f join temo.solicitudes_financieras r on r.resultado->>'database_id'=f.id_transferencia::text
 where r.operacion='CREAR_TRANSFERENCIA'
),
issues as (
 select 'PENDIENTE' code,id_pendiente id from pending
 where case when estado='CANCELADO' then saldo_pendiente<>0
 else saldo_pendiente<>monto_original-paid or (estado='PAGADO')<>(saldo_pendiente=0)
 or (estado='ABONADO' and paid=0) or (estado='PENDIENTE' and paid>0) end
 union all select 'ARQUEO',id_arqueo from cash where monto_total<>counted
 union all select 'TRANSFERENCIA',id from lines group by id,currency,account having sum(amount)<>0
 union all select 'SALDO_CIERRE',id_cuenta from balances where stored is distinct from computed
 union all select 'MOVIMIENTO',t.id_transaccion from tx t join temo.movimientos_cuentas m using(id_transaccion)
 where t.estado<>'ANULADA' and not m.es_reverso and (m.monto<>t.monto_original or m.id_moneda<>t.id_moneda_original)
 union all select 'MOVIMIENTO',m.id_transaccion from tx join temo.movimientos_cuentas m using(id_transaccion)
 where tx.estado<>'ANULADA' and not m.es_reverso group by m.id_transaccion having count(*)>1
 union all select 'RECIBO_DUPLICADO',id from receipts group by kind,id having count(*)>1
 union all select 'AUDITORIA',r.id from receipts r where not exists (
  select 1 from temo.bitacora b where b.tabla=r.kind and b.id_registro=r.id and b.accion='CREAR' and b.id_usuario=r.id_usuario)
 union all select 'RECIBO_GRUPO',r.id from receipts r where r.kind='grupos_transacciones' and
 (select array_agg(x->>'id' order by x->>'id') from jsonb_array_elements(case when jsonb_typeof(r.resultado->'transactions')='array' then r.resultado->'transactions' else '[]'::jsonb end) x)
 is distinct from (select array_agg(id_transaccion::text order by id_transaccion::text) from tx where id_grupo_transacciones=r.id)
)
select (select count(*)::int from tx) transactions,(select count(*)::int from tf) transfers,
 (select count(*)::int from tx t join temo.efectos_movimientos e using(id_cuenta_movimiento)
  where e.afecta_cuenta and t.estado<>'ANULADA' and not exists
  (select 1 from temo.movimientos_cuentas m where m.id_transaccion=t.id_transaccion and not m.es_reverso)) missing_by_current_catalog,
 (select count(*)::int from balances) balances,(select count(*)::int from pending) pending,
 (select count(*)::int from cash) cash,(select count(*)::int from receipts) receipts,
 (select count(*)::int from created c where not exists(select 1 from receipts r where r.kind=c.kind and r.id=c.id)) unlinked,
 coalesce((select jsonb_object_agg(code,n) from (select code,count(distinct id) n from issues group by code) counts),'{}') issues
from sh
