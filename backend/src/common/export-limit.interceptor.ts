import { CallHandler, ExecutionContext, HttpException, NestInterceptor } from '@nestjs/common';
import { defer, finalize } from 'rxjs';
import { isExportRequest, reportLimits } from './report-workload-policy';

export class ExportLimitInterceptor implements NestInterceptor {
  private readonly actors = new Map<string, { expires: number; count: number; active: number }>();

  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<{
      method: string; user?: { id: string }; route?: { path?: string }; baseUrl?: string;
    }>();
    const route = `${request.baseUrl ?? ''}${request.route?.path ?? ''}`;
    if (!request.user?.id || !isExportRequest(request.method, route)) return next.handle();
    const actorId = request.user.id;
    // Reserve only when execution starts; every subscription owns its slot.
    return defer(() => {
      const now = Date.now();
      for (const [id, state] of this.actors) if (state.expires <= now && !state.active) this.actors.delete(id);
      let state = this.actors.get(actorId);
      if (!state) {
        if (this.actors.size >= reportLimits.trackedExportActors) throw new HttpException('Exportaciones ocupadas. Intente nuevamente en un minuto.', 429);
        state = { expires: now + reportLimits.exportWindowMs, count: 0, active: 0 };
        this.actors.set(actorId, state);
      }
      if (state.expires <= now) { state.expires = now + reportLimits.exportWindowMs; state.count = 0; }
      if (state.count >= reportLimits.exportsPerWindow || state.active >= reportLimits.exportsPerActor) {
        throw new HttpException('Espere antes de solicitar otra exportacion. Puede seguir registrando transacciones.', 429);
      }
      state.count++; state.active++;
      const actor = state;
      return defer(() => next.handle()).pipe(finalize(() => { actor.active--; }));
    });
  }
}
