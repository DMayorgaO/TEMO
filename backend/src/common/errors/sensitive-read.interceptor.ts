import { CallHandler, ExecutionContext, Logger, NestInterceptor } from '@nestjs/common';
import { tap } from 'rxjs';
import { DatabaseService } from '../../modules/database/database.service';
import { DeniedAccessAudit } from './denied-access-audit';

import { isSensitiveRead } from '../sensitive-read-policy';

export class SensitiveReadInterceptor implements NestInterceptor {
  private readonly audit: DeniedAccessAudit;
  private readonly logger = new Logger(SensitiveReadInterceptor.name);

  constructor(db: DatabaseService) {
    this.audit = new DeniedAccessAudit(db, 'LECTURA_SENSIBLE');
  }

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<{
      method: string; user?: { id: string }; ip?: string; baseUrl?: string;
      route?: { path?: string }; params?: { id?: string };
    }>();
    const route = typeof request.route?.path === 'string' ? `${request.baseUrl ?? ''}${request.route.path}` : '';
    if (!request.user?.id || !isSensitiveRead(request.method, route)) return next.handle();
    const id = request.user.id;
    const method = request.method;
    return next.handle().pipe(tap({ next: () => {
      void this.audit.record(id, method, route, request.ip ?? '', request.params?.id)
        .catch(() => this.logger.warn('No se pudo persistir un evento de lectura sensible.'));
    } }));
  }
}
