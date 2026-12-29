/**
 * A small in-memory stand-in for the Supabase client, enough to run the real
 * draft engine (engine.server.ts) end to end in tests. Supports the query
 * builder calls the draft code uses, unique constraints, cascades, embedded
 * relations like `nfl_players(position)`, and optional random delays / failures
 * so races and flaky networks can be replayed.
 */
type Row = Record<string, any>;
type Filter = (r: Row) => boolean;

export interface FakeOptions {
  /** Max random delay (ms) before each request settles; shuffles concurrent requests. */
  jitterMs?: number;
  /** Chance (0–1) a write fails with an error, like a dropped request. */
  failRate?: number;
  /** Only fail writes to these tables (default: all). */
  failTables?: string[];
  /** Fixed delay (ms) per request, to time how many trips happen one after another. */
  fixedMs?: number;
  /** Seed for jitter / failures. */
  seed?: number;
}

const UNIQUE: Record<string, string[][]> = {
  roster_spots: [["league_id", "player_id"]],
  draft_picks_v2: [["draft_id", "overall_pick"]],
  draft_queues: [["team_id", "player_id"]],
  teams_v2: [["league_id", "draft_slot"]],
  notification_log: [["dedupe_key"]],
  // drizzle 0257_drafts_one_per_league
  drafts: [["league_id"]],
};
/** Cascading deletes: parent table → [child table, fk column]. */
const CASCADE: Record<string, Array<[string, string]>> = {
  drafts: [["draft_picks_v2", "draft_id"]],
};
/** Embedded relation → foreign key on the row. */
const RELATION_FK: Record<string, string> = { nfl_players: "player_id", teams_v2: "team_id", leagues: "league_id" };

let uid = 0;
const newId = () => `00000000-0000-4000-8000-${String(++uid).padStart(12, "0")}`;

export class FakeDb {
  tables: Record<string, Row[]> = {};
  unique: Record<string, string[][]> = { ...UNIQUE };
  opts: FakeOptions;
  private rand: () => number;
  calls = 0;
  failures = 0;
  constructor(opts: FakeOptions = {}) {
    this.opts = opts;
    let s = (opts.seed ?? 1) >>> 0;
    this.rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  }
  t(name: string) { return (this.tables[name] ??= []); }
  seed(name: string, rows: Row[]) { for (const r of rows) this.t(name).push({ id: newId(), ...r }); }
  from(table: string) { return new Query(this, table); }
  rpc() { return Promise.resolve({ data: null, error: null }); }
  channel() { return { on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }; }
  async settle() {
    this.calls++;
    if (this.opts.fixedMs) { await new Promise((r) => setTimeout(r, this.opts.fixedMs)); return; }
    const j = this.opts.jitterMs ?? 0;
    if (j > 0) await new Promise((r) => setTimeout(r, Math.floor(this.rand() * j)));
    else await Promise.resolve();
  }
  shouldFail(table: string) {
    const rate = this.opts.failRate ?? 0;
    if (!rate) return false;
    if (this.opts.failTables && !this.opts.failTables.includes(table)) return false;
    if (this.rand() < rate) { this.failures++; return true; }
    return false;
  }
  violates(table: string, row: Row, ignore?: Row) {
    for (const cols of this.unique[table] ?? []) {
      if (cols.some((c) => row[c] == null)) continue;
      if (this.t(table).some((r) => r !== ignore && cols.every((c) => r[c] === row[c]))) return cols.join(",");
    }
    return null;
  }
  remove(table: string, rows: Row[]) {
    const set = new Set(rows);
    this.tables[table] = this.t(table).filter((r) => !set.has(r));
    for (const [child, fk] of CASCADE[table] ?? []) {
      const ids = new Set(rows.map((r) => r.id));
      this.remove(child, this.t(child).filter((c) => ids.has(c[fk])));
    }
  }
}

function parseVal(v: string): any {
  if (v === "null") return null;
  if (v === "true") return true;
  if (v === "false") return false;
  return v;
}
const cmp = (a: any, b: any) => {
  if (a == null || b == null) return NaN;
  const na = Number(a), nb = Number(b);
  if (typeof a === "number" || (!Number.isNaN(na) && !Number.isNaN(nb) && String(a).trim() !== "" && !/^\d{4}-/.test(String(a)))) return na - nb;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
};
function opFilter(col: string, op: string, val: any): Filter {
  switch (op) {
    case "eq": return (r) => r[col] === val || (r[col] != null && val != null && String(r[col]) === String(val));
    case "neq": return (r) => String(r[col]) !== String(val);
    case "is": return (r) => (val === null ? r[col] == null : r[col] === val);
    case "lt": return (r) => cmp(r[col], val) < 0;
    case "lte": return (r) => cmp(r[col], val) <= 0;
    case "gt": return (r) => cmp(r[col], val) > 0;
    case "gte": return (r) => cmp(r[col], val) >= 0;
    case "in": {
      const list = Array.isArray(val) ? val : String(val).replace(/^\(|\)$/g, "").split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
      return (r) => list.map(String).includes(String(r[col]));
    }
    case "ilike": {
      const re = new RegExp(`^${String(val).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[%*]/g, ".*")}$`, "i");
      return (r) => re.test(String(r[col] ?? ""));
    }
    default: throw new Error(`fake-supabase: op ${op}`);
  }
}
function parseOr(expr: string): Filter {
  const parts: string[] = [];
  let depth = 0, cur = "";
  for (const ch of expr) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
  }
  if (cur) parts.push(cur);
  const fs = parts.map((p) => {
    const m = /^and\((.*)\)$/.exec(p);
    if (m) { const inner = m[1]!.split(",").map((x) => parseOr(x)); return (r: Row) => inner.every((f) => f(r)); }
    const [col, op, ...rest] = p.split(".");
    const raw = rest.join(".");
    if (op === "not") { const [op2, ...v] = raw.split("."); const f = opFilter(col!, op2!, parseVal(v.join("."))); return (r: Row) => !f(r); }
    return opFilter(col!, op!, parseVal(raw));
  });
  return (r) => fs.some((f) => f(r));
}

/** Split a select list at top-level commas. */
function selectParts(sel: string) {
  const out: string[] = [];
  let depth = 0, cur = "";
  for (const ch of sel.replace(/\s+/g, " ")) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

class Query implements PromiseLike<any> {
  private filters: Filter[] = [];
  private action: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: any = null;
  private sel = "*";
  private returning = false;
  private head = false;
  private count = false;
  private orders: Array<{ col: string; asc: boolean; nullsFirst: boolean }> = [];
  private lim: number | null = null;
  private off = 0;
  private want: "one" | "maybe" | null = null;
  private onConflict: string | null = null;
  private ignoreDup = false;
  constructor(private db: FakeDb, private table: string) {}

  select(cols = "*", o?: { count?: string; head?: boolean }) {
    if (this.action === "select") this.sel = cols; else { this.returning = true; this.sel = cols; }
    if (o?.count) this.count = true;
    if (o?.head) this.head = true;
    return this;
  }
  insert(rows: Row | Row[]) { this.action = "insert"; this.payload = Array.isArray(rows) ? rows : [rows]; return this; }
  upsert(rows: Row | Row[], o?: { onConflict?: string; ignoreDuplicates?: boolean }) { this.action = "upsert"; this.payload = Array.isArray(rows) ? rows : [rows]; this.onConflict = o?.onConflict ?? null; this.ignoreDup = Boolean(o?.ignoreDuplicates); return this; }
  update(vals: Row) { this.action = "update"; this.payload = vals; return this; }
  delete() { this.action = "delete"; return this; }
  eq(c: string, v: any) { this.filters.push(opFilter(c, "eq", v)); return this; }
  neq(c: string, v: any) { this.filters.push(opFilter(c, "neq", v)); return this; }
  is(c: string, v: any) { this.filters.push(opFilter(c, "is", v)); return this; }
  lt(c: string, v: any) { this.filters.push(opFilter(c, "lt", v)); return this; }
  lte(c: string, v: any) { this.filters.push(opFilter(c, "lte", v)); return this; }
  gt(c: string, v: any) { this.filters.push(opFilter(c, "gt", v)); return this; }
  gte(c: string, v: any) { this.filters.push(opFilter(c, "gte", v)); return this; }
  in(c: string, v: any[]) { this.filters.push(opFilter(c, "in", v)); return this; }
  like(c: string, pat: string) { const re = new RegExp(`^${pat.replace(/%/g, ".*")}$`); this.filters.push((r) => re.test(String(r[c] ?? ""))); return this; }
  ilike(c: string, pat: string) { const re = new RegExp(`^${pat.replace(/%/g, ".*")}$`, "i"); this.filters.push((r) => re.test(String(r[c] ?? ""))); return this; }
  not(c: string, op: string, v: any) { const f = opFilter(c, op, v); this.filters.push((r) => !f(r)); return this; }
  or(expr: string) { this.filters.push(parseOr(expr)); return this; }
  match(o: Row) { for (const [k, v] of Object.entries(o)) this.eq(k, v); return this; }
  order(col: string, o?: { ascending?: boolean; nullsFirst?: boolean }) { this.orders.push({ col, asc: o?.ascending !== false, nullsFirst: Boolean(o?.nullsFirst) }); return this; }
  limit(n: number) { this.lim = n; return this; }
  range(a: number, b: number) { this.off = a; this.lim = b - a + 1; return this; }
  maybeSingle() { this.want = "maybe"; return this; }
  single() { this.want = "one"; return this; }
  then<A, B>(ok?: ((v: any) => A | PromiseLike<A>) | null, bad?: ((e: any) => B | PromiseLike<B>) | null) {
    return this.run().then(ok, bad);
  }

  private project(r: Row) {
    if (this.sel.trim() === "*") return { ...r };
    const out: Row = {};
    for (const part of selectParts(this.sel)) {
      const rel = /^(\w+)(?:!\w+)?\((.*)\)$/.exec(part);
      if (rel) {
        const [, table, inner] = rel;
        const fk = RELATION_FK[table!] ?? `${table}_id`;
        const target = this.db.t(table!).find((x) => x.id === r[fk]);
        out[table!] = target ? Object.fromEntries(selectParts(inner!).map((c) => [c, target[c] ?? null])) : null;
        continue;
      }
      const alias = /^(\w+):(\w+)$/.exec(part);
      if (alias) { out[alias[1]!] = r[alias[2]!] ?? null; continue; }
      if (part.includes("->")) continue;
      out[part] = r[part] ?? null;
    }
    return out;
  }

  private async run(): Promise<any> {
    await this.db.settle();
    const rows = this.db.t(this.table);
    const writes = this.action !== "select";
    if (writes && this.db.shouldFail(this.table)) return { data: null, error: { message: "network error (fake)" }, count: null };
    const matched = () => rows.filter((r) => this.filters.every((f) => f(r)));
    const finish = (list: Row[]) => {
      let out = [...list];
      for (const o of [...this.orders].reverse()) {
        out.sort((a, b) => {
          const x = a[o.col], y = b[o.col];
          if (x == null && y == null) return 0;
          if (x == null) return o.nullsFirst ? -1 : 1;
          if (y == null) return o.nullsFirst ? 1 : -1;
          const c = cmp(x, y);
          return o.asc ? c : -c;
        });
      }
      const total = out.length;
      if (this.off) out = out.slice(this.off);
      if (this.lim != null) out = out.slice(0, this.lim);
      const data = out.map((r) => this.project(r));
      if (this.head) return { data: null, error: null, count: total };
      if (this.want) {
        if (data.length > 1) return { data: null, error: { message: "JSON object requested, multiple (or no) rows returned", code: "PGRST116" }, count: null };
        if (!data.length) return this.want === "one" ? { data: null, error: { message: "no rows", code: "PGRST116" }, count: null } : { data: null, error: null, count: null };
        return { data: data[0], error: null, count: this.count ? total : null };
      }
      return { data, error: null, count: this.count ? total : null };
    };

    if (this.action === "select") return finish(matched());
    if (this.action === "delete") {
      const m = matched();
      this.db.remove(this.table, m);
      return this.returning ? finish(m) : { data: null, error: null, count: null };
    }
    if (this.action === "update") {
      const m = matched();
      for (const r of m) {
        const next = { ...r, ...this.payload };
        const bad = this.db.violates(this.table, next, r);
        if (bad) return { data: null, error: { message: `duplicate key (${bad})`, code: "23505" }, count: null };
      }
      for (const r of m) Object.assign(r, this.payload);
      return this.returning ? finish(m) : { data: null, error: null, count: null };
    }
    // insert / upsert
    const added: Row[] = [];
    const staged: Row[] = [];
    for (const raw of this.payload as Row[]) {
      const row: Row = { id: raw.id ?? newId(), created_at: new Date().toISOString(), ...raw };
      if (this.action === "upsert" && this.onConflict) {
        const cols = this.onConflict.split(",").map((c) => c.trim());
        const hit = rows.find((r) => cols.every((c) => String(r[c]) === String(row[c])));
        if (hit) { if (!this.ignoreDup) Object.assign(hit, raw); continue; }
      }
      const bad = this.db.violates(this.table, row) ?? (staged.some((s) => (this.db.unique[this.table] ?? []).some((cols) => cols.every((c) => s[c] != null && s[c] === row[c]))) ? "batch" : null);
      if (bad) return { data: null, error: { message: `duplicate key value violates unique constraint (${bad})`, code: "23505" }, count: null };
      staged.push(row);
    }
    for (const r of staged) { rows.push(r); added.push(r); }
    return this.returning ? finish(added) : { data: null, error: null, count: null };
  }
}
