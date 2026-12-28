import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { requireTransactionReader } from '../../common/read-query';
import { AuthenticatedUser } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import { transactionTableSchema } from './transaction-table.query';

const columns = ['id','fecha_creacion','contraparte','entidad','movimiento','monto_original','estado','cajero'] as const;
const text = z.string().max(200).optional();
const schema = transactionTableSchema.pick({
  limit:true, offset:true, search:true, currency:true, direction:true,
  startDate:true, endDate:true, startTime:true, endTime:true,
}).extend({
  sort:z.enum(columns).default('fecha_creacion'), paid:z.enum(['true','false']).default('true'),
  day:transactionTableSchema.shape.startDate,
  id:text, fecha_creacion:text, contraparte:text, entidad:text, movimiento:text,
  monto_original:text, estado:text, cajero:text,
  ids:z.string().max(1850).transform(v=>v.split(',')).pipe(z.array(z.string().uuid()).min(1).max(50)).optional(),
}).strict();

export async function readPendingPage(db:DatabaseService,user:AuthenticatedUser,query:unknown,signal?:AbortSignal) {
  requireTransactionReader(user);
  const parsed=schema.safeParse(query);
  if(!parsed.success)throw new BadRequestException('Filtros de pendientes inválidos.');
  const q=parsed.data;
  const args:unknown[]=[user.roleCode,user.id];
  const bind=(value:unknown)=>'$'+args.push(value);
  const conditions:string[]=[];
  const local="(fecha_creacion at time zone 'America/Managua')";
  if(q.day)conditions.push(local+'::date='+bind(q.day)+"::date and estado <> 'CANCELADO'");
  if(q.paid==='false')conditions.push("estado not in ('PAGADO','CANCELADO')");
  if(q.currency)conditions.push('moneda='+bind(q.currency));
  if(q.ids)conditions.push('database_id=any('+bind(q.ids)+'::uuid[])');
  for(const [key,op] of [['startDate','>='],['endDate','<='],['startTime','>='],['endTime','<=']] as const){
    if(q[key])conditions.push(key.endsWith('Date')?local+'::date'+op+bind(q[key])+'::date':
      "to_char("+local+",'HH24:MI')"+op+bind(q[key]));
  }
  const match=(expr:string,value:string)=>{
    const normalized=value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    if(normalized)conditions.push(`strpos(lower(regexp_replace(normalize((${expr})::text,NFD),'[̀-ͯ]','','g')),${bind(normalized)})>0`);
  };
  const dateText=`concat_ws(' ',to_char(fecha_creacion at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),to_char(${local},'DD/MM/YYYY HH24:MI'))`;
  for(const key of columns)if(q[key])match(key==='cajero'?"concat_ws(' ',cajero,sucursal)":key==='fecha_creacion'?dateText:key,q[key]);
  if(q.search)match(`concat_ws(' ',database_id,id,transaction_database_id,shift_database_id,transaction_id,tipo,estado,
    monto_original,saldo_pendiente,${dateText},fecha_modificacion,contraparte,moneda,entidad,codigo_movimiento,movimiento,cajero,sucursal,estado_turno)`,q.search);
  const sort=['monto_original','fecha_creacion'].includes(q.sort)?q.sort:'lower('+q.sort+'::text)';
  const summary=(type:string)=>`json_build_object('count',count(*) filter(where tipo='${type}' and abierto)::int,
    'NIO',coalesce(sum(saldo_pendiente) filter(where tipo='${type}' and abierto and moneda='NIO'),0),
    'USD',coalesce(sum(saldo_pendiente) filter(where tipo='${type}' and abierto and moneda='USD'),0))`;
  const sql=`with base as (${pendingSource}), filtered as materialized (
    select *,estado not in ('PAGADO','CANCELADO') as abierto from base ${conditions.length?'where '+conditions.join(' and '):''}
  ), page as (
    select * from filtered order by ${sort} ${q.direction},database_id limit ${bind(q.limit)} offset ${bind(q.offset)}
  )
  select count(*)::int as total,
    json_build_object('POR_COBRAR',${summary('POR_COBRAR')},'POR_PAGAR',${summary('POR_PAGAR')}) as summary,
    (select coalesce(jsonb_agg((to_jsonb(p)-'abierto') || jsonb_build_object('monto_original',monto_original::text,
      'saldo_pendiente',saldo_pendiente::text) order by ${sort} ${q.direction},database_id),'[]'::jsonb) from page p) as rows
  from filtered`;
  return (await db.query(sql,args,signal)).rows[0];
}


export const pendingSource = `select
         pp.id_pendiente as database_id,
         concat('PEN-', lpad(pp.codigo_pendiente::text, 6, '0')) as id,
         t.id_transaccion as transaction_database_id,
         t.id_turno as shift_database_id,
         concat(
           'TRA-',
           lpad(g.codigo_operacion::text, 6, '0'),
           '-',
           lpad(t.orden_grupo::text, 2, '0')
         ) as transaction_id,
         pp.tipo,
         pp.estado,
         pp.monto_original,
         pp.saldo_pendiente,
         pp.fecha_creacion,
         pp.fecha_modificacion,
         cp.nombre as contraparte,
         m.codigo as moneda,
         eb.codigo as entidad,
         cm.codigo_operativo as codigo_movimiento,
         cm.nombre_operativo as movimiento,
         u.nombre_completo as cajero,
         s.nombre as sucursal,
         tu.estado as estado_turno
       from temo.pagos_pendientes pp
       join temo.transacciones t on t.id_transaccion = pp.id_transaccion
       join temo.grupos_transacciones g
         on g.id_grupo_transacciones = t.id_grupo_transacciones
       join temo.turnos tu on tu.id_turno = t.id_turno
       join temo.contrapartes cp on cp.id_contraparte = pp.id_contraparte
       join temo.monedas m on m.id_moneda = pp.id_moneda
       join temo.cuentas_movimientos cm
         on cm.id_cuenta_movimiento = t.id_cuenta_movimiento
       join temo.cuentas_bancarias cb on cb.id_cuenta = cm.id_cuenta
       join temo.entidades_bancarias eb on eb.id_entidad = cb.id_entidad
       join temo.usuarios u on u.id_usuario = t.id_cajero
       join temo.sucursales s on s.id_sucursal = t.id_sucursal
       where t.estado <> 'ANULADA'
         and (
           $1 = 'JEFA'
           or ($1='CAJERO' and t.id_cajero=$2::uuid and tu.estado='EN_REVISION')
           or exists (
             select 1
             from temo.turnos active_shift
             where active_shift.id_cajero = $2::uuid
               and active_shift.estado in ('ABIERTO', 'PENDIENTE_APROBACION')
               and active_shift.id_sucursal = t.id_sucursal
               and (active_shift.fecha_apertura at time zone 'America/Managua')::date = (tu.fecha_apertura at time zone 'America/Managua')::date
           )
         )`;
