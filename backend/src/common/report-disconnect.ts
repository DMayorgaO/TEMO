import { HttpException } from '@nestjs/common';
import type { ServerResponse } from 'node:http';

// Request identity, never the user/session, determines which read can be stopped.
const signals = new WeakMap<object, AbortSignal>();

export function reportSignal(request: object) {
  return signals.get(request);
}

export function assertReportConnected(signal?: AbortSignal) {
  if (signal?.aborted) throw new HttpException('Consulta interrumpida.', 499);
}

export function watchReport(request: object, response: ServerResponse) {
  const controller = new AbortController();
  const close = () => {
    if (!response.writableFinished) controller.abort();
  };
  signals.set(request, controller.signal);
  response.once('close', close);
  if (response.destroyed) close();
  return {
    cancel: close,
    cleanup: () => {
      response.off('close', close);
      signals.delete(request);
    },
  };
}
