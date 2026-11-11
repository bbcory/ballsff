/**
 * Lab Compare (pure, tested in tests/lab-compare.test.ts).
 *
 * compareStats: any players side by side for every free stat we record
 * (nflverse usage + our box scores), over the season or the last 3/5 games.
 * A row shows only when at least one player has the stat; the best value per
 * row is marked. PFF numbers are left out on purpose — this screen is built to
 * be screenshotted and PFF is licensed.
 *
 * qbCompare: several receivers/backs split by the quarterbacks they played
 * with (from the QB splits engine) — e.g. Jefferson, Addison and Hockenson
 * with Cousins vs Wentz. Only clean games (one QB took the dropbacks) count.
 */
import type { LabPlayer } from "./lab";
import type { LabIntel, UsageWeek } from "./lab-boards";
import type { QbSplit, SplitSummary } from "./qb-splits";

export type CompareWindow = 0 | 3 | 5;
export interface CompareRow {
  key: string;
  label: string;
  /** One per player, null when he has no record for it. */
  values: (number | null)[];
  text: string[];
  /** Index of the best value (ties: first), null when fewer than two players have it. */
  best: number | null;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const pct = (share: number) => `${Math.round(share <= 1 ? share * 100 : share)}%`;

interface StatDef {
  key: string;
  label: string;
  /** Per-game value from one week (null = not recorded). */
  week?: (u: UsageWeek, snap: number | null) => number | null | undefined;
  /** Whole-window value (totals etc.). */
  whole?: (rows: UsageWeek[], p: LabPlayer, extra: { rz: number | null }) => number | null;
  fmt: (n: number) => string;
  lowerBetter?: boolean;
  positions?: string[];
}

const share = (v: number | null | undefined) => (isNum(v) ? (v <= 1 ? v : v / 100) : null);

const STATS: StatDef[] = [
  { key: "ppr", label: "PPR points a game", week: (u) => u.ppr, fmt: r1 },
  { key: "proj", label: "This week's projection", whole: (_r, p) => (p.week > 0 ? p.week : null), fmt: r1 },
  { key: "tgt", label: "Targets a game", week: (u) => u.tgt, fmt: r1, positions: ["WR", "TE", "RB"] },
  { key: "tgtShare", label: "Target share", week: (u) => share(u.tgtShare), fmt: pct, positions: ["WR", "TE", "RB"] },
  { key: "air", label: "Air yards share", week: (u) => share(u.air), fmt: pct, positions: ["WR", "TE", "RB"] },
  { key: "wopr", label: "WOPR", week: (u) => u.wopr, fmt: (n) => n.toFixed(2), positions: ["WR", "TE", "RB"] },
  { key: "rec", label: "Catches a game", week: (u) => u.rec, fmt: r1, positions: ["WR", "TE", "RB"] },
  { key: "recYd", label: "Receiving yards a game", week: (u) => u.recYd, fmt: r1, positions: ["WR", "TE", "RB"] },
  { key: "adot", label: "Average depth of target", week: (u) => u.x?.["adot"], fmt: (n) => `${r1(n)} yds`, positions: ["WR", "TE", "RB"] },
  { key: "yac", label: "Yards after catch a game", week: (u) => u.x?.["yac"], fmt: r1, positions: ["WR", "TE", "RB"] },
  { key: "car", label: "Carries a game", week: (u) => u.car, fmt: r1, positions: ["RB", "QB"] },
  { key: "carShare", label: "Carry share", week: (u) => share(u.carShare), fmt: pct, positions: ["RB"] },
  { key: "rushYd", label: "Rushing yards a game", week: (u) => u.rushYd, fmt: r1, positions: ["RB", "QB"] },
  { key: "touches", label: "Touches a game", week: (u) => u.car + (u.tgt ?? 0), fmt: r1, positions: ["RB"] },
  { key: "att", label: "Pass attempts a game", week: (u) => u.att, fmt: r1, positions: ["QB"] },
  { key: "cpoe", label: "Completion % over expected", week: (u) => u.cpoe, fmt: (n) => `${n >= 0 ? "+" : ""}${r1(n)}`, positions: ["QB"] },
  { key: "snap", label: "Snap share", week: (_u, s) => s, fmt: (n) => `${Math.round(n * 100)}%` },
  { key: "xfp", label: "Expected points a game", week: (u) => u.x?.["xfp"], fmt: r1 },
  { key: "tds", label: "Total TDs", whole: (rows) => { const t = rows.map((u) => u.tds).filter(isNum); return t.length ? t.reduce((a, b) => a + b, 0) : null; }, fmt: (n) => String(Math.round(n)) },
  { key: "rz", label: "Red-zone looks", whole: (_r, _p, e) => e.rz, fmt: (n) => String(Math.round(n)) },
  { key: "games", label: "Games in sample", whole: (rows) => (rows.length ? rows.length : null), fmt: (n) => String(n) },
];

function windowRows(p: LabPlayer, intel: LabIntel | null | undefined, window: CompareWindow) {
  const all = [...(intel?.usage[p.id] ?? [])].sort((a, b) => a.w - b.w);
  return window ? all.slice(-window) : all;
}
function snapOf(p: LabPlayer, intel: LabIntel | null | undefined, w: number) {
  const s = intel?.extra?.[p.id]?.snap[String(w)];
  return isNum(s) ? (s > 1 ? s / 100 : s) : null;
}

/** Every stat at least one of these players has, side by side. */
export function compareStats(players: LabPlayer[], intel: LabIntel | null | undefined, window: CompareWindow): CompareRow[] {
  const ctx = players.map((p) => {
    const rows = windowRows(p, intel, window);
    const e = intel?.extra?.[p.id];
    const rzVals = e ? rows.map((u) => e.rz[String(u.w)]).filter(isNum) : [];
    return { p, rows, rz: rzVals.length ? rzVals.reduce((a, b) => a + b, 0) : null };
  });
  const out: CompareRow[] = [];
  for (const def of STATS) {
    if (def.positions && !players.some((p) => def.positions!.includes(p.pos))) continue;
    const values = ctx.map(({ p, rows, rz }) => {
      if (def.positions && !def.positions.includes(p.pos)) return null;
      if (def.whole) return def.whole(rows, p, { rz });
      const vals = rows.map((u) => def.week!(u, snapOf(p, intel, u.w))).filter(isNum);
      return mean(vals);
    });
    if (!values.some(isNum)) continue;
    out.push({ key: def.key, label: def.label, values, text: values.map((v) => (isNum(v) ? def.fmt(v) : "—")), best: bestIndex(values, def.key === "games" ? null : def.lowerBetter ?? false) });
  }
  return out;
}

function bestIndex(values: (number | null)[], lowerBetter: boolean | null): number | null {
  if (lowerBetter === null) return null;
  const have = values.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => isNum(x.v));
  if (have.length < 2) return null;
  const top = have.reduce((a, b) => (lowerBetter ? (b.v < a.v ? b : a) : b.v > a.v ? b : a));
  return have.filter((x) => x.v === top.v).length === have.length ? null : top.i;
}

/* ------------------------------------------------------------ QB splits */

export interface QbCompareInput {
  playerId: string;
  name: string;
  pos: string;
  splits: QbSplit[];
}
export interface QbOptionSummary {
  id: string;
  name: string;
  /** How many of the chosen players played with him. */
  players: number;
  games: number;
}
export interface QbCell {
  games: number;
  sum: SplitSummary;
}
export interface QbCompareRow {
  key: string;
  label: string;
  /** cells[player][qb] text. */
  text: string[][];
  /** Per player: index of the QB he did best with on this stat, null for ties / under two QBs. */
  best: (number | null)[];
}

/** QBs any of these players played with, most shared first, then most games. */
export function qbOptions(inputs: QbCompareInput[]): QbOptionSummary[] {
  const by = new Map<string, QbOptionSummary>();
  for (const inp of inputs) {
    for (const s of inp.splits) {
      const o = by.get(s.qb.id) ?? { id: s.qb.id, name: s.qb.name, players: 0, games: 0 };
      o.players += 1;
      o.games += s.games;
      by.set(s.qb.id, o);
    }
  }
  return [...by.values()].sort((a, b) => b.players - a.players || b.games - a.games);
}

/** The QBs to show before the user picks: shared by the most players, up to three. */
export function defaultQbs(inputs: QbCompareInput[]): string[] {
  const opts = qbOptions(inputs);
  const most = opts[0]?.players ?? 0;
  const shared = opts.filter((o) => o.players >= Math.max(1, Math.min(2, most)));
  return (shared.length >= 2 ? shared : opts).slice(0, 3).map((o) => o.id);
}

const QB_STATS: { key: string; label: string; get: (s: SplitSummary) => number | null; fmt: (n: number) => string; rb?: boolean }[] = [
  { key: "pts", label: "Fantasy points a game", get: (s) => s.pts, fmt: r1 },
  { key: "tgt", label: "Targets a game", get: (s) => s.tgt, fmt: r1 },
  { key: "tgtShare", label: "Target share", get: (s) => s.tgtShare, fmt: pct },
  { key: "rec", label: "Catches a game", get: (s) => s.rec, fmt: r1 },
  { key: "recYd", label: "Receiving yards a game", get: (s) => s.recYd, fmt: r1 },
  { key: "ydsPerTgt", label: "Yards per target", get: (s) => s.ydsPerTgt, fmt: r1 },
  { key: "recTd", label: "Receiving TDs a game", get: (s) => s.recTd, fmt: (n) => n.toFixed(2) },
  { key: "car", label: "Carries a game", get: (s) => s.car, fmt: r1, rb: true },
  { key: "rushYd", label: "Rushing yards a game", get: (s) => s.rushYd, fmt: r1, rb: true },
  { key: "boom", label: "Boom games", get: (s) => s.boom, fmt: pct },
];

/** Rows of stat → player → QB, for the QBs picked. */
export function qbCompare(inputs: QbCompareInput[], qbIds: string[]): { cells: (QbCell | null)[][]; rows: QbCompareRow[] } {
  const cells = inputs.map((inp) => qbIds.map((id) => {
    const s = inp.splits.find((x) => x.qb.id === id);
    return s ? { games: s.games, sum: s.sum } : null;
  }));
  const anyRb = inputs.some((i) => i.pos === "RB" || i.pos === "FB");
  const rows: QbCompareRow[] = [{ key: "games", label: "Games together", text: cells.map((row) => row.map((c) => (c ? String(c.games) : "—"))), best: cells.map(() => null) }];
  for (const st of QB_STATS) {
    if (st.rb && !anyRb) continue;
    const vals = cells.map((row) => row.map((c) => (c ? st.get(c.sum) : null)));
    if (!vals.some((row) => row.some(isNum))) continue;
    rows.push({ key: st.key, label: st.label, text: vals.map((row) => row.map((v) => (isNum(v) ? st.fmt(v) : "—"))), best: vals.map((row) => bestIndex(row, false)) });
  }
  return { cells, rows };
}
