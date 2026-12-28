import { ConflictException, HttpException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DatabaseService } from '../database/database.service';
import type { AuthenticatedUser } from '../auth/auth.service';
import { validateFinancialActor } from '../../common/financial-request';
import { BatchDraftProtection, type EditScope } from './batch-draft-protection';

const uuid = z.string().uuid().toLowerCase();
const scopeSchema = z.strictObject({ shiftId: uuid, requestId: uuid });
const pile = z.strictObject({ groups: z.string().regex(/^\d{0,8}$/), loose: z.string().regex(/^\d{0,8}$/) }).partial();
const cash = z.record(z.string().regex(/^[a-zA-Z0-9_.-]{1,40}$/), pile);
const row = z.strictObject({
  entity: z.string().max(60), movementCode: z.string().max(60), currency: z.enum(['NIO','USD']),
  amountValue: z.string().regex(/^\d{0,14}(?:\.\d{0,2})?$/),
  pendingName: z.string().max(200), description: z.string().max(1000),
  cashCountNio: cash, cashCountUsd: cash, changeCashCountNio: cash, changeCashCountUsd: cash,
  exchangeRateType: z.enum(['Compra','Venta']), changeExchangeRateType: z.enum(['Compra','Venta']),
});
const rate = z.string().regex(/^\d{1,4}(?:\.\d{1,4})?$/);
export const payload = z.strictObject({
  drafts: z.array(row).min(1).max(50), activeTabIndex: z.number().int().nonnegative(),
  cashView: z.enum(['received','change']), selectedSettlementPendingIds: z.array(uuid).max(100),
  specialExchangeRateEnabled: z.boolean(), exchangeRate: z.strictObject({ buy: rate, sell: rate }),
}).refine(v => v.activeTabIndex < v.drafts.length &&
  new Set(v.selectedSettlementPendingIds).size === v.selectedSettlementPendingIds.length);
export const paymentPayload=z.strictObject({
  cash:z.strictObject({cashCountNio:cash,cashCountUsd:cash,changeCashCountNio:cash,changeCashCountUsd:cash,
    cashView:z.enum(['received','change']),exchangeRate:z.strictObject({buy:rate,sell:rate}),
    specialExchangeRateEnabled:z.boolean(),changeExchangeRateType:z.enum(['Compra','Venta'])}).optional(),
  digital:z.strictObject({entity:z.string().max(60),movementCode:z.string().max(60),digitalAmount:z.string().max(32)}).optional(),
}).refine(v=>!!v.cash||!!v.digital);
export const groupEditPayload=z.strictObject({
  state:payload, ids:z.array(uuid).min(1).max(50), removed:z.array(uuid).max(50),anchor:uuid,
}).refine(v=>v.ids.length===v.state.drafts.length && v.ids.concat(v.removed).includes(v.anchor)
  && new Set(v.ids.concat(v.removed)).size===v.ids.length+v.removed.length);
export const transferPayload=z.strictObject({
  type:z.enum(['EFECTIVO','DIGITAL']),direction:z.enum(['INGRESO','EGRESO']),
  currency:z.enum(['NIO','USD']),accountId:z.union([uuid,z.literal('')]),
  amount:z.string().regex(/^-?\d{0,14}(?:\.\d{0,2})?$/),description:z.string().max(1000),piles:cash,
});
const conflict = () => new ConflictException('El borrador cambió o venció. Actualice antes de continuar.');

// Internal storage only. Never turn a recovered draft into an automatic financial request.
export class BatchDraftStore {
  private readonly vault: BatchDraftProtection;
  constructor(private readonly db: DatabaseService, key: Buffer, private readonly transfer=false,private readonly edit?:EditScope) {
    if(edit&&!/^(EDIT|PAY):[a-f0-9]{64}$/.test(edit.kind))throw conflict();
    this.vault = new BatchDraftProtection(key,transfer,edit);
  }

  private get kind(){return this.edit?.kind??(this.transfer?'TRANSFERENCIA':'LOTE');}
  private schema(actor:AuthenticatedUser){
    if(this.edit?.payment)return paymentPayload;
    return this.transfer?transferPayload.refine(v=>actor.roleCode!=='CAJERO'||(v.type==='EFECTIVO'&&v.direction==='EGRESO'&&!v.accountId)):this.edit?groupEditPayload:payload;
  }

  save(actor: AuthenticatedUser, raw: unknown) {
    const input = scopeSchema.extend({ revision: uuid.nullable(), draft: this.schema(actor) }).parse(raw);
    return this.db.transaction(async client => {
      if (await this.vault.authorize(client, actor, input)) return { status: 'confirmed' } as const;
      const keys = [actor.id,input.shiftId,input.requestId,actor.sessionVersion];
      await client.query('delete from temo.borradores_lote where id_usuario=$1 and id_turno=$2 and vence<=clock_timestamp()',keys.slice(0,2));
      const revision = randomUUID();
      const sealed = this.vault.seal(actor,input,{revision,draft:input.draft});
      if (input.revision === null) {
        const inserted = await client.query(`insert into temo.borradores_lote
          (id_usuario,id_turno,id_solicitud,version_sesion,revision,contenido,clase)
          values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing`,[...keys,revision,sealed,this.kind]);
        if (!inserted.rowCount) throw conflict();
      } else {
        const updated = await client.query(`update temo.borradores_lote set revision=$5,contenido=$6,actualizado=clock_timestamp()
          where id_usuario=$1 and id_turno=$2 and clase=$8 and id_solicitud=$3 and version_sesion=$4 and revision=$7
          and contenido is not null and vence>clock_timestamp()
          and actualizado<=clock_timestamp()-interval '1 second'`,[...keys,revision,sealed,input.revision,this.kind]);
        if (!updated.rowCount) {
          const current = await client.query(`select 1 from temo.borradores_lote where id_usuario=$1 and id_turno=$2 and clase=$6
            and id_solicitud=$3 and version_sesion=$4 and revision=$5 and contenido is not null and vence>clock_timestamp()`,[...keys,input.revision,this.kind]);
          if (current.rowCount) throw new HttpException('Espere antes de guardar el borrador.',429);
          throw conflict();
        }
      }
      return {status:'saved',revision} as const;
    });
  }

  load(actor: AuthenticatedUser, rawShift: string, reference?: string) {
    const shiftId = uuid.parse(rawShift);
    return this.db.transaction(async client => {
      await validateFinancialActor(client,actor,this.transfer?['JEFA','TRANSFERISTA','CAJERO']:this.edit?['CAJERO','JEFA']:['CAJERO']);
      if (reference && await this.vault.authorize(client,actor,{shiftId,requestId:uuid.parse(reference)}))
        return {status:'confirmed'} as const;
      const args = [actor.id,shiftId,actor.sessionVersion,this.kind];
      const lookup = `select id_solicitud,revision,contenido from temo.borradores_lote
        where id_usuario=$1 and id_turno=$2 and clase=$4 and version_sesion=$3 and contenido is not null and vence>clock_timestamp()`;
      const first = await client.query(lookup,args);
      if (!first.rowCount) {
        if(this.edit)await this.edit.authorize(client,actor,shiftId,this.edit.id,this.edit.version);
        return null;
      }
      const requestId: string = first.rows[0].id_solicitud;
      if (reference && requestId!==reference) throw conflict();
      const scope = {shiftId,requestId};
      if (await this.vault.authorize(client,actor,scope)) return {status:'confirmed'} as const;
      const current = (await client.query(lookup+' for update',args)).rows[0];
      if (!current || current.id_solicitud!==requestId) return null;
      const data = z.strictObject({revision:uuid,draft:this.schema(actor)}).parse(this.vault.open(actor,scope,current.contenido));
      if (data.revision!==current.revision) throw conflict();
      await client.query(`insert into temo.bitacora(id_usuario,accion,tabla,id_registro,datos_nuevos)
        values($1,'CONSULTAR','seguridad',$2,'{"evento":"RECUPERAR_BORRADOR"}'::jsonb)`,[actor.id,shiftId]);
      return {status:'review',requestId,...data} as const;
    });
  }

  discard(actor: AuthenticatedUser, raw: unknown) {
    const input = scopeSchema.extend({revision:uuid}).parse(raw);
    return this.db.transaction(async client => {
      await validateFinancialActor(client,actor,this.transfer?['JEFA','TRANSFERISTA','CAJERO']:this.edit?['CAJERO','JEFA']:['CAJERO']);
      const result = await client.query(`update temo.borradores_lote set contenido=null
        where id_usuario=$1 and id_turno=$2 and clase=$6 and id_solicitud=$3 and version_sesion=$4 and revision=$5 and contenido is not null`,
      [actor.id,input.shiftId,input.requestId,actor.sessionVersion,input.revision,this.kind]);
      if (!result.rowCount) throw conflict();
    });
  }

  async purge() {
    const result = await this.db.query(`delete from temo.borradores_lote where (id_usuario,id_solicitud) in
      (select id_usuario,id_solicitud from temo.borradores_lote where vence<=clock_timestamp()
       order by vence limit 100 for update skip locked)`);
    return result.rowCount;
  }
}
