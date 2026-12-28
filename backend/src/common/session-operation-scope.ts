import { AsyncLocalStorage } from 'node:async_hooks';
import { UnauthorizedException } from '@nestjs/common';

// One private scope per HTTP request. Never derive the deadline from body,
// headers, query parameters or frontend clocks; only verified token claims.
const scopes = new AsyncLocalStorage<{ expiresAt?: number }>();

export function runSessionOperationScope<T>(work: () => T): T {
  return scopes.run({}, work);
}

export function bindVerifiedSessionExpiry(expiresAt: number): void {
  const scope = scopes.getStore();
  if (!scope) return; // Internal jobs and direct service tests have no HTTP session.
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= 0) throw new UnauthorizedException('La sesion no es valida.');
  scope.expiresAt = scope.expiresAt === undefined ? expiresAt : Math.min(scope.expiresAt, expiresAt);
}

export function assertSessionOperationActive(): void {
  const expiresAt = scopes.getStore()?.expiresAt;
  if (expiresAt !== undefined && expiresAt <= Math.floor(Date.now() / 1000)) {
    throw new UnauthorizedException('La sesion vencio antes de confirmar la operacion. Inicie sesion nuevamente.');
  }
}
