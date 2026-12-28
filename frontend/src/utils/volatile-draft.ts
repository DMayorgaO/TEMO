// Volatile recovery only: no financial drafts in localStorage/sessionStorage.
// A different login or explicit logout discards the retained customer's data.
export class VolatileDraft<T> {
  private entry: { owner: string; scope: string; at: number; value: T } | null = null;
  private readonly lifetimeMs: number;
  private readonly now: () => number;
  constructor(lifetimeMs = 2 * 60 * 60 * 1000, now = () => Date.now()) { this.lifetimeMs = lifetimeMs; this.now = now; }
  save(owner: string, scope: string, value: T) { this.entry = { owner, scope, at: this.now(), value: structuredClone(value) }; }
  read(owner: string, scope: string): T | null {
    const entry = this.entry;
    if (!entry) return null;
    if (this.now() - entry.at >= this.lifetimeMs || this.now() < entry.at) { this.clear(); return null; }
    return entry.owner === owner && entry.scope === scope ? structuredClone(entry.value) : null;
  }
  retainOwner(owner: string) { if (this.entry && this.entry.owner !== owner) this.clear(); }
  clearMatching(owner: string, scope: string, matches: (value: T) => boolean) {
    const entry = this.entry;
    if (entry && entry.owner === owner && entry.scope === scope && matches(entry.value)) this.clear();
  }
  clear() { this.entry = null; }
}
