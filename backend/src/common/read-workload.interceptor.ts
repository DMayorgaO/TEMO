import { watchReport } from './report-disconnect';
import type { ServerResponse } from 'node:http';
import { CallHandler, ExecutionContext, HttpException, NestInterceptor } from '@nestjs/common';
import { defer, finalize, tap } from 'rxjs';
import { isReportWorkload, reportLimits } from './report-workload-policy';

export class ReadWorkloadInterceptor implements NestInterceptor {
  private readonly activeActors = new Map<string, number>();
  private active = 0;

  intercept(context: ExecutionContext, next: CallHandler) {
    const http = context.switchToHttp();
    const request = http.getRequest<{
      method: string; user?: { id: string }; baseUrl?: string; route?: { path?: string };
    }>();
    const route = `${request.baseUrl ?? ''}${request.route?.path ?? ''}`;
    if (!request.user?.id || !isReportWorkload(request.method, route)) return next.handle();
    const actor = request.user.id;

    // Bound only concurrent heavy reads, not financial writes or records per day.
    return defer(() => {
      if ((this.activeActors.get(actor) ?? 0) >= reportLimits.readsPerActor || this.active >= reportLimits.readsPerProcess) {
        http.getResponse<{ setHeader(name: string, value: string): void }>().setHeader('Retry-After','1');
        throw new HttpException('Hay consultas en curso. Espere un momento antes de actualizar este reporte. Puede seguir registrando operaciones.',429);
      }
      const response = http.getResponse<ServerResponse>();
      const watch = request.method !== 'POST' && typeof response.once === 'function' ? watchReport(request, response) : undefined;
      this.active++;
      this.activeActors.set(actor,(this.activeActors.get(actor) ?? 0)+1);
      return defer(() => next.handle()).pipe(tap({unsubscribe: () => watch?.cancel()}), finalize(() => {
        watch?.cleanup();
        this.active--;
        const remaining = (this.activeActors.get(actor) ?? 1)-1;
        if (remaining > 0) this.activeActors.set(actor,remaining);
        else this.activeActors.delete(actor);
      }));
    });
  }
}
