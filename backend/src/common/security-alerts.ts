import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';

const thresholds = {
  LOGIN_REJECTED: 10,
  EXPORT_AUTHORIZED: 5,
  EXPORT_ROWS: 5000,
  ACCESO_DENEGADO_FAILED: 1,
  ACCESO_DENEGADO_OVERLOAD: 1,
  LECTURA_SENSIBLE_FAILED: 1,
  LECTURA_SENSIBLE_OVERLOAD: 1,
} as const;
type Signal = keyof typeof thresholds;
const windowMs = 60000;
const logger = new Logger('SecurityAlert');

// Process-wide rolling minute. Each queue is bounded by its threshold.
export class SecurityAlerts {
  private readonly windows = new Map<Signal, {
    entries: { time: number; units: number }[]; total: number; next: number;
  }>();

  constructor(private readonly write: (line: string, deliveryId: string) => void | Promise<void> = line => logger.warn(line),
    private readonly clock = () => performance.now(),
    private readonly schedule = (work: () => void, delay: number) => { setTimeout(work, delay).unref(); }) {}

  private readonly pending = new Set<Signal>();
  private readonly counts = { failedAttempts: 0, recovered: 0, discarded: 0, coalesced: 0 };

  diagnostics() {
    return { ...this.counts, pending: this.pending.size };
  }

  private emit(signal: Signal, line: string) {
    if (this.pending.has(signal)) {
      this.counts.coalesced++;
      return;
    }
    this.pending.add(signal);
    const delays = [1000, 5000, 15000];
    let retries = 0;
    let deliveryId: string | undefined;
    const success = () => {
      if (retries) this.counts.recovered++;
      this.pending.delete(signal);
    };
    const failed = () => {
      this.counts.failedAttempts++;
      if (retries < delays.length) {
        try {
          this.schedule(attempt, delays[retries++]);
          return;
        } catch {
          // Diagnostics must not interrupt a completed operation.
        }
      }
      this.counts.discarded++;
      this.pending.delete(signal);
    };
    const attempt = () => {
      try {
        // Keep the delivery identity across retries without altering the v1 log.
        deliveryId ??= randomUUID();
        const result = this.write(line, deliveryId);
        if (!result || typeof result.then !== 'function') success();
        else Promise.resolve(result).then(success, failed);
      } catch {
        failed();
      }
    };
    attempt();
  }

  observe(signal: Signal, units = 1) {
    if (!Object.hasOwn(thresholds, signal) || !Number.isSafeInteger(units) || units < 1) return;
    const now = this.clock();
    const state = this.windows.get(signal) ?? { entries: [], total: 0, next: 0 };
    this.windows.set(signal, state);
    if (now < state.next) return;
    while (state.entries.length && state.entries[0].time <= now - windowMs) {
      state.total -= state.entries.shift()!.units;
    }
    state.entries.push({ time: now, units });
    state.total += units;
    if (state.total < thresholds[signal]) return;
    state.entries.length = 0;
    state.total = 0;
    state.next = now + windowMs;
    this.emit(signal, JSON.stringify({ event: 'TEMO_SECURITY_ALERT', version: 1, signal,
      at: new Date().toISOString(), threshold: thresholds[signal], windowMs }));
  }
}

export const securityAlerts = new SecurityAlerts();
