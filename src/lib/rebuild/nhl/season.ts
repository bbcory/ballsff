/**
 * Rebuild NHL — the save, the calendar, game days, standings and the playoffs. Pure and seeded.
 *
 * A save is plain data. A day is a whole number counted from opening night. playDay plays
 * every game on the current day (each seeded with mixSeed(save.seed, gameId), so a game can't
 * be rerolled), books the results and moves the calendar on. flow.ts wraps it with the
 * front-office, people and offseason steps.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { HockeySim, type BenchPlan, type Box, type GameOpts, type SideIn, type SideMods } from "./engine";
import { autoLines, canPlay, lineChem, pairChem, repairLines, unitKey, type Lines } from "./lines";
import type { AssistJob } from "./assistant";
import type { Book, YearAwards } from "./awards";
import { systemFit, type Bench } from "./coaches";
import type { Owner } from "./owner";
import type { PeopleState } from "./people";
import type { TradeRecord } from "./trade";
import type { DraftState } from "./draft";
import type { WaiverEntry } from "./office";
import type { OffState } from "./offseason";
import type { HPack, HTargets } from "./pack";
import { capFor, PTS_OTL, PTS_WIN, seasonStartDate } from "./rules";
import { credit, hasStage, seedTraits, type DevEvent } from "./traits";
import { addStat, type HCoach, type HGame, type HPick, type HPlayer, type HStat, type HTeam } from "./types";

export const SAVE_VERSION = 1;
/** NHL saves live in slots 300–302 of the shared Rebuild storage. */
export const NHL_SLOT0 = 300;
export const NHL_SLOTS = 3;

export type Difficulty = "casual" | "realistic" | "shark" | "sandbox";

export interface NewsItem {
  /** Season and day it happened. */
  s: number;
  d: number;
  /** Kind: game, injury, move (roster), trade, sign, draft, award, dev (development), league, you (needs you). */
  k: "game" | "injury" | "move" | "trade" | "sign" | "draft" | "award" | "dev" | "league" | "you";
  t: string;
  /** Team and player it's about. */
  tm?: number;
  p?: string;
}

export interface Series {
  /** Higher seed (home ice) and lower seed, and games won by each. */
  hi: number;
  lo: number;
  w: [number, number];
}
export interface Playoffs {
  round: number;
  /** Day the current round's first game is played. */
  start: number;
  /** Series by round (index 0 = first round), in bracket order: neighbors meet in the next round. */
  rounds: Series[][];
  champ?: number;
  /** Every playoff game played or scheduled this year. */
  games: HGame[];
}

/** Things each team piles up over a season (for team pages and the realism check). */
export interface TeamTotals {
  sf: number;
  sa: number;
  ppg: number;
  ppn: number;
  pkga: number;
  pkn: number;
  hit: number;
  blk: number;
  pim: number;
  fow: number;
  fot: number;
}
export interface LeagueTotals {
  games: number;
  goals: number;
  sog: number;
  ppg: number;
  ppn: number;
  pim: number;
  hits: number;
  blk: number;
  ast: number;
  ot: number;
  so: number;
  shut: number;
  en: number;
}
const zeroTeam = (): TeamTotals => ({ sf: 0, sa: 0, ppg: 0, ppn: 0, pkga: 0, pkn: 0, hit: 0, blk: 0, pim: 0, fow: 0, fot: 0 });
export const zeroLeague = (): LeagueTotals => ({ games: 0, goals: 0, sog: 0, ppg: 0, ppn: 0, pim: 0, hits: 0, blk: 0, ast: 0, ot: 0, so: 0, shut: 0, en: 0 });

export interface SeasonRecord {
  season: number;
  champ: number;
  /** Final standings rows by team: [points, wins, losses, overtime losses]. */
  rows: [number, number, number, number][];
  /** How far each team got: 0 missed, 1–4 lost in that round, 5 won the Cup. */
  finish: number[];
  awards?: Record<string, string>;
  /** Your team that year and whether you met the owner's goal. */
  team?: number;
}

export interface HSave {
  v: number;
  slot: number;
  seed: number;
  created: number;
  updated: number;
  /** The team you run. */
  team: number;
  season: number;
  /** Day of the season (0 = opening night). In the offseason: the offseason's own day counter. */
  day: number;
  phase: "season" | "playoffs" | "offseason";
  /** Opening night of this season (YYYY-MM-DD), last day of the regular season, the deadline and the All-Star break. */
  start: string;
  end: number;
  deadline: number;
  allStar: [number, number];
  cap: number;
  teams: HTeam[];
  players: HPlayer[];
  schedule: HGame[];
  po?: Playoffs;
  /** This season's regular-season stats, playoff stats, real career totals before the save, and seasons played in the save. */
  stats: Record<string, HStat>;
  post: Record<string, HStat>;
  pre: Record<string, HStat>;
  car: Record<string, [number, string, HStat][]>;
  tst: TeamTotals[];
  lg: LeagueTotals;
  /** Your line sheet. */
  lines: Lines;
  /** Games your current lines and pairs have played together, by unit key. */
  chem: Record<string, number>;
  picks: HPick[];
  dead: { t: number; n: string; s: number; amt: number[] }[];
  /** Cap charged to each team so far this season, and long-term injured relief it has built up. */
  paid: number[];
  lt?: number[];
  coaches: HCoach[];
  waivers: WaiverEntry[];
  /** Waiver claims you've put in. */
  claims: string[];
  news: NewsItem[];
  /** Box scores of your recent games, by game id. */
  boxes: Record<string, Box>;
  /** Bench plans you gave for a game, by game id (saved before each period is played). */
  call: Record<string, (BenchPlan | undefined)[]>;
  /** Last day each team played, and how many games in a row its number one goalie has started. */
  last: number[];
  gstr: number[];
  history: SeasonRecord[];
  settings: { diff: Difficulty; firing: boolean; sandbox?: boolean };
  targets: HTargets;
  names: Record<string, { f: string[]; l: string[] }>;
  clubs: Record<string, string[]>;
  /** Later phases keep their own state here (see their modules). */
  off?: OffState;
  draft?: DraftState;
  /** The owner, your Assistant GM's jobs, the room, the coaches looking for work, awards by season, records and the Hall. */
  owner?: Owner;
  assist?: Partial<Record<AssistJob, boolean>>;
  people?: PeopleState;
  bench?: Bench;
  awards?: Record<number, YearAwards>;
  book?: Book;
  /** The game you're behind the bench for right now (its result can't be backed out of). */
  live?: string;
  /** Draft prospects your scouts are watching closely. */
  watch?: string[];
  /** The morning's league business is done for this day ("season:day"). */
  morn?: string;
  /** How hot the player market is (market.ts heatOf). */
  market?: { heat: number };
  tradeLog?: TradeRecord[];
  /** The starting league's ratings by rank (progress.ts anchorLeague) and the pack's public draft board. */
  norm?: Record<string, number[]>;
  raw?: { rk: number; n: string; p: HPlayer["p"]; club: string; lg: string }[];
  /** Lottery winners by season (a team can't win more than twice in five years). */
  lotto?: [number, number][];
}

// ---------------------------------------------------------------- lookups

const maps = new WeakMap<HSave, { n: number; first: string; m: Map<string, HPlayer> }>();
/** Player by id (rebuilt when the player list changes). */
export function playerMap(save: HSave): Map<string, HPlayer> {
  const c = maps.get(save);
  const first = save.players[0]?.id ?? "";
  const last = save.players[save.players.length - 1]?.id ?? "";
  if (c && c.n === save.players.length && c.first === first + last) return c.m;
  const m = new Map<string, HPlayer>();
  for (const p of save.players) m.set(p.id, p);
  maps.set(save, { n: save.players.length, first: first + last, m });
  return m;
}
export const playerOf = (save: HSave, id: string) => playerMap(save).get(id);
export const rosterOf = (save: HSave, t: number) => save.players.filter((p) => p.t === t && (p.st === "nhl" || p.st === "ir" || p.st === "ltir"));
export const activeOf = (save: HSave, t: number) => save.players.filter((p) => p.t === t && p.st === "nhl");

/** Calendar date of a day of the season. */
export function dateOf(save: Pick<HSave, "start">, day: number): Date {
  return new Date(Date.parse(save.start + "T12:00:00Z") + day * 86400000);
}
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Tue, Dec 22". */
export function dayText(save: Pick<HSave, "start">, day: number): string {
  const d = dateOf(save, day);
  return `${DOW[d.getUTCDay()]}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

// ---------------------------------------------------------------- a new save

export interface NewSaveOpts {
  slot: number;
  team: number;
  seed: number;
  diff?: Difficulty;
  firing?: boolean;
  now?: number;
}

export function newSave(pack: HPack, opts: NewSaveOpts): HSave {
  const players = JSON.parse(JSON.stringify(pack.players)) as HPlayer[];
  const now = opts.now ?? 0;
  const save: HSave = {
    v: SAVE_VERSION,
    slot: opts.slot,
    seed: opts.seed >>> 0,
    created: now,
    updated: now,
    team: opts.team,
    season: pack.season,
    day: pack.day,
    phase: "season",
    start: pack.start,
    end: pack.end,
    deadline: pack.deadline,
    allStar: pack.allStar,
    cap: capFor(pack.season),
    teams: JSON.parse(JSON.stringify(pack.teams)) as HTeam[],
    players,
    schedule: JSON.parse(JSON.stringify(pack.schedule)) as HGame[],
    stats: JSON.parse(JSON.stringify(pack.stats)) as Record<string, HStat>,
    post: {},
    pre: JSON.parse(JSON.stringify(pack.career)) as Record<string, HStat>,
    car: {},
    tst: pack.teams.map(zeroTeam),
    lg: zeroLeague(),
    lines: { f: [], d: [], g: [], pp: [], pk: [] },
    chem: {},
    picks: JSON.parse(JSON.stringify(pack.picks)) as HPick[],
    dead: pack.dead.map((d) => ({ t: d.t, n: d.n, s: pack.season, amt: [...d.amt] })),
    paid: pack.teams.map(() => 0),
    coaches: JSON.parse(JSON.stringify(pack.coaches)) as HCoach[],
    waivers: [],
    claims: [],
    news: [],
    boxes: {},
    call: {},
    last: pack.teams.map(() => -9),
    gstr: pack.teams.map(() => 0),
    history: [],
    assist: { roster: true, lines: true },
    settings: { diff: opts.diff ?? "realistic", firing: opts.firing ?? true, ...(opts.diff === "sandbox" ? { sandbox: true } : {}) },
    targets: pack.targets,
    names: pack.names,
    clubs: pack.clubs,
    raw: pack.prospects,
  };
  seedTraits(save);
  save.lines = autoLines(activeOf(save, save.team), save.coaches[save.team]);
  // Last day each team played, from the real results.
  for (const g of save.schedule)
    if (g.hs != null) {
      save.last[g.h] = Math.max(save.last[g.h] as number, g.d);
      save.last[g.a] = Math.max(save.last[g.a] as number, g.d);
    }
  return save;
}

// ---------------------------------------------------------------- standings

export interface Row {
  t: number;
  gp: number;
  w: number;
  l: number;
  otl: number;
  pts: number;
  /** Regulation wins, and regulation plus overtime wins (shootouts left out): the tiebreakers. */
  rw: number;
  row: number;
  gf: number;
  ga: number;
  /** Last ten as "7-2-1", and the current streak as "W3". */
  l10: string;
  strk: string;
  home: [number, number, number];
  away: [number, number, number];
}

const tables = new WeakMap<HGame[], { n: number; rows: Row[] }>();
/** The table. Kept until another game is final, since trades and offers ask for it hundreds of times a day. */
export function standings(save: Pick<HSave, "schedule" | "teams">): Row[] {
  let n = 0;
  for (const g of save.schedule) if (g.hs != null) n++;
  const hit = tables.get(save.schedule);
  if (hit && hit.n === n) return hit.rows;
  const rows = tally(save);
  tables.set(save.schedule, { n, rows });
  return rows;
}
function tally(save: Pick<HSave, "schedule" | "teams">): Row[] {
  const rows: Row[] = save.teams.map((_, t) => ({ t, gp: 0, w: 0, l: 0, otl: 0, pts: 0, rw: 0, row: 0, gf: 0, ga: 0, l10: "", strk: "", home: [0, 0, 0], away: [0, 0, 0] }));
  const recent: string[][] = save.teams.map(() => []);
  for (const g of save.schedule) {
    if (g.hs == null || g.as == null) continue;
    const hw = g.hs > g.as;
    for (const side of [0, 1] as const) {
      const t = side === 0 ? g.h : g.a;
      const r = rows[t] as Row;
      const won = side === 0 ? hw : !hw;
      const ha = side === 0 ? r.home : r.away;
      r.gp++;
      r.gf += side === 0 ? g.hs : g.as;
      r.ga += side === 0 ? g.as : g.hs;
      if (won) {
        r.w++;
        r.pts += PTS_WIN;
        if (!g.ot) r.rw++;
        if (g.ot !== 2) r.row++;
        ha[0]++;
        (recent[t] as string[]).push("W");
      } else if (g.ot) {
        r.otl++;
        r.pts += PTS_OTL;
        ha[2]++;
        (recent[t] as string[]).push("O");
      } else {
        r.l++;
        ha[1]++;
        (recent[t] as string[]).push("L");
      }
    }
  }
  rows.forEach((r, t) => {
    const rec = recent[t] as string[];
    const ten = rec.slice(-10);
    r.l10 = `${ten.filter((x) => x === "W").length}-${ten.filter((x) => x === "L").length}-${ten.filter((x) => x === "O").length}`;
    const lastRes = rec[rec.length - 1];
    if (lastRes) {
      let n = 0;
      for (let i = rec.length - 1; i >= 0 && rec[i] === lastRes; i--) n++;
      r.strk = `${lastRes === "O" ? "OT" : lastRes}${n}`;
    }
  });
  return rows;
}

/** Standings order: points, then points percentage, regulation wins, regulation + overtime wins, wins, goal difference. */
export function compareRows(a: Row, b: Row): number {
  const pa = a.gp ? a.pts / a.gp : 0;
  const pb = b.gp ? b.pts / b.gp : 0;
  return b.pts - a.pts || pb - pa || b.rw - a.rw || b.row - a.row || b.w - a.w || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.t - b.t;
}
/** League order, best first (ranked by points percentage while teams have played different numbers of games). */
export function leagueOrder(rows: Row[]): Row[] {
  return [...rows].sort((a, b) => {
    const pa = a.gp ? a.pts / a.gp : 0;
    const pb = b.gp ? b.pts / b.gp : 0;
    return pb - pa || compareRows(a, b);
  });
}

/** The eight playoff teams of a conference in bracket order: [winner 1, wild card 2, 2nd, 3rd] of the better division winner's side, then the other division. */
export function playoffField(save: Pick<HSave, "schedule" | "teams">, conf: "East" | "West", rows = standings(save)): { field: number[]; wild: number[]; divs: Record<string, number[]> } {
  const inConf = rows.filter((r) => (save.teams[r.t] as HTeam).conf === conf);
  const divs: Record<string, number[]> = {};
  for (const r of [...inConf].sort(compareRows)) (divs[(save.teams[r.t] as HTeam).div] ??= []).push(r.t);
  const names = Object.keys(divs);
  const top3 = names.map((d) => (divs[d] as number[]).slice(0, 3));
  const taken = new Set(top3.flat());
  const wild = [...inConf].sort(compareRows).filter((r) => !taken.has(r.t)).slice(0, 2).map((r) => r.t);
  const rowOf = (t: number) => rows[t] as Row;
  // The better division winner plays the second wild card.
  const order = [0, 1].sort((x, y) => compareRows(rowOf((top3[x] as number[])[0] as number), rowOf((top3[y] as number[])[0] as number)));
  const A = top3[order[0] as number] as number[];
  const B = top3[order[1] as number] as number[];
  const field = [A[0], wild[1], A[1], A[2], B[0], wild[0], B[1], B[2]] as number[];
  return { field, wild, divs };
}

// ---------------------------------------------------------------- playing a game

/** Coach's system and grades as small pushes on the engine. */
function coachMods(save: HSave, t: number): SideMods {
  const c = save.coaches[t];
  if (!c) return {};
  // A coach's grades come from his team's results, which already reflect its players, so they count for half.
  const m: SideMods = { off: (c.off - 73) / 32, def: (c.def - 73) / 32, pp: (c.st - 73) / 24, pk: (c.st - 73) / 28 };
  if (c.sys === "forecheck") m.pace = 1.035;
  if (c.sys === "structure") {
    m.pace = 0.965;
    m.def = (m.def ?? 0) + 0.5;
  }
  if (c.sys === "speed") m.off = (m.off ?? 0) + 0.4;
  if (c.sys === "heavy") {
    m.hit = 1.22;
    m.pen = 1.08;
    m.def = (m.def ?? 0) + 0.25;
  }
  // A roster built for the system plays a little better in it (even across the league, so nothing inflates).
  const fit = systemFit(save, t) * 0.35;
  m.off = (m.off ?? 0) + fit;
  m.def = (m.def ?? 0) + fit;
  return m;
}

/** Who starts in goal tonight: the backup takes the second night of back-to-backs and a turn now and then. */
function goalieFor(save: HSave, t: number, lines: Lines, day: number, playoff: boolean, rngU: number): Lines {
  const g0 = playerOf(save, lines.g[0] ?? "");
  const g1 = playerOf(save, lines.g[1] ?? "");
  if (!g0 || !g1 || !canPlay(g1)) return lines;
  if (!canPlay(g0)) return { ...lines, g: [g1.id, g0.id] };
  if (playoff) return lines;
  const b2b = (save.last[t] ?? -9) === day - 1;
  const streak = save.gstr[t] ?? 0;
  const close = g1.ovr >= g0.ovr - 2;
  const rest = b2b ? 0.88 : streak >= 6 ? 0.7 : streak >= 4 ? 0.3 : close ? 0.4 : 0.1;
  return rngU < rest ? { ...lines, g: [g1.id, g0.id] } : lines;
}

/** The line sheet a team uses on a day (yours is kept and repaired; computer teams set theirs fresh). */
export function linesFor(save: HSave, t: number): Lines {
  const roster = activeOf(save, t);
  if (t === save.team) {
    save.lines = repairLines(save.lines, roster, save.coaches[t]);
    return save.lines;
  }
  return autoLines(roster, save.coaches[t]);
}

function sideIn(save: HSave, t: number, g: HGame, playoff: boolean, rngU: number): SideIn {
  const map = playerMap(save);
  const base = linesFor(save, t);
  const lines = goalieFor(save, t, base, g.d, playoff, rngU);
  const mod = coachMods(save, t);
  const b2b = (save.last[t] ?? -9) === g.d - 1;
  if (b2b) {
    mod.off = (mod.off ?? 0) - 0.5;
    mod.def = (mod.def ?? 0) - 0.8;
    // A goalie on back-to-back nights is the one who is really tired.
    const started = playerOf(save, lines.g[0] ?? "");
    if (started && (save.gstr[t] ?? 0) > 0 && lines.g[0] === base.g[0]) mod.g = -1.6;
  }
  if (t === save.team) {
    mod.lf = lines.f.map((ids, i) => lineChem(ids.map((id) => map.get(id)).filter(Boolean) as HPlayer[], i, save.chem[unitKey(ids)] ?? 0).pct);
    mod.ld = lines.d.map((ids) => pairChem(ids.map((id) => map.get(id)).filter(Boolean) as HPlayer[], save.chem[unitKey(ids)] ?? 0).pct);
    const d = save.settings.diff;
    const tilt = d === "casual" ? 1 : d === "shark" ? -1 : 0;
    mod.off = (mod.off ?? 0) + tilt;
    mod.def = (mod.def ?? 0) + tilt;
    // Team mood moves effort a little.
    const mood = moodOf(save, t);
    mod.off = (mod.off ?? 0) + (mood - 60) / 60;
  } else {
    // A computer team's lines are settled: the same credit a line of yours earns by playing together.
    mod.lf = [2.5, 2.5, 2.5, 2.5];
    mod.ld = [2, 2, 2];
  }
  const by = (id: string): HPlayer | undefined => {
    const p = map.get(id);
    if (!p || !playoff || !hasStage(p)) return p;
    // Big Stage: a Franchise player who has earned it is better when it matters most.
    const a = { ...p.a } as Record<string, number>;
    for (const k of ["sht", "pas", "ofs", "gre", "gco"]) if (a[k] != null) a[k] = Math.min(99, (a[k] as number) + 3);
    return { ...p, a };
  };
  return { lines, by, mod };
}

/** Average morale of a team's NHL roster (60 = fine). */
export function moodOf(save: HSave, t: number): number {
  let sum = 0;
  let n = 0;
  for (const p of save.players)
    if (p.t === t && p.st === "nhl") {
      sum += p.mo ?? 60;
      n++;
    }
  return n ? sum / n : 60;
}

export function gameOpts(save: HSave, g: HGame): GameOpts {
  const rng = makeRng(mixSeed(save.seed, `pre:${g.id}`));
  const playoff = !!g.po;
  return { seed: mixSeed(save.seed, g.id), home: sideIn(save, g.h, g, playoff, rng.next()), away: sideIn(save, g.a, g, playoff, rng.next()), playoff };
}

/** Play a game to the end with any bench plans you gave (your side only). */
export function playGame(save: HSave, g: HGame): Box {
  const sim = new HockeySim(gameOpts(save, g));
  const plans = save.call[g.id];
  const mine: 0 | 1 | -1 = g.h === save.team ? 0 : g.a === save.team ? 1 : -1;
  for (let p = 0; p < 3; p++) {
    if (mine >= 0) sim.setPlan(mine as 0 | 1, plans?.[p]);
    sim.playPeriod();
  }
  if (!sim.done) {
    if (mine >= 0) sim.setPlan(mine as 0 | 1, plans?.[3]);
    sim.overtime();
  }
  return sim.box();
}

/** Where it hurts: [name, shortest and longest time out it makes sense for, in days]. Teams say upper or lower body; the desk says a bit more. */
const INJURIES: [string, number, number][] = [
  ["Upper body, shoulder", 6, 999],
  ["Upper body, wrist", 5, 75],
  ["Upper body, hand", 4, 60],
  ["Upper body, concussion", 5, 120],
  ["Upper body, ribs", 4, 35],
  ["Upper body, back", 2, 50],
  ["Lower body, knee", 8, 999],
  ["Lower body, ankle", 5, 75],
  ["Lower body, groin", 3, 45],
  ["Lower body, hip", 6, 999],
  ["Lower body, foot", 3, 55],
  ["Lower body, bruise", 1, 9],
];
function rollInjuries(save: HSave, g: HGame, box: Box): NewsItem[] {
  const out: NewsItem[] = [];
  const rng = makeRng(mixSeed(save.seed, `inj:${g.id}`));
  const map = playerMap(save);
  for (const s of [0, 1] as const) {
    const t = s === 0 ? g.h : g.a;
    const lines = { ...box.sk[s], ...box.gl[s] };
    for (const id of Object.keys(lines)) {
      const p = map.get(id);
      const toi = lines[id]?.toi ?? 0;
      const u = rng.next();
      const v = rng.next();
      if (!p || p.inj || toi <= 0) continue;
      const risk = 0.0135 * Math.pow(Math.min(1.6, toi / 960), 0.6) * (p.age >= 33 ? 1.2 : 1) * (p.p === "G" ? 0.6 : 1) * (g.po ? 0.8 : 1);
      if (u >= risk) continue;
      const d = v < 0.45 ? 2 + Math.floor(rng.next() * 6) : v < 0.75 ? 8 + Math.floor(rng.next() * 14) : v < 0.92 ? 22 + Math.floor(rng.next() * 39) : v < 0.98 ? 61 + Math.floor(rng.next() * 60) : 999;
      const fits = INJURIES.filter((x) => d >= x[1] && d <= x[2]);
      const kind = (fits[Math.floor(rng.next() * fits.length)] ?? (INJURIES[0] as [string, number, number]))[0];
      p.inj = { t: kind, d };
      const how = d >= 900 ? "is out for the season" : d >= 22 ? `is out about ${Math.round(d / 7)} weeks` : d >= 8 ? `is out ${Math.round(d / 7) || 1} to ${Math.round(d / 7) + 1} weeks` : "is day to day";
      out.push({ s: save.season, d: g.d, k: "injury", t: `${p.n} (${(save.teams[t] as HTeam).ab}) ${how} (${kind.toLowerCase()}).`, tm: t, p: p.id });
    }
  }
  return out;
}

export interface GameReport {
  g: HGame;
  box: Box;
  news: NewsItem[];
  dev: DevEvent[];
}

/** Book a finished game: the score, every stat line, team totals, injuries, games of proof and your line chemistry. */
export function commitGame(save: HSave, g: HGame, box: Box): GameReport {
  g.hs = box.score[0];
  g.as = box.score[1];
  if (box.ot) g.ot = box.ot;
  const playoff = !!g.po;
  const into = playoff ? save.post : save.stats;
  const map = playerMap(save);
  const dev: DevEvent[] = [];
  for (const s of [0, 1] as const) {
    const t = s === 0 ? g.h : g.a;
    const o = s === 0 ? 1 : 0;
    for (const [id, line] of Object.entries(box.sk[s])) {
      if (!(line.toi ?? 0)) continue;
      addStat((into[id] ??= {}), line);
      const p = map.get(id);
      if (p) {
        p.gpn++;
        credit(p, 0.55, 1, t === save.team ? dev : undefined);
      }
    }
    for (const [id, line] of Object.entries(box.gl[s])) {
      if (!(line.toi ?? 0)) continue;
      addStat((into[id] ??= {}), line);
      const p = map.get(id);
      if (p) {
        p.gpn++;
        credit(p, 0.9, 1, t === save.team ? dev : undefined);
      }
    }
    if (!playoff) {
      const tt = save.tst[t] as TeamTotals;
      const mine = box.tm[s];
      const theirs = box.tm[o];
      tt.sf += box.sog[s].reduce((a, b) => a + b, 0);
      tt.sa += box.sog[o].reduce((a, b) => a + b, 0);
      tt.ppg += mine.ppg;
      tt.ppn += mine.ppn;
      tt.pkga += theirs.ppg;
      tt.pkn += theirs.ppn;
      tt.hit += mine.hit;
      tt.blk += mine.blk;
      tt.pim += mine.pim;
      tt.fow += mine.fow;
      tt.fot += mine.fow + theirs.fow;
    }
    // The number one goalie's run of starts.
    const starter = Object.keys(box.gl[s])[0];
    const sheet = t === save.team ? save.lines : null;
    const top = sheet ? sheet.g[0] : rosterOf(save, t).filter((p) => p.p === "G").sort((a, b) => b.ovr - a.ovr)[0]?.id;
    save.gstr[t] = starter === top ? (save.gstr[t] ?? 0) + 1 : 0;
    save.last[t] = g.d;
  }
  if (!playoff) {
    const L = save.lg;
    L.games++;
    const so = box.ot === 2 ? 1 : 0;
    L.goals += box.score[0] + box.score[1] - so;
    L.sog += box.sog[0].reduce((a, b) => a + b, 0) + box.sog[1].reduce((a, b) => a + b, 0);
    for (const s of [0, 1] as const) {
      L.ppg += box.tm[s].ppg;
      L.ppn += box.tm[s].ppn;
      L.pim += box.tm[s].pim;
      L.hits += box.tm[s].hit;
      L.blk += box.tm[s].blk;
      for (const line of Object.values(box.sk[s])) L.ast += line.a ?? 0;
      for (const line of Object.values(box.gl[s])) L.shut += line.so ?? 0;
    }
    if (box.ot) L.ot++;
    if (so) L.so++;
    L.en += box.ev.filter((e) => e.k === "g" && e.str === "en").length;
  }
  if (g.h === save.team || g.a === save.team) {
    save.boxes[g.id] = box;
    const ids = Object.keys(save.boxes);
    if (ids.length > 14) for (const id of ids.slice(0, ids.length - 14)) delete save.boxes[id];
    delete save.call[g.id];
    for (const row of [...save.lines.f, ...save.lines.d]) {
      const key = unitKey(row);
      if (key) save.chem[key] = Math.min(99, (save.chem[key] ?? 0) + 1);
    }
    // Forget units that no longer exist.
    const live = new Set([...save.lines.f, ...save.lines.d].map(unitKey));
    for (const k of Object.keys(save.chem)) if (!live.has(k) && (save.chem[k] ?? 0) < 8) delete save.chem[k];
  }
  const news = rollInjuries(save, g, box);
  return { g, box, news, dev };
}

/** Every game on a day that hasn't been played. */
export function gamesOn(save: HSave, day: number): HGame[] {
  if (save.phase === "playoffs") return (save.po?.games ?? []).filter((g) => g.d === day && g.hs == null);
  return save.schedule.filter((g) => g.d === day && g.hs == null);
}
/** Your next game (regular season or playoffs). */
export function nextGame(save: HSave): HGame | undefined {
  const list = save.phase === "playoffs" ? (save.po?.games ?? []) : save.schedule;
  let best: HGame | undefined;
  for (const g of list) if (g.hs == null && (g.h === save.team || g.a === save.team) && g.d >= save.day && (!best || g.d < best.d)) best = g;
  return best;
}
export const regularSeasonDone = (save: HSave) => !save.schedule.some((g) => g.hs == null);

/** Heal a day: everyone hurt gets a day closer. Returns the players who are ready again. */
export function healDay(save: HSave): HPlayer[] {
  const back: HPlayer[] = [];
  for (const p of save.players) {
    if (!p.inj) continue;
    if (p.inj.d < 900) p.inj.d--;
    if (p.inj.d <= 0) {
      delete p.inj;
      back.push(p);
    }
  }
  return back;
}

/** Play today's games and book them. The calendar is moved by the caller (flow.ts). */
export function playDay(save: HSave): GameReport[] {
  const out: GameReport[] = [];
  for (const g of gamesOn(save, save.day)) out.push(commitGame(save, g, playGame(save, g)));
  return out;
}

// ---------------------------------------------------------------- playoffs

/** Seed the bracket from the final standings. */
export function startPlayoffs(save: HSave) {
  const rows = standings(save);
  const first: Series[] = [];
  for (const conf of ["East", "West"] as const) {
    const { field } = playoffField(save, conf, rows);
    for (let i = 0; i < 8; i += 2) {
      const a = field[i] as number;
      const b = field[i + 1] as number;
      // Home ice goes to the division seed (the wild card and the third-place team travel).
      first.push({ hi: a, lo: b, w: [0, 0] });
    }
  }
  save.phase = "playoffs";
  save.po = { round: 1, start: save.end + 3, rounds: [first], games: [] };
  save.post = {};
  save.day = Math.max(save.day, save.end + 1);
  schedulePlayoffGames(save);
}

const HOME_GAMES = [1, 2, 5, 7];
function schedulePlayoffGames(save: HSave) {
  const po = save.po as Playoffs;
  const list = po.rounds[po.round - 1] as Series[];
  list.forEach((s, i) => {
    const played = s.w[0] + s.w[1];
    if (s.w[0] >= 4 || s.w[1] >= 4) return;
    const gn = played + 1;
    const id = `${save.season}P${po.round}${i}${gn}`;
    if (po.games.some((g) => g.id === id)) return;
    const hiHome = HOME_GAMES.includes(gn);
    po.games.push({ id, d: po.start + played * 2, h: hiHome ? s.hi : s.lo, a: hiHome ? s.lo : s.hi, po: po.round, gn });
  });
}

/** After a playoff game day: update each series, build the next round when this one is done. Returns true when the Cup has been won. */
export function afterPlayoffDay(save: HSave): boolean {
  const po = save.po as Playoffs;
  const list = po.rounds[po.round - 1] as Series[];
  list.forEach((s) => {
    s.w = [0, 0];
  });
  for (const g of po.games) {
    if (g.po !== po.round || g.hs == null || g.as == null) continue;
    const s = list.find((x) => (x.hi === g.h && x.lo === g.a) || (x.hi === g.a && x.lo === g.h)) as Series;
    const winner = g.hs > g.as ? g.h : g.a;
    s.w[winner === s.hi ? 0 : 1]++;
  }
  const done = list.every((s) => s.w[0] >= 4 || s.w[1] >= 4);
  if (!done) {
    schedulePlayoffGames(save);
    return false;
  }
  const winners = list.map((s) => (s.w[0] >= 4 ? s.hi : s.lo));
  if (winners.length === 1) {
    po.champ = winners[0] as number;
    return true;
  }
  const rows = standings(save);
  const next: Series[] = [];
  for (let i = 0; i < winners.length; i += 2) {
    const a = winners[i] as number;
    const b = winners[i + 1] as number;
    const better = compareRows(rows[a] as Row, rows[b] as Row) <= 0 ? a : b;
    next.push({ hi: better, lo: better === a ? b : a, w: [0, 0] });
  }
  const lastDay = Math.max(...po.games.filter((g) => g.po === po.round).map((g) => g.d));
  po.rounds.push(next);
  po.round++;
  po.start = Math.max(save.day, lastDay) + 2;
  schedulePlayoffGames(save);
  return false;
}

/** How far a team went: 0 missed the playoffs, 1–4 lost in that round, 5 won the Cup. */
export function playoffFinish(save: HSave): number[] {
  const out = save.teams.map(() => 0);
  const po = save.po;
  if (!po) return out;
  po.rounds.forEach((list, r) => {
    for (const s of list) {
      out[s.hi] = Math.max(out[s.hi] as number, r + 1);
      out[s.lo] = Math.max(out[s.lo] as number, r + 1);
    }
  });
  if (po.champ != null) out[po.champ] = 5;
  return out;
}

export const ROUND_NAME = ["First round", "Second round", "Conference final", "Stanley Cup Final"];
export { seasonStartDate };
