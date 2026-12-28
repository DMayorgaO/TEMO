import {paymentSelection,paymentSnapshot,verifyPayment} from './payment-draft';
import { BadRequestException, Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import type { EditAuthorization } from './batch-draft-protection';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service';
import type { AuthenticatedUser } from '../auth/auth.service';
import { BatchDraftStore } from './batch-draft-store';

const command = z.discriminatedUnion('action',[
  z.strictObject({action:z.literal('load'),shiftId:z.uuid(),requestId:z.uuid().optional()}),
  z.strictObject({action:z.literal('save'),input:z.unknown()}),
  z.strictObject({action:z.literal('discard'),input:z.unknown()}),
]);

@Injectable()
export class BatchDraftGateway implements OnModuleDestroy {
  private readonly store?: BatchDraftStore;
  private readonly transfers?: BatchDraftStore;
  private timer?: NodeJS.Timeout;
  private running=false;

  private readonly key?:Buffer;
  constructor(private readonly db: DatabaseService, config: ConfigService) {
    const key=config.get<string>('BATCH_DRAFT_KEY');
    if (!key) return;
    if (!/^[a-f0-9]{64}$/.test(key) || [config.get('AUTH_SECRET'),config.get('MFA_ENCRYPTION_KEY')].includes(key))
      throw new Error('Clave de borradores inválida.');
    this.key=Buffer.from(key,'hex');
    this.store=new BatchDraftStore(db,Buffer.from(key,'hex'));
    this.transfers=new BatchDraftStore(db,Buffer.from(key,'hex'),true);
    this.timer=setInterval(()=>void this.cleanup(),60000);
    this.timer.unref();
  }

  private async cleanup() {
    if(this.running || !this.store)return;
    this.running=true;
    try { await this.store.purge(); }
    catch { Logger.warn('No se completó la limpieza de borradores.','BatchDraft'); }
    finally { this.running=false; }
  }

  onModuleDestroy(){clearInterval(this.timer);}

  async payment(actor:AuthenticatedUser,raw:unknown){
    if(!this.key)throw new ServiceUnavailableException('Recuperación no disponible.');
    try{
      const {selection,action,input}=z.strictObject({selection:paymentSelection,action:z.enum(['load','save','discard']),input:z.unknown().optional()}).parse(raw);
      const ids=selection.rows.map(r=>r.id);
      const scope=action==='load'?await this.db.transaction(c=>paymentSnapshot(c,actor,ids,selection.method,selection)):
        z.object({shiftId:z.uuid(),version:z.string().regex(/^[a-f0-9]{64}$/)}).parse(input);
      const {shiftId,version}=scope;
      const store=new BatchDraftStore(this.db,this.key,false,{id:ids[0],version,kind:'PAY:'+version,
        payment:selection.method==='INDIVIDUAL'?'LIQUIDAR_PENDIENTE':'LIQUIDAR_PENDIENTES',
        authorize:(c,a,shift)=>verifyPayment(c,a,ids,selection.method,shift,version)});
      if(action==='load')return {shiftId,version,...(await store.load(actor,shiftId)??{status:'empty'})};
      const {version:_,...data}=z.strictObject({shiftId:z.uuid(),version:z.string(),requestId:z.uuid(),revision:z.uuid().nullable(),draft:z.unknown().optional()}).parse(input);
      if(action==='save')return await store.save(actor,data);
      await store.discard(actor,data);
      return {status:'discarded'};
    }catch(error){
      if(error instanceof z.ZodError)throw new BadRequestException('Borrador de liquidación no válido.');
      throw error;
    }
  }

  async handle(actor:AuthenticatedUser,raw:unknown,transfer=false,authorize?:EditAuthorization){
    let store=transfer?this.transfers:this.store;
    if(!store)throw new ServiceUnavailableException('Recuperación no disponible.');
    try {
      if(authorize){
        const {id,version,command:body}=z.strictObject({id:z.uuid().toLowerCase(),version:z.string().regex(/^(0|[1-9][0-9]{0,18})$/),command}).parse(raw);
        const kind='EDIT:'+createHash('sha256').update(JSON.stringify([transfer,id,version])).digest('hex');
        store=new BatchDraftStore(this.db,this.key!,transfer,{kind,id,version,authorize});
        raw=body;
      }
      const cmd=command.parse(raw);
      if(cmd.action==='load')return (await store.load(actor,cmd.shiftId,cmd.requestId))??{status:'empty'};
      if(cmd.action==='save')return await store.save(actor,cmd.input);
      await store.discard(actor,cmd.input);
      return {status:'discarded'};
    } catch(error){
      if(error instanceof z.ZodError)throw new BadRequestException('Borrador no válido.');
      throw error;
    }
  }
}
