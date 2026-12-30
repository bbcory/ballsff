/**
 * Career — box scores and teammates' season lines (Dec 25, 2026, Cory: "I def wanna be able to see full box scores
 * at least for my team", and his teammates' stats at every level). Pure; the screens and both worlds use it.
 */
import type { StatLine } from "@/lib/rebuild/types";
import type { BoxLine, BoxScore, CareerSport, MateLine } from "./contract";

/** The engine's football stat keys → the contract's, kickers included. */
const FOOTBALL_KEYS: [keyof StatLine, string][] = [
  ["pc", "cmp"], ["pa", "att"], ["py", "pyd"], ["ptd", "ptd"], ["int", "int"], ["sk", "sck"],
  ["ra", "car"], ["ry", "ryd"], ["rtd", "rtd"], ["fum", "fum"],
  ["tg", "tgt"], ["rc", "rec"], ["wy", "recyd"], ["wtd", "rectd"],
  ["tk", "tkl"], ["tfl", "tfl"], ["sks", "sack"], ["pd", "pd"], ["dint", "dint"], ["ff", "ff"], ["dtd", "dtd"],
  ["fgm", "fgm"], ["fga", "fga"], ["xpm", "xpm"], ["xpa", "xpa"],
];

/** An engine stat line in the contract's keys, zeros left out. */
export function footballStats(l: StatLine | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  if (!l) return out;
  for (const [a, b] of FOOTBALL_KEYS) {
    const v = l[a];
    if (v) out[b] = v;
  }
  return out;
}
/** And back, for a league that keeps the engine's keys. */
export function footballStatLine(s: Record<string, number>): StatLine {
  const out: StatLine = {};
  for (const [a, b] of FOOTBALL_KEYS) if (s[b]) (out[a] as number) = s[b] as number;
  return out;
}

export interface Named {
  id: string;
  n: string;
  p: string;
  j?: string;
}

/**
 * A football game's box score from the engine's result: `players` is every stat line by id, `side` says which team
 * each belongs to, `ours` is his team's side. `who` finds a name for an id.
 */
export function footballBox(players: Record<string, StatLine>, side: Record<string, 0 | 1>, ours: 0 | 1, who: (id: string) => Named | undefined, me: string): BoxScore {
  const box: BoxScore = { us: [], them: [] };
  for (const [id, l] of Object.entries(players)) {
    const stats = footballStats(l);
    if (!Object.keys(stats).length) continue;
    const x = who(id);
    if (!x) continue;
    const line: BoxLine = { id, name: x.n, pos: x.p, ...(x.j ? { num: x.j } : {}), ...(id === me ? { me: true } : {}), stats };
    (side[id] === ours ? box.us : box.them).push(line);
  }
  return box;
}

/** A season's totals by player id, as a world keeps them. */
export type MateBook = Record<string, { n: string; p: string; j?: string; gp: number; s: Record<string, number> }>;

/** Add one game's lines to a season's totals. */
export function addToBook(book: MateBook, lines: BoxLine[]) {
  for (const l of lines) {
    const row = (book[l.id] ??= { n: l.name, p: l.pos, ...(l.num ? { j: l.num } : {}), gp: 0, s: {} });
    if (l.num) row.j = l.num;
    row.gp++;
    for (const [k, v] of Object.entries(l.stats)) if (v) row.s[k] = (row.s[k] ?? 0) + v;
  }
}

/** The totals as rows for the screens. `more` adds what the world knows about each (class year, overall). */
export function bookRows(book: MateBook, me: string, more?: (id: string) => { year?: string; ovr?: number } | undefined): MateLine[] {
  return Object.entries(book).map(([id, r]) => ({ id, name: r.n, pos: r.p, ...(r.j ? { num: r.j } : {}), ...(id === me ? { me: true } : {}), gp: r.gp, stats: { ...r.s }, ...(more?.(id) ?? {}) }));
}

// ---------------------------------------------------------------- how a box score reads

export interface BoxTable {
  id: string;
  title: string;
  cols: string[];
  rows: { line: BoxLine; cells: string[] }[];
}

const n = (l: BoxLine, k: string) => l.stats[k] ?? 0;
const by = (k: string) => (a: BoxLine, b: BoxLine) => n(b, k) - n(a, k);

/**
 * A side's lines as the tables a box score is read in. Football: passing, rushing, receiving, defense, kicking.
 * Basketball: one table, most minutes first. Works for one game and for season totals alike.
 */
export function boxTables(sport: CareerSport, lines: BoxLine[]): BoxTable[] {
  const t = (id: string, title: string, cols: string[], rows: BoxLine[], cells: (l: BoxLine) => (string | number)[]): BoxTable => ({ id, title, cols, rows: rows.map((line) => ({ line, cells: cells(line).map(String) })) });
  if (sport === "nba") {
    const rows = lines.filter((l) => n(l, "min") > 0 || n(l, "pts") > 0).sort(by("min"));
    return rows.length ? [t("all", "Players", ["MIN", "PTS", "REB", "AST", "STL", "BLK", "FG", "3PT"], rows, (l) => [Math.round(n(l, "min")), n(l, "pts"), n(l, "reb"), n(l, "ast"), n(l, "stl"), n(l, "blk"), `${n(l, "fgm")}-${n(l, "fga")}`, `${n(l, "tpm")}-${n(l, "tpa")}`])] : [];
  }
  const out: BoxTable[] = [];
  const pass = lines.filter((l) => n(l, "att") > 0).sort(by("att"));
  if (pass.length) out.push(t("pass", "Passing", ["C/A", "YDS", "TD", "INT"], pass, (l) => [`${n(l, "cmp")}/${n(l, "att")}`, n(l, "pyd"), n(l, "ptd"), n(l, "int")]));
  const rush = lines.filter((l) => n(l, "car") > 0).sort(by("ryd"));
  if (rush.length) out.push(t("rush", "Rushing", ["CAR", "YDS", "TD"], rush, (l) => [n(l, "car"), n(l, "ryd"), n(l, "rtd")]));
  const rec = lines.filter((l) => n(l, "tgt") > 0 || n(l, "rec") > 0).sort((a, b) => n(b, "recyd") - n(a, "recyd") || n(b, "rec") - n(a, "rec"));
  if (rec.length) out.push(t("rec", "Receiving", ["REC", "TGT", "YDS", "TD"], rec, (l) => [n(l, "rec"), Math.max(n(l, "tgt"), n(l, "rec")), n(l, "recyd"), n(l, "rectd")]));
  const def = lines.filter((l) => ["tkl", "tfl", "sack", "dint", "pd", "ff", "dtd"].some((k) => n(l, k) > 0)).sort((a, b) => n(b, "tkl") - n(a, "tkl") || n(b, "sack") - n(a, "sack"));
  if (def.length) out.push(t("def", "Defense", ["TKL", "TFL", "SCK", "INT", "PD", "FF"], def, (l) => [n(l, "tkl"), n(l, "tfl"), n(l, "sack"), n(l, "dint"), n(l, "pd"), n(l, "ff")]));
  const kick = lines.filter((l) => n(l, "fga") > 0 || n(l, "xpa") > 0);
  if (kick.length) out.push(t("kick", "Kicking", ["FG", "XP"], kick, (l) => [`${n(l, "fgm")}/${n(l, "fga")}`, `${n(l, "xpm")}/${n(l, "xpa")}`]));
  return out;
}

/** A side's totals in one line under the score ("312 passing, 141 rushing"). */
export function boxSummary(sport: CareerSport, lines: BoxLine[]): string {
  const sum = (k: string) => lines.reduce((t, l) => t + n(l, k), 0);
  if (sport === "nba") return `${sum("reb")} rebounds, ${sum("ast")} assists, ${sum("tov")} turnovers`;
  const to = sum("int") + sum("fum");
  return `${sum("pyd")} passing, ${sum("ryd")} rushing, ${to} turnover${to === 1 ? "" : "s"}`;
}
