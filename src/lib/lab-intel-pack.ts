/**
 * The Lab's facts in a compact form for storage and the wire. Pure (tested in tests/lab-intel-pack.test.ts).
 *
 * Dec 30, 2026 (Cory: "the lab is so slow it loads everything"). The facts were one 3.3 MB answer (700 KB compressed)
 * read and sent whole for every Lab visit. Nine tenths of it was two tables, written as an object per row with every
 * field name repeated: usage (581 players, 4,643 player-weeks) and the extra week-by-week stats (568 players, about
 * 55 stats each). Here they are columns: the names once, the values in order. Nothing is rounded or dropped, so
 * unpacking gives back exactly what was packed. The two tables are separate answers (`PackedCore`, `PackedExtra`),
 * asked for side by side.
 */
import type { LabIntel, UsageWeek } from "./lab-boards";

type Extra = NonNullable<LabIntel["extra"]>;
type Cell = number | string | null;

export interface PackedUsage {
  /** Field names of a row, in order ("team" is an index into `teams`). */
  f: string[];
  /** Names inside a row's `x`, in order. */
  xf: string[];
  teams: string[];
  ids: string[];
  /** Rows per player, same order as `ids`. */
  n: number[];
  /** Every row's values, `f` then `xf`, one row after another. `undefined` fields travel as the mark below. */
  rows: Cell[];
  /** No row had an `x` at all (older feeds). */
  noX?: true;
}
export interface PackedExtra {
  v: 1;
  ids: string[];
  /** Every week any stat has, ascending. */
  weeks: number[];
  /** Stat names: snap, rz, gl first, then the `adv` ones. */
  keys: string[];
  /** Per player (same order as `ids`): a list of [key index, first week index, value, value, …]. A gap inside a run is null. */
  cells: (number | null)[][][];
  /** Players whose `adv` was missing altogether (not the same as empty). */
  noAdv?: number[];
}
export type PackedCore = Omit<LabIntel, "usage" | "extra"> & { v: 1; usage: PackedUsage; hasExtra: boolean };

/** A field that was not on the row at all (as against null): "tds" on a week the feed lacks it, say. */
const ABSENT = "\u0000";
const BASE = ["snap", "rz", "gl"] as const;

export function packUsage(usage: Record<string, UsageWeek[]>): PackedUsage {
  const f: string[] = [], xf: string[] = [], teams: string[] = [];
  for (const rows of Object.values(usage)) for (const row of rows) {
    for (const k of Object.keys(row)) if (k !== "x" && !f.includes(k)) f.push(k);
    for (const k of Object.keys((row as { x?: Record<string, number> }).x ?? {})) if (!xf.includes(k)) xf.push(k);
  }
  const teamAt = new Map<string, number>();
  const ids: string[] = [], n: number[] = [], out: Cell[] = [];
  for (const [id, rows] of Object.entries(usage)) {
    ids.push(id);
    n.push(rows.length);
    for (const row of rows) {
      const r = row as unknown as Record<string, unknown>;
      for (const k of f) {
        const v = r[k];
        if (v === undefined) out.push(ABSENT);
        else if (k === "team" && typeof v === "string") out.push(teamAt.get(v) ?? (teamAt.set(v, teams.push(v) - 1), teams.length - 1));
        else out.push(v as Cell);
      }
      const x = r["x"] as Record<string, number> | undefined;
      // (A row with no `x` at all is marked on its first x cell, so it comes back without one.)
      xf.forEach((k, i) => out.push(x === undefined ? (i === 0 ? ABSENT : null) : (x[k] ?? null)));
    }
  }
  const anyX = Object.values(usage).some((rows) => rows.some((r) => (r as { x?: unknown }).x !== undefined));
  return { f, xf, teams, ids, n, rows: out, ...(anyX ? {} : { noX: true as const }) };
}

export function unpackUsage(p: PackedUsage): Record<string, UsageWeek[]> {
  const usage: Record<string, UsageWeek[]> = {};
  const width = p.f.length + p.xf.length;
  let at = 0;
  p.ids.forEach((id, i) => {
    const rows: UsageWeek[] = [];
    for (let j = 0; j < p.n[i]!; j++, at += width) {
      const row: Record<string, unknown> = {};
      p.f.forEach((k, c) => {
        const v = p.rows[at + c];
        if (v === ABSENT) return;
        row[k] = k === "team" && typeof v === "number" ? p.teams[v] : v;
      });
      if (p.xf.length && p.rows[at + p.f.length] !== ABSENT) {
        const x: Record<string, number> = {};
        p.xf.forEach((k, c) => { const v = p.rows[at + p.f.length + c]; if (typeof v === "number") x[k] = v; });
        row["x"] = x;
      } else if (!p.xf.length && !p.noX) row["x"] = {};
      rows.push(row as unknown as UsageWeek);
    }
    usage[id] = rows;
  });
  return usage;
}

export function packExtra(extra: Extra): PackedExtra {
  const weekSet = new Set<number>();
  const keys: string[] = [...BASE];
  for (const e of Object.values(extra)) {
    for (const k of BASE) for (const w of Object.keys(e[k] ?? {})) weekSet.add(Number(w));
    for (const [k, m] of Object.entries(e.adv ?? {})) {
      if (!keys.includes(k)) keys.push(k);
      for (const w of Object.keys(m)) weekSet.add(Number(w));
    }
  }
  const weeks = [...weekSet].sort((a, b) => a - b);
  const weekAt = new Map(weeks.map((w, i) => [w, i]));
  const keyAt = new Map(keys.map((k, i) => [k, i]));
  const ids: string[] = [], cells: (number | null)[][][] = [], noAdv: number[] = [];
  for (const [id, e] of Object.entries(extra)) {
    const list: (number | null)[][] = [];
    const put = (k: string, m: Record<string, number> | undefined) => {
      if (!m) return;
      const ws = Object.keys(m).map(Number).sort((a, b) => a - b);
      // An empty stat still travels (as its key alone), so it comes back as an empty one.
      if (!ws.length) { list.push([keyAt.get(k)!]); return; }
      const a = weekAt.get(ws[0]!)!, b = weekAt.get(ws.at(-1)!)!;
      const run: (number | null)[] = [keyAt.get(k)!, a];
      for (let i = a; i <= b; i++) run.push(m[String(weeks[i])] ?? null);
      list.push(run);
    };
    for (const k of BASE) put(k, e[k]);
    if (e.adv === undefined) noAdv.push(ids.length);
    for (const [k, m] of Object.entries(e.adv ?? {})) put(k, m);
    ids.push(id);
    cells.push(list);
  }
  return { v: 1, ids, weeks, keys, cells, ...(noAdv.length ? { noAdv } : {}) };
}

export function unpackExtra(p: PackedExtra): Extra {
  const extra: Extra = {};
  const noAdv = new Set(p.noAdv ?? []);
  p.ids.forEach((id, i) => {
    const e: Extra[string] = { snap: {}, rz: {}, gl: {}, ...(noAdv.has(i) ? {} : { adv: {} }) };
    for (const run of p.cells[i] ?? []) {
      const k = p.keys[run[0]!]!;
      const m: Record<string, number> = {};
      for (let j = 2; j < run.length; j++) { const v = run[j]; if (v !== null && v !== undefined) m[String(p.weeks[run[1]! + j - 2])] = v; }
      if (k === "snap" || k === "rz" || k === "gl") e[k] = m;
      else (e.adv ??= {})[k] = m;
    }
    extra[id] = e;
  });
  return extra;
}

/** The facts as the two answers that are stored and sent. */
export function packIntel(intel: LabIntel): { core: PackedCore; extra: PackedExtra | null } {
  const { usage, extra, ...rest } = intel;
  return { core: { ...rest, v: 1, usage: packUsage(usage), hasExtra: extra !== undefined }, extra: extra === undefined ? null : packExtra(extra) };
}

/** Back to the facts every board reads. `extra` missing = the second answer isn't in (or there is none). */
export function unpackIntel(core: PackedCore, extra?: PackedExtra | null): LabIntel {
  const { v: _v, usage, hasExtra: _h, ...rest } = core;
  return { ...rest, usage: unpackUsage(usage), ...(extra ? { extra: unpackExtra(extra) } : {}) };
}

export const isPackedCore = (x: unknown): x is PackedCore => Boolean(x) && (x as PackedCore).v === 1 && Array.isArray((x as PackedCore).usage?.rows);
