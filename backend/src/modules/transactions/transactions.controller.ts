import {administrativePayment} from './administrative-payment';
import { reportSignal } from '../../common/report-disconnect';
import { readPendingPage } from './pending-table.query';
import { BatchDraftGateway } from './batch-draft-gateway';
import { UseGuards, Optional, Header, ServiceUnavailableException } from '@nestjs/common';
import { FinancialRouteGuard } from '../../common/financial-route.guard';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UsePipes,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { AuthenticatedUser } from '../auth/auth.service';
import {
  createTransactionBatchSchema,
  payPendingBatchSchema,
  payPendingSchema,
  updateTransactionSchema,
  updateTransactionGroupSchema,
  reopenPaymentsSchema,
  voidTransactionSchema,
} from './transaction-batch.schema';
import { TransactionsService } from './transactions.service';
import { authorizedExport, parseExportSelection, requireExportRole, recordAuthorizedExport } from '../../common/export-selection';
import { readTransactionTable } from './transaction-table.query';
import { z } from 'zod';
import { RecordIdPipe } from '../../common/record-id.pipe';
import { parseTransactionQuery, requireTransactionReader } from '../../common/read-query';

@Controller('transactions')
@UseGuards(new FinancialRouteGuard('transactions'))
@UsePipes(new RecordIdPipe())
export class TransactionsController {
  constructor(
    private readonly db: DatabaseService,
    private readonly transactions: TransactionsService,
    @Optional() private readonly drafts?: BatchDraftGateway,
  ) {}

  @Post('payment-draft')
  @Header('Cache-Control','no-store')
  paymentDraft(@Body() body:unknown,@Req() request:{user:AuthenticatedUser}){
    if(!this.drafts)throw new ServiceUnavailableException();
    return this.drafts.payment(request.user,body);
  }

  @Post('edit-draft')
  @Header('Cache-Control','no-store')
  editGroupDraft(@Body() body:unknown,@Req() request:{user:AuthenticatedUser}){
    if(!this.drafts)throw new ServiceUnavailableException();
    return this.drafts.handle(request.user,body,false,this.transactions.authorizeGroupDraft.bind(this.transactions));
  }

  @Post('batch-draft')
  @Header('Cache-Control','no-store')
  batchDraft(@Body() body: unknown, @Req() request: {user:AuthenticatedUser}) {
    if (!this.drafts) throw new ServiceUnavailableException();
    return this.drafts.handle(request.user,body);
  }

  @Get('table')
  table(@Query() query: unknown, @Req() request: { user: AuthenticatedUser }) {
    return readTransactionTable(this.db, request.user, query, false, reportSignal(request));
  }

  @Post('export-filtered')
  async exportFiltered(@Body() body: unknown, @Req() request: { user: AuthenticatedUser; ip?: string }) {
    requireExportRole(request.user);
    const parsed = z.object({ format: z.enum(['EXCEL', 'PDF']), query: z.record(z.string(), z.unknown()) }).strict().safeParse(body);
    if (!parsed.success) throw new BadRequestException('La solicitud de exportacion no es valida.');
    const result = await readTransactionTable(this.db, request.user, parsed.data.query, true);
    if (result.total > 5000) throw new BadRequestException('El filtro contiene mas de 5000 registros. Ajuste el periodo para exportar un archivo completo.');
    await recordAuthorizedExport(this.db, request, 'Transacciones', parsed.data.format, result.rows.length);
    return result.rows;
  }

  @Post('export')
  async exportRows(@Body() body: unknown, @Req() request: { user: AuthenticatedUser; ip?: string }) {
    requireExportRole(request.user);
    const input = parseExportSelection(body);
    const rows = await this.list('200', '0', request, input.ids);
    return authorizedExport(this.db, request, 'Transacciones', input, rows, row => String(row.database_id));
  }

  @Post('batch')
  createBatch(
    @Body() body: unknown,
    @Req()
    request: {
      ip?: string;
      headers: { 'user-agent'?: string };
      user: AuthenticatedUser;
    },
  ) {
    const parsed = createTransactionBatchSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Los datos del grupo de transacciones no son validos.',
        errors: parsed.error.flatten(),
      });
    }
    return this.transactions.createBatch({ ...parsed.data, userId: request.user.id }, {
      actor: request.user,
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }

  @Get()
  async list(
    @Query('limit') limit = '50',
    @Query('offset') offset = '0',
    @Req() request: { user: AuthenticatedUser },
    selectedIds?: string[],
    @Query() query?: unknown,
  ) {
    requireTransactionReader(request.user);
    const paging = parseTransactionQuery(query ?? {limit,offset});
    const safeLimit = selectedIds ? Math.max(1, selectedIds.length) : paging.limit;
    const safeOffset = paging.offset;
    const result = await this.db.query(
      `select
         t.id_transaccion as database_id,
         concat(
           'TRA-',
           lpad(g.codigo_operacion::text, 6, '0'),
           '-',
           lpad(t.orden_grupo::text, 2, '0')
         ) as id,
         g.id_grupo_transacciones,
         g.codigo_operacion,
         g.version_edicion::text as edit_version,
         t.orden_grupo,
         t.fecha_transaccion,
         coalesce(tm.monto, t.monto_original) as monto,
         coalesce(mm.codigo, m.codigo) as moneda,
         coalesce(tm.direccion, ef.direccion_efectivo, 'ENTRA') as direccion,
         t.estado,
         e.codigo as entidad,
         cm.codigo_operativo as codigo_movimiento,
         cm.nombre_operativo as movimiento,
         u.nombre_completo as cajero,
         s.nombre as sucursal,
         cp.nombre as pendiente,
         pp.id_pendiente as pending_database_id,
         pp.tipo as pending_type,
         pp.estado as pending_status,
         pp.saldo_pendiente as pending_balance,
         coalesce(t.descripcion, '') as descripcion,
         coalesce(liq.liquidacion, '{}'::jsonb) as liquidacion
       from temo.transacciones t
       join temo.grupos_transacciones g
         on g.id_grupo_transacciones = t.id_grupo_transacciones
       join temo.monedas m on m.id_moneda = t.id_moneda_original
       join temo.cuentas_movimientos cm on cm.id_cuenta_movimiento = t.id_cuenta_movimiento
       join temo.efectos_movimientos ef on ef.id_cuenta_movimiento = cm.id_cuenta_movimiento
       join temo.cuentas_bancarias cb on cb.id_cuenta = cm.id_cuenta
       join temo.entidades_bancarias e on e.id_entidad = cb.id_entidad
       join temo.usuarios u on u.id_usuario = t.id_cajero
       join temo.turnos tu on tu.id_turno = t.id_turno
       join temo.sucursales s on s.id_sucursal = t.id_sucursal
       left join lateral (
         select tm_inner.direccion, tm_inner.monto, tm_inner.id_moneda
         from temo.transacciones_montos tm_inner
         where tm_inner.id_transaccion = t.id_transaccion
           and tm_inner.medio = 'EFECTIVO'
         order by tm_inner.fecha_creacion desc
         limit 1
       ) tm on true
       left join temo.monedas mm on mm.id_moneda = tm.id_moneda
       left join temo.pagos_pendientes pp
         on pp.id_transaccion = t.id_transaccion
        and pp.estado <> 'CANCELADO'
       left join temo.contrapartes cp on cp.id_contraparte = pp.id_contraparte
       left join lateral (
         select jsonb_object_agg(
           v.codigo_moneda,
           jsonb_build_object(
             'monto_recibido', v.monto_recibido,
             'monto_entregado', v.monto_entregado,
             'monto_vuelto', v.monto_vuelto,
             'monto_esperado_recibido', v.monto_esperado_recibido,
             'monto_esperado_entregado', v.monto_esperado_entregado,
             'monto_esperado_vuelto', v.monto_esperado_vuelto,
             'diferencia', v.diferencia,
             'monto_neto', v.monto_neto
           )
         ) as liquidacion
         from temo.vw_grupos_transacciones_liquidacion v
         where v.id_grupo_transacciones = t.id_grupo_transacciones
       ) liq on true
       where (
         $3 = 'JEFA'
         or (
           t.id_cajero = $4::uuid
           and tu.estado in ('ABIERTO', 'PENDIENTE_APROBACION','EN_REVISION')
         )
       )
       and ($5::uuid[] is null or t.id_transaccion = any($5::uuid[]))
       order by t.fecha_transaccion desc, t.id_transaccion desc
       limit $1 offset $2`,
      [safeLimit, safeOffset, request.user.roleCode, request.user.id, selectedIds ?? null], reportSignal(request),
    );

    return this.transactions.applyHistoricalRows(result.rows, reportSignal(request));
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() request: { user: AuthenticatedUser },
  ) {
    const parsed = updateTransactionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Los datos de la transaccion no son validos.',
        errors: parsed.error.flatten(),
      });
    }
    return this.transactions.update(id, parsed.data, request.user);
  }

  @Post(':id/void')
  voidTransaction(
    @Param('id') id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() body?: unknown,
  ) {
    const parsed=voidTransactionSchema.safeParse(body===undefined?{}:body);
    if(!parsed.success)throw new BadRequestException('La solicitud de anulacion no es valida.');
    return this.transactions.void(id, request.user,undefined,parsed.data.requestId,parsed.data.expectedVersion);
  }

  @Put(':id/group')
  updateGroup(@Param('id') id: string, @Body() body: unknown, @Req() request: { user: AuthenticatedUser }) {
    const parsed = updateTransactionGroupSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Los cambios del grupo no son validos.');
    return this.transactions.updateGroup(id, parsed.data, request.user);
  }

  @Get(':id/detail')
  detail(
    @Param('id') id: string,
    @Req() request: { user: AuthenticatedUser },
  ) {
    requireTransactionReader(request.user);
    return this.transactions.detail(id, request.user);
  }

  @Get(':id/group-detail')
  groupDetail(@Param('id') id: string, @Req() request: { user: AuthenticatedUser }) {
    requireTransactionReader(request.user);
    return this.transactions.groupDetail(id, request.user);
  }

  @Get('pending')
  pending(@Req() request: { user: AuthenticatedUser }, @Query() query?: Record<string, unknown>) {
    if (query && Object.keys(query).length) return readPendingPage(this.db,request.user,query,reportSignal(request));
    requireTransactionReader(request.user);
    return this.transactions.listPending(request.user,reportSignal(request));
  }

  @Get('pending/:id/payments')
  pendingPayments(@Param('id') id: string, @Req() request: { user: AuthenticatedUser }) {
    requireTransactionReader(request.user);
    return this.transactions.pendingPaymentDetail(id, request.user);
  }

  @Post('pending/:id/reopen-batch')
  reopenPayments(@Param('id') id: string, @Body() body: unknown, @Req() request: { user: AuthenticatedUser }) {
    const parsed = reopenPaymentsSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Seleccione la liquidacion que desea corregir.');
    return this.transactions.reopenPaymentBatch(id, parsed.data.paymentIds, request.user);
  }

  @Post('pending/:id/pay')
  payPending(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() request: { user: AuthenticatedUser },
  ) {
    const parsed = payPendingSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'El arqueo del pago pendiente no es valido.',
        errors: parsed.error.flatten(),
      });
    }
    return this.transactions.payPending(id, parsed.data, request.user);
  }

  @Post('pending/:id/reopen')
  reopenPendingPayment(
    @Param('id') id: string,
    @Req() request: { user: AuthenticatedUser },
    @Body() body?: unknown,
  ) {
    if (!z.object({}).strict().safeParse(body ?? {}).success) {
      throw new BadRequestException('La reapertura no admite campos adicionales.');
    }
    return this.transactions.reopenPendingPayment(id, request.user);
  }

  @Post('pending/pay-batch')
  payPendingBatch(
    @Body() body: unknown,
    @Req() request: { user: AuthenticatedUser },
  ) {
    const parsed = payPendingBatchSchema.or(administrativePayment).safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Los datos de la liquidacion multiple no son validos.',
        errors: parsed.error.flatten(),
      });
    }
    return this.transactions.payPendingBatch(parsed.data, request.user);
  }
}
