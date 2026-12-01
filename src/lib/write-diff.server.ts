/**
 * Database side of write-diff.ts: read what's stored for the rows we're about
 * to write, and return only the ones that changed. A per-instance memo skips
 * the read entirely when this server just wrote the same thing.
 */
import { pagedQuery } from "@/lib/paged-read";
import { changedRows, fingerprint, WriteMemo, type DiffOptions } from "./write-diff";

type Row = Record<string, unknown>;
// The admin client's types are per-table; this helper only needs select/eq/in/limit.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Untyped = { from: (table: string) => any };

const memos = new Map<string, WriteMemo>();
function memoFor(table: string) {
  let m = memos.get(table);
  if (!m) memos.set(table, (m = new WriteMemo()));
  return m;
}

export interface ChangedOptions extends DiffOptions {
  /** Columns that identify a row (the upsert's onConflict columns). */
  keys: readonly string[];
  /** Equality filters every row shares (e.g. sport + game id) — narrows the read. */
  scope?: Row;
  /** When rows differ on one key column, read with `in` on it. */
  inKey?: string;
}

/**
 * The rows that are new or changed. Unknown on any read error → returns all
 * rows, so a failed check never drops a real update.
 */
export async function onlyChanged<T extends Row>(client: unknown, table: string, rows: T[], opts: ChangedOptions): Promise<T[]> {
  if (rows.length === 0) return rows;
  const db = client as Untyped;
  const keyOf = (r: Row) => opts.keys.map((k) => String(r[k] ?? "")).join("|");
  const memo = memoFor(table);
  const ignore = [...(opts.ignore ?? []), ...(opts.heartbeat ? [opts.heartbeat.field] : [])];

  // Rows this instance just wrote unchanged need no read. Heartbeat rows still
  // go through the database check so a stale "last updated" gets refreshed.
  const unsure = rows.filter((r) => opts.heartbeat || !memo.same(`${table}:${keyOf(r)}`, fingerprint(r, ignore)));
  if (unsure.length === 0) return [];

  try {
    const columns = [...new Set([...Object.keys(unsure[0]!), ...opts.keys, ...(opts.heartbeat ? [opts.heartbeat.field] : [])])];
    const stored = new Map<string, Row>();
    const inKey = opts.inKey;
    const values = inKey ? [...new Set(unsure.map((r) => r[inKey]))] : [null];
    for (let i = 0; i < values.length; i += 300) {
      let q = db.from(table).select(columns.join(","));
      for (const [k, v] of Object.entries(opts.scope ?? {})) q = q.eq(k, v);
      if (inKey) q = q.in(inKey, values.slice(i, i + 300));
      const { data, error } = await pagedQuery(q, 5000);
      if (error) return rows;
      for (const r of (data ?? []) as Row[]) stored.set(keyOf(r), r);
    }
    const changed = changedRows(unsure, stored, keyOf, opts);
    // Rows that matched the database are now known-good for the memo.
    const changedSet = new Set(changed);
    for (const r of unsure) if (!changedSet.has(r)) memo.remember(`${table}:${keyOf(r)}`, fingerprint(r, ignore));
    return changed;
  } catch {
    return rows;
  }
}

/** Call after a successful write so the next run can skip these rows without a read. */
export function rememberWritten(table: string, rows: Row[], opts: Pick<ChangedOptions, "keys" | "ignore" | "heartbeat">) {
  const memo = memoFor(table);
  const ignore = [...(opts.ignore ?? []), ...(opts.heartbeat ? [opts.heartbeat.field] : [])];
  for (const r of rows) memo.remember(`${table}:${opts.keys.map((k) => String(r[k] ?? "")).join("|")}`, fingerprint(r, ignore));
}
