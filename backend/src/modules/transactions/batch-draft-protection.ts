import { draftBinding } from '../auth/recovery-drafts';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { AuthenticatedUser } from '../auth/auth.service';
import { validateFinancialActor } from '../../common/financial-request';
import { assertShiftNotSubmitted } from '../../common/shift-submission-lock';

export type EditAuthorization=(client:PoolClient,actor:AuthenticatedUser,shiftId:string,id:string,version:string)=>Promise<void>;
export type EditScope={payment?:'LIQUIDAR_PENDIENTE'|'LIQUIDAR_PENDIENTES';kind:string;id:string;version:string;authorize:EditAuthorization};
type Scope = { shiftId: string; requestId: string };
const maxBytes = 256 * 1024;
const lifetime = 2 * 60 * 60 * 1000;

// Internal primitive only. The storage adapter must supply a dedicated server key.
// The actor comes from authentication; never accept identity from the draft.
export class BatchDraftProtection {
  private readonly key: Buffer;
  constructor(key: Buffer, private readonly transfer=false,private readonly edit?:EditScope) {
    if (key.length !== 32) throw new Error('Clave de borradores inválida.');
    this.key = Buffer.from(key);
  }

  private binding(actor: AuthenticatedUser, scope: Scope) {
    return draftBinding(this.edit?.kind??(this.transfer?'TEMO:transfer:v1':'TEMO:batch:v1'), actor.id, actor.roleCode,
      actor.sessionVersion, scope.shiftId, scope.requestId);
  }

  seal(actor: AuthenticatedUser, scope: Scope, draft: object, now = Date.now()) {
    const data = Buffer.from(JSON.stringify({ issued: now, draft }));
    if (data.length > maxBytes) throw new Error('Borrador demasiado grande.');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(this.binding(actor, scope));
    return Buffer.concat([iv, cipher.update(data), cipher.final(), cipher.getAuthTag()]);
  }

  // Caller owns a READ COMMITTED transaction. Match financialRequest lock order.
  async authorize(client: PoolClient, actor: AuthenticatedUser, scope: Scope) {
    await validateFinancialActor(client, actor, this.transfer?['JEFA','TRANSFERISTA','CAJERO']:this.edit?['CAJERO','JEFA']:['CAJERO']);
    const { shiftId, requestId } = scope;
    const operation = this.edit?.payment??(this.edit?(this.transfer?'EDITAR_TRANSFERENCIA':'EDITAR_GRUPO'):this.transfer?'CREAR_TRANSFERENCIA':'CREAR_TRANSACCIONES');
    await client.query('select pg_advisory_xact_lock(hashtextextended($1,741260826))',
      [[actor.id, operation, requestId.toLowerCase()].join(':')]);
    if(this.edit)await this.edit.authorize(client,actor,shiftId,this.edit.id,this.edit.version);
    else {
    const shift = await client.query(`select 1 from temo.turnos where id_turno=$1
      and (id_cajero=$2 or $3::boolean) and estado::text=any($4::text[]) for update`, [shiftId, actor.id,this.transfer&&actor.roleCode!=='CAJERO',this.transfer?['ABIERTO','PENDIENTE_APROBACION']:['ABIERTO','EN_REVISION']]);
    if (!shift.rowCount) throw new ForbiddenException('Turno no disponible.');
    await assertShiftNotSubmitted(client, shiftId, actor);
    }
    const receipt = await client.query(`select 1 from temo.solicitudes_financieras
      where id_usuario=$1 and operacion=$2 and id_solicitud=$3`, [actor.id, operation, requestId]);
    return Boolean(receipt.rowCount);
  }

  async recover(client: PoolClient, actor: AuthenticatedUser, scope: Scope, sealed: Buffer) {
    if (await this.authorize(client, actor, scope)) return { status: 'confirmed' } as const;
    return { status: 'review', draft: this.open(actor, scope, sealed) } as const;
  }

  open(actor: AuthenticatedUser, scope: Scope, sealed: Buffer) {
    try {
      if (sealed.length <= 28 || sealed.length > maxBytes + 28) throw Error();
      const decipher = createDecipheriv('aes-256-gcm', this.key, sealed.subarray(0, 12));
      decipher.setAAD(this.binding(actor, scope));
      decipher.setAuthTag(sealed.subarray(-16));
      const data = Buffer.concat([decipher.update(sealed.subarray(12, -16)), decipher.final()]);
      const { issued, draft } = JSON.parse(data.toString()) as { issued: number; draft: unknown };
      const age = Date.now() - issued;
      if (!Number.isSafeInteger(issued) || age < 0 || age >= lifetime) throw Error();
      return draft;
    } catch {
      throw new ConflictException('Borrador vencido o no disponible.');
    }
  }
}
