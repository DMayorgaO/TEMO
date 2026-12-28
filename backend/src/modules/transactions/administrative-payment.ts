import {ConflictException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {PoolClient} from 'pg';
import {z} from 'zod';
import {financialRequest} from '../../common/financial-request';
import {AuthenticatedUser} from '../auth/auth.service';

const uuid=z.string().uuid().transform(x=>x.toLowerCase());
export const administrativePayment=z.object({
  scope:z.literal('ADMINISTRACION'),requestId:uuid,confirmed:z.literal(true),
  method:z.enum(['EFECTIVO','DEPOSITO']),currency:z.enum(['NIO','USD']),
  reference:z.string().trim().min(1).max(80).regex(/^[^\x00-\x1f]+$/).optional(),
  items:z.array(z.object({
    id:uuid,transaction:uuid,shift:uuid,
    balance:z.string().regex(/^\d{1,12}(?:\.\d{1,4})?$/),
    modified:z.string().datetime({offset:true}),
  }).strict()).min(1).max(50)
}).strict().refine(x=>new Set(x.items.map(i=>i.id)).size===x.items.length)
  .refine(x=>x.method==='DEPOSITO'||!x.reference);

export type AdministrativePayment=z.infer<typeof administrativePayment>;

export function settleAdministrative(client:PoolClient,input:AdministrativePayment,user:AuthenticatedUser){
  return financialRequest(client,{actor:user,operation:'LIQUIDAR_PENDIENTES',requestId:input.requestId,
    payload:input,roles:['JEFA']},async()=>{
    const batch=randomUUID();
    const selected=await client.query(`select p.id_pendiente,p.id_transaccion,p.id_moneda,p.estado,
      p.saldo_pendiente::text balance,t.id_sucursal
      from jsonb_to_recordset($1::jsonb) i(id uuid,transaction uuid,shift uuid,balance numeric,modified timestamptz)
      join temo.pagos_pendientes p on p.id_pendiente=i.id and p.id_transaccion=i.transaction
      join temo.transacciones t on t.id_transaccion=p.id_transaccion and t.id_turno=i.shift
      join temo.turnos s on s.id_turno=t.id_turno and s.id_sucursal=t.id_sucursal
      join temo.monedas m on m.id_moneda=p.id_moneda
      where s.estado='CERRADO' and t.estado<>'ANULADA' and p.tipo='POR_COBRAR' and m.codigo=$2
        and p.estado in ('PENDIENTE','ABONADO','VENCIDO') and p.saldo_pendiente>0
        and p.saldo_pendiente=i.balance and date_trunc('milliseconds',p.fecha_modificacion)=date_trunc('milliseconds',i.modified)
      order by p.id_pendiente for update of p for share of s,t`,[JSON.stringify(input.items),input.currency]);
    if(selected.rowCount!==input.items.length||new Set(selected.rows.map(p=>p.id_sucursal)).size!==1)
      throw new ConflictException('Revise la selección. Solo se admiten saldos vigentes por cobrar de turnos cerrados, misma sucursal y moneda.');
    const ids=selected.rows.map(p=>p.id_pendiente as string);
    const note=input.method==='EFECTIVO'?'Cobro administrativo en efectivo fuera de caja':'Depósito administrativo fuera de caja';
    const payments=await client.query(`insert into temo.abonos_pendientes
      (id_pendiente,id_transaccion,id_moneda,monto,id_usuario_creacion,observaciones,id_lote_liquidacion)
      select id_pendiente,id_transaccion,id_moneda,saldo_pendiente,$2,$3,$4
      from temo.pagos_pendientes where id_pendiente=any($1::uuid[]) returning id_abono`,
      [ids,user.id,note,batch]);
    await client.query(`insert into temo.historial_pendientes(id_pendiente,estado_anterior,estado_nuevo,id_usuario,motivo)
      select id_pendiente,estado,'PAGADO',$2,$3 from temo.pagos_pendientes where id_pendiente=any($1::uuid[])`,[ids,user.id,note]);
    await client.query("update temo.pagos_pendientes set estado='PAGADO',saldo_pendiente=0,fecha_modificacion=clock_timestamp() where id_pendiente=any($1::uuid[])",[ids]);
    const result={ids,estado:'PAGADO',method:input.method,batch,paymentIds:payments.rows.map(r=>r.id_abono as string)};
    await client.query(`insert into temo.bitacora(id_usuario,accion,tabla,id_registro,datos_anteriores,datos_nuevos)
      values($1,'ACTUALIZAR','pagos_pendientes',$2,$3::jsonb,$4::jsonb)`,[user.id,ids[0],JSON.stringify({pendientes:selected.rows}),
      JSON.stringify({...result,scope:input.scope,currency:input.currency,reference:input.reference,requestId:input.requestId})]);
    return result;
  },async result=>{
    const found=await client.query(`select ap.id_abono from temo.abonos_pendientes ap join temo.pagos_pendientes p using(id_pendiente)
      where ap.id_lote_liquidacion=$1 and ap.id_usuario_creacion=$2 and ap.id_turno_aplicacion is null
      and p.estado='PAGADO' and ap.id_abono=any($3::uuid[]) for share of ap,p`,[result.batch,user.id,result.paymentIds]);
    if(found.rowCount!==input.items.length)throw new ConflictException('La liquidación cambió. Revise los pendientes.');
  });
}

