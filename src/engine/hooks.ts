/** Method wrappers on objects of this application. Installing one measures every call; removing it restores the original. */
export interface Hook { id: string; module: string; note: string; on: boolean; calls: number; rate: number; us: number; last: string }
type Fn = (...a: unknown[]) => unknown;
interface Live extends Hook { target: () => object | undefined; method: string; obj: Record<string, unknown> | null; ms: number; seen: number; seenMs: number }

const show = (v: unknown): string => typeof v === 'number' ? v.toFixed(3).replace(/\.?0+$/, '') : typeof v === 'boolean' || v == null ? String(v) : typeof v === 'string' ? `"${v}"` : `{${(v as object).constructor?.name ?? 'Object'}}`;

export class Hooks {
  private readonly items: Live[] = [];
  private at = 0;

  register(module: string, method: string, note: string, target: () => object | undefined): void {
    this.items.push({ id: `${module}.${method}`, module, method, note, target, on: false, calls: 0, rate: 0, us: 0, last: '', obj: null, ms: 0, seen: 0, seenMs: 0 });
  }

  toggle(id: string, on?: boolean): void {
    const h = this.items.find((x) => x.id === id);
    if (!h || h.on === (on ?? !h.on)) return;
    if (h.on) { delete h.obj![h.method]; h.obj = null; h.on = false; h.rate = 0; return; }
    const o = h.target() as Record<string, unknown> | undefined;
    if (!o) return;
    const original = o[h.method] as Fn;
    h.obj = o; h.on = true; h.calls = h.ms = h.seen = h.seenMs = 0;
    o[h.method] = function hooked(this: unknown, ...a: unknown[]): unknown {
      const t = performance.now();
      try { return original.apply(this, a); } finally { h.calls++; h.ms += performance.now() - t; if (h.calls % 30 === 1) h.last = a.map(show).join(', '); }
    };
  }

  clear(): void { for (const h of this.items) this.toggle(h.id, false); }

  /** Snapshot with rates since the previous one. */
  read(now: number): Hook[] {
    const dt = (now - this.at) / 1000;
    if (dt > 0.45) {
      for (const h of this.items) { const c = h.calls - h.seen; h.rate = Math.round(c / dt); h.us = c ? ((h.ms - h.seenMs) / c) * 1000 : h.us; h.seen = h.calls; h.seenMs = h.ms; }
      this.at = now;
    }
    return this.items.map(({ id, module, note, on, calls, rate, us, last }) => ({ id, module, note, on, calls, rate, us, last }));
  }
}
