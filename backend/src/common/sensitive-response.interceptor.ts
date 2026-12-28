import { CallHandler, ExecutionContext, NestInterceptor, UnauthorizedException } from '@nestjs/common';
import { concatMap } from 'rxjs';
import { AuthenticatedUser } from '../modules/auth/auth.service';
import { DatabaseService } from '../modules/database/database.service';
import { assertSessionOperationActive } from './session-operation-scope';
import { isSensitiveRead } from './sensitive-read-policy';

export class SensitiveResponseInterceptor implements NestInterceptor {
  constructor(private readonly db: DatabaseService) {}

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<{
      method: string; user?: AuthenticatedUser; baseUrl?: string; route?: { path?: string };
    }>();
    const route = `${request.baseUrl ?? ''}${request.route?.path ?? ''}`;
    if (!isSensitiveRead(request.method, route)) return next.handle();
    // Preserve the identity authorized at entry, not any later handler mutation.
    const actor = request.user && { id: request.user.id, role: request.user.roleCode,
      version: request.user.sessionVersion, mustChange: request.user.mustChangePassword };
    return next.handle().pipe(concatMap(async result => {
      assertSessionOperationActive();
      if (!actor || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(actor.id)
        || !['JEFA', 'CAJERO', 'TRANSFERISTA'].includes(actor.role) || actor.mustChange
        || !Number.isInteger(actor.version) || actor.version < 0 || actor.version > 2147483647) {
        throw new UnauthorizedException('La sesion ya no permite consultar estos datos. Inicie sesion nuevamente.');
      }
      // One fresh statement after the report completes. No row data or secrets
      // are loaded, and authorization is never cached between responses.
      const current = await this.db.query(`select 1 from temo.usuarios u join temo.roles r using(id_rol)
        where u.id_usuario=$1 and u.version_sesion=$2 and r.codigo=$3
          and u.estado='ACTIVO' and r.estado='ACTIVO' and not u.debe_cambiar_contrasena
          and (r.codigo<>'JEFA' or exists(select 1 from temo.usuario_mfa mfa where mfa.id_usuario=u.id_usuario))`,
      [actor.id, actor.version, actor.role]);
      assertSessionOperationActive();
      if (current.rowCount !== 1) {
        throw new UnauthorizedException('La sesion o el acceso cambio durante la consulta. Inicie sesion nuevamente.');
      }
      return result;
    }));
  }
}
