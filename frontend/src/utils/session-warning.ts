export function sessionWarningStage(expiresAtSeconds: unknown, now = Date.now()): 'early' | 'final' | 'expired' | null {
  if (typeof expiresAtSeconds !== 'number' || !Number.isSafeInteger(expiresAtSeconds)) return null;
  const remaining = expiresAtSeconds * 1000 - now;
  return remaining <= 0 ? 'expired' : remaining <= 5 * 60_000 ? 'final' : remaining <= 15 * 60_000 ? 'early' : null;
}
