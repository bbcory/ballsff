/**
 * The Games player pack: every player-team-season a sport has on record, in a
 * compact shape built offline by scripts/games-data/build.ts and served as a
 * static file (public/games-data/<sport>.v<N>.json). Pure: indexes and lookups
 * only, no I/O. Players are matched by their source ID, never by name.
 */
import type { GameSport } from "./sports";

export const PACK_VERSION = 1;

export interface PackTeam {
  /** Franchise key (stable across relocations and renames). */
  k: string;
  /** Current abbreviation and full name. */
  a: string;
  n: string;
  /** Primary and secondary colors, "#rrggbb". */
  c: string;
  c2: string;
  conf: string;
  div: string;
}

export interface PackTeamSeason {
  /** Index into teams. */
  t: number;
  /** Season year (NBA: the year it ended; NFL/WNBA: the year it was played). */
  s: number;
  /** Name and abbreviation that season (relocations keep their old name). */
  n: string;
  a: string;
  w: number;
  l: number;
  /** Ties. */
  d: number;
  /** Regular-season games played. */
  g: number;
  /** Points for and against, regular season. */
  pf: number;
  pa: number;
  /** Playoffs: 0 missed, 1 made, 2 won a round, 3 lost the final, 4 champion. */
  po: number;
  /** Head coach that season (empty where the source has none). */
  coach: string;
  /** Schedule-adjusted rating (points of margin per game against an average team), where the pack has one (college). */
  r?: number;
  /** Schedule strength: average rating of the opponents it played (college). */
  sos?: number;
}

export interface PackPlayer {
  /** Source ID (nflverse gsis id, ESPN athlete id). */
  id: string;
  n: string;
  /** Main position code. */
  p: string;
  /** Most worn jersey number ("" if unknown). */
  j: string;
  /** Headshot URL ("" if none). */
  h: string;
  /** Height in inches, weight in pounds, college, draft year/round/pick, birth year (0 / "" when unknown). */
  ht: number;
  wt: number;
  col: string;
  dy: number;
  dr: number;
  dp: number;
  by: number;
  /** ESPN athlete id where known (for faces elsewhere in the app). */
  e: string;
}

/** Team-strength model for one sport, fitted offline on every real team-season. */
export interface StrengthModel {
  /** Feature names, in order. */
  features: string[];
  /** Intercept and one weight per feature (points of margin per game). */
  b0: number;
  w: number[];
  /** Where each feature starts to give diminishing returns (|x| beyond it counts at `soft`). */
  tau: number[];
  soft: number;
  /** Rarity knob from calibration: the drafted margin above the opponent average is multiplied by this. */
  boost: number;
  /** Fit quality on held-out seasons, for the admin coverage page and tests. */
  heldOutMaeWins: number;
  heldOutMaeMargin: number;
  /** Replacement-level feature row for a missing player (per slot kind). */
  replacement: Record<string, number[]>;
  /** NFL: coach effects, coach name → points of margin per game. */
  coaches: Record<string, number>;
  /** Calibration results: bot perfect-season rate and its target. */
  calibration: { botPerfect: number; target: number; runs: number };
}

export interface GamesPack {
  v: number;
  sport: GameSport;
  built: string;
  first: number;
  last: number;
  /** Credit line the app must show for this data. */
  credit: string;
  /** Headshot URL pattern for players without one ("{e}" = ESPN id, "{id}" = source id). */
  face?: string;
  /**
   * Season still being played (stats so far). Its players and teams show up in
   * the knowledge games; drafts, stat comparisons and model fitting use
   * finished seasons only.
   */
  live?: number;
  /** Stat column names for rows (after the two index columns). */
  cols: string[];
  teams: PackTeam[];
  ts: PackTeamSeason[];
  players: PackPlayer[];
  /** [playerIdx, teamSeasonIdx, ...cols] */
  rows: number[][];
  /** MVP by season → player index (a list where a season has more than one, as baseball's two leagues). */
  mvp: Record<string, number | number[]>;
  /** Career honors by key ("allstar", "hof", "cy"…) → player indexes. */
  honors?: Record<string, number[]>;
  model: StrengthModel;
}

export interface PackRow {
  i: number;
  p: number;
  ts: number;
  /** Shared column store and this row's offset in it (memory-light: one typed array per pack). */
  v: Float64Array;
  o: number;
  c: Readonly<Record<string, number>>;
}

export interface PackIndex {
  pack: GamesPack;
  rows: PackRow[];
  /** Row indexes per team-season. */
  byTeamSeason: number[][];
  /** Row indexes per player. */
  byPlayer: number[][];
  /** Team-season index by "teamIdx-season". */
  tsByKey: Map<string, number>;
  /** Team-season indexes per season. */
  tsBySeason: Map<number, number[]>;
  /** Team-season indexes per team. */
  tsByTeam: number[][];
  seasons: number[];
  /** Finished seasons (all seasons but a live one). */
  fullSeasons: number[];
  /** Last finished season. */
  lastFull: number;
  /** Season in progress, 0 if none. */
  live: number;
  /** Player index by source id. */
  playerById: Map<string, number>;
  /** Season-level MVP flag: "season-playerIdx". */
  mvpKeys: Set<string>;
  /** Champion team-season indexes. */
  champions: Set<number>;
}

export function rowStat(row: PackRow, col: string): number {
  const k = row.c[col];
  return k === undefined ? 0 : (row.v[row.o + k] ?? 0);
}

/**
 * Packs are written compact: player fields that are empty are left out (and an
 * ESPN id equal to the source id is left out). Fill them back in once.
 */
function fillPlayers(pack: GamesPack) {
  for (const p of pack.players as Array<Partial<PackPlayer> & { id: string }>) {
    p.n ??= "";
    p.p ??= "";
    p.j ??= "";
    p.h ??= "";
    p.ht ??= 0;
    p.wt ??= 0;
    p.col ??= "";
    p.dy ??= 0;
    p.dr ??= 0;
    p.dp ??= 0;
    p.by ??= 0;
    p.e ??= p.id;
  }
}

/** Build the lookup indexes once per pack. */
export function indexPack(pack: GamesPack): PackIndex {
  fillPlayers(pack);
  const width = pack.cols.length;
  const store = new Float64Array(pack.rows.length * width);
  const colIndex: Record<string, number> = {};
  pack.cols.forEach((c, k) => {
    colIndex[c] = k;
  });
  const rows: PackRow[] = pack.rows.map((r, i) => {
    for (let k = 0; k < width; k++) store[i * width + k] = r[k + 2] ?? 0;
    return { i, p: r[0] ?? 0, ts: r[1] ?? 0, v: store, o: i * width, c: colIndex };
  });
  const byTeamSeason: number[][] = pack.ts.map(() => []);
  const byPlayer: number[][] = pack.players.map(() => []);
  for (const row of rows) {
    byTeamSeason[row.ts]?.push(row.i);
    byPlayer[row.p]?.push(row.i);
  }
  const tsByKey = new Map<string, number>();
  const tsBySeason = new Map<number, number[]>();
  const tsByTeam: number[][] = pack.teams.map(() => []);
  pack.ts.forEach((t, i) => {
    tsByKey.set(`${t.t}-${t.s}`, i);
    const list = tsBySeason.get(t.s) ?? [];
    list.push(i);
    tsBySeason.set(t.s, list);
    tsByTeam[t.t]?.push(i);
  });
  const seasons = [...tsBySeason.keys()].sort((a, b) => a - b);
  const playerById = new Map<string, number>();
  pack.players.forEach((p, i) => playerById.set(p.id, i));
  const mvpKeys = new Set<string>();
  for (const [season, idx] of Object.entries(pack.mvp)) for (const i of Array.isArray(idx) ? idx : [idx]) mvpKeys.add(`${season}-${i}`);
  const champions = new Set<number>();
  pack.ts.forEach((t, i) => {
    if (t.po === 4) champions.add(i);
  });
  // Rows of a player run oldest season first everywhere.
  for (const list of byPlayer) list.sort((a, b) => (pack.ts[rows[a]?.ts ?? 0]?.s ?? 0) - (pack.ts[rows[b]?.ts ?? 0]?.s ?? 0));
  const live = pack.live && seasons.includes(pack.live) ? pack.live : 0;
  const fullSeasons = seasons.filter((s) => s !== live);
  const lastFull = fullSeasons[fullSeasons.length - 1] ?? 0;
  return { pack, rows, byTeamSeason, byPlayer, tsByKey, tsBySeason, tsByTeam, seasons, fullSeasons, lastFull, live, playerById, mvpKeys, champions };
}

export function teamOf(index: PackIndex, tsIdx: number): PackTeam {
  const t = index.pack.ts[tsIdx];
  return index.pack.teams[t?.t ?? 0] as PackTeam;
}

export function teamSeason(index: PackIndex, tsIdx: number): PackTeamSeason {
  return index.pack.ts[tsIdx] as PackTeamSeason;
}

export function player(index: PackIndex, pIdx: number): PackPlayer {
  return index.pack.players[pIdx] as PackPlayer;
}

/** A player's headshot: his own URL, else the pack's pattern, else "" (the tile shows his number). */
export function faceUrl(index: PackIndex, pIdx: number): string {
  const p = player(index, pIdx);
  if (p.h) return p.h;
  const f = index.pack.face;
  if (!f || (f.includes("{e}") && !p.e)) return "";
  return f.replace("{e}", p.e).replace("{id}", p.id);
}

export function row(index: PackIndex, rowIdx: number): PackRow {
  return index.rows[rowIdx] as PackRow;
}

/** Record line "64-18" (with ties "11-5-1"). */
export function recordLine(t: Pick<PackTeamSeason, "w" | "l" | "d">): string {
  return t.d > 0 ? `${t.w}-${t.l}-${t.d}` : `${t.w}-${t.l}`;
}

/** Rows a player had in one season (one per team). */
export function playerSeasonRows(index: PackIndex, pIdx: number, season: number): PackRow[] {
  return (index.byPlayer[pIdx] ?? []).map((i) => row(index, i)).filter((r) => teamSeason(index, r.ts).s === season);
}

/** Total games a player played in one season across all his teams. */
export function seasonGamesPlayed(index: PackIndex, pIdx: number, season: number): number {
  return playerSeasonRows(index, pIdx, season).reduce((n, r) => n + rowStat(r, "gp"), 0);
}

/** Franchises a player played for, in order, with first and last season at each stop. */
export function careerPath(index: PackIndex, pIdx: number): Array<{ team: number; from: number; to: number; abbr: string; name: string }> {
  const out: Array<{ team: number; from: number; to: number; abbr: string; name: string }> = [];
  for (const ri of index.byPlayer[pIdx] ?? []) {
    const r = row(index, ri);
    const t = teamSeason(index, r.ts);
    const last = out[out.length - 1];
    if (last && last.team === t.t) {
      last.to = Math.max(last.to, t.s);
      continue;
    }
    out.push({ team: t.t, from: t.s, to: t.s, abbr: t.a, name: t.n });
  }
  return out;
}

/** Everyone who shared a team-season with this player (by player index). */
export function teammatesOf(index: PackIndex, pIdx: number, minGames = 1): Set<number> {
  const out = new Set<number>();
  for (const ri of index.byPlayer[pIdx] ?? []) {
    const r = row(index, ri);
    if (rowStat(r, "gp") < minGames) continue;
    for (const oi of index.byTeamSeason[r.ts] ?? []) {
      const o = row(index, oi);
      if (o.p !== pIdx && rowStat(o, "gp") >= minGames) out.add(o.p);
    }
  }
  return out;
}

/** Seasons covered, filtered by an era key ("all", "2000s", "2010s", "2020s"). */
export function eraSeasons(index: PackIndex, era: string): number[] {
  if (era === "all" || !/^\d{4}s$/.test(era)) return index.fullSeasons;
  const start = Number(era.slice(0, 4));
  return index.fullSeasons.filter((s) => s >= start && s < start + 10);
}

/** Is this team-season the one still being played? */
export function isLiveTs(index: PackIndex, tsIdx: number): boolean {
  return index.live > 0 && index.pack.ts[tsIdx]?.s === index.live;
}

/** Era keys that have data in this pack. */
export function eraKeys(index: PackIndex): string[] {
  const decades = [...new Set(index.fullSeasons.map((s) => `${Math.floor(s / 10) * 10}s`))];
  return ["all", ...decades];
}
