/**
 * Skip database writes that wouldn't change anything.
 *
 * Live jobs re-save the same scores, plays and grades every few seconds. Each
 * of those writes costs the database (indexes, realtime events to every
 * viewer), and on game days that load is what was freezing the app and
 * signing people out. These helpers compare what we're about to write with
 * what's already stored and keep only the rows that actually changed.
 *
 * Comparison is forgiving about storage round-trips: jsonb key order,
 * null vs missing, numbers stored as strings, and timestamp formats
 * ("…Z" vs "…+00:00") don't count as changes.
 */

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** JSON with object keys sorted at every level, so jsonb's reordering doesn't look like a change. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(normalize(value));
}

function normalize(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(normalize);
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(value as Record<string, unknown>).sort()) {
    const v = (value as Record<string, unknown>)[k];
    if (v !== undefined) out[k] = normalize(v);
  }
  return out;
}

/** Equal once stored and read back? */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === undefined) a = null;
  if (b === undefined) b = null;
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a === "number" || typeof b === "number") {
    const na = typeof a === "string" ? Number(a) : a;
    const nb = typeof b === "string" ? Number(b) : b;
    return typeof na === "number" && typeof nb === "number" && Number.isFinite(na) && na === nb;
  }
  if (typeof a === "string" && typeof b === "string") {
    if (ISO.test(a) && ISO.test(b)) {
      const ta = Date.parse(a), tb = Date.parse(b);
      return Number.isFinite(ta) && ta === tb;
    }
    return false;
  }
  if (typeof a === "object" && typeof b === "object") return stableStringify(a) === stableStringify(b);
  return false;
}

export interface DiffOptions {
  /** Fields that never count as a change (e.g. updated_at stamped with "now"). */
  ignore?: readonly string[];
  /**
   * Still rewrite an unchanged row when this stored timestamp is older than
   * maxAgeMs — keeps "last updated" fresh for health checks without saving
   * every few seconds.
   */
  heartbeat?: { field: string; maxAgeMs: number; now?: number };
}

/** Does `row` differ from what's stored? Only fields present in `row` are compared. */
export function rowChanged(row: Record<string, unknown>, stored: Record<string, unknown> | undefined, opts: DiffOptions = {}): boolean {
  if (!stored) return true;
  const ignore = new Set(opts.ignore ?? []);
  for (const [k, v] of Object.entries(row)) {
    if (ignore.has(k)) continue;
    if (!sameValue(v, stored[k])) return true;
  }
  if (opts.heartbeat) {
    const t = Date.parse(String(stored[opts.heartbeat.field] ?? ""));
    if (!Number.isFinite(t) || (opts.heartbeat.now ?? Date.now()) - t > opts.heartbeat.maxAgeMs) return true;
  }
  return false;
}

/** The rows that are new or changed compared with `stored` (keyed the same way). */
export function changedRows<T extends Record<string, unknown>>(
  rows: T[],
  stored: Map<string, Record<string, unknown>>,
  keyOf: (row: Record<string, unknown>) => string,
  opts: DiffOptions = {},
): T[] {
  return rows.filter((r) => rowChanged(r, stored.get(keyOf(r)), opts));
}

/** Fingerprint of a row for the in-memory memo (ignored fields left out). */
export function fingerprint(row: Record<string, unknown>, ignore: readonly string[] = []): string {
  const copy: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) if (!ignore.includes(k)) copy[k] = v;
  return stableStringify(copy);
}

/**
 * Remembers what this server instance last wrote, so a job running every few
 * seconds can skip unchanged rows without even reading the database. Bounded;
 * a miss just falls back to the database comparison.
 */
export class WriteMemo {
  private map = new Map<string, string>();
  private readonly cap: number;
  constructor(cap = 20_000) {
    this.cap = cap;
  }
  same(key: string, print: string): boolean {
    return this.map.get(key) === print;
  }
  remember(key: string, print: string) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, print);
    if (this.map.size > this.cap) {
      const drop = this.map.size - this.cap;
      let i = 0;
      for (const k of this.map.keys()) {
        if (i++ >= drop) break;
        this.map.delete(k);
      }
    }
  }
  forget(key: string) {
    this.map.delete(key);
  }
}
