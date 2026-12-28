import { ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import type { AuthenticatedUser } from '../auth/auth.service';
import { validateFinancialActor } from '../../common/financial-request';
import { assertShiftNotSubmitted } from '../../common/shift-submission-lock';

export const paymentSelection=z.strictObject({
  method:z.enum(['INDIVIDUAL','EFECTIVO','DIGITAL','MIXTO']),
  rows:z.array(z.strictObject({id:z.uuid().toLowerCase(),balance:z.string().regex(/^\d{1,14}(?:\.\d{1,4})?$/),
    currency:z.enum(['USD','NIO']),type:z.enum(['POR_COBRAR','POR_PAGAR'])})).min(1).max(50),
}).refine(v=>(v.method!=='INDIVIDUAL'||v.rows.length===1)&&new Set(v.rows.map(r=>r.id)).size===v.rows.length);
type Selection=z.infer<typeof paymentSelection>;
function units(value:string){
  const [whole,fraction='']=value.split('.');
  return BigInt(whole+fraction.padEnd(4,'0'));
}
const stale=()=>new ConflictException('Los pendientes o el turno cambiaron. Actualice la lista antes de liquidar.');

// Also called inside the financial transaction after locking the pending rows and shift.
export async function paymentSnapshot(client:PoolClient,actor:AuthenticatedUser,ids:string[],method:Selection['method'],selection?:Selection){
  await validateFinancialActor(client,actor,['JEFA','CAJERO']);
  const single=method==='INDIVIDUAL';
  const {rows}=await client.query(`select p.id_pendiente id,p.xmin::text revision,p.id_transaccion,p.id_contraparte,
    p.saldo_pendiente balance,p.tipo as type,m.codigo as currency,t.id_turno,t.id_sucursal,
    to_char((case when $2 then tu.fecha_apertura else p.fecha_creacion end) at time zone 'America/Managua','YYYY-MM-DD') as day
    from temo.pagos_pendientes p join temo.transacciones t using(id_transaccion)
    join temo.turnos tu on tu.id_turno=t.id_turno join temo.monedas m on m.id_moneda=p.id_moneda
    where p.id_pendiente=any($1::uuid[]) and p.estado in ('PENDIENTE','ABONADO','VENCIDO') and p.saldo_pendiente>0
    order by p.fecha_creacion,p.id_pendiente for update of p`,[ids,single]);
  const first=rows[0];
  if(!first||rows.length!==ids.length||rows.some(r=>r.type!==first.type||r.currency!==first.currency||r.day!==first.day||r.id_sucursal!==first.id_sucursal))throw stale();
  const admin=actor.roleCode==='JEFA';
  const shifts=await client.query(`select id_turno from temo.turnos where estado in ('ABIERTO','PENDIENTE_APROBACION')
    and ${admin?'id_turno=$1':"id_cajero=$1 and id_sucursal=$2 and (fecha_apertura at time zone 'America/Managua')::date=$3::date"} for update`,
    admin?[first.id_turno]:[actor.id,first.id_sucursal,first.day]);
  if(shifts.rowCount!==1)throw stale();
  const shiftId:string=shifts.rows[0].id_turno;
  await assertShiftNotSubmitted(client,shiftId,actor);
  if(selection&&rows.some(r=>{
    const expected=selection.rows.find(item=>item.id===r.id);
    return !expected||expected.type!==r.type||expected.currency!==r.currency||
      units(expected.balance)!==units(String(r.balance));
  }))throw stale();
  const version=createHash('sha256').update(JSON.stringify([method,shiftId,rows])).digest('hex');
  return {shiftId,version};
}
export async function verifyPayment(client:PoolClient,actor:AuthenticatedUser,ids:string[],method:Selection['method'],shift:string,version:string){
  const now=await paymentSnapshot(client,actor,ids,method);
  if(now.version!==version||now.shiftId!==shift)throw stale();
}
