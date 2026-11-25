/**
 * Rebuild — a save, its season and the NFL calendar logic. Pure.
 *
 * A save is plain data (stored on the device, later synced): the league's
 * players, depth charts, schedule, results and stats. Every game is simulated
 * from mixSeed(save.seed, game id), so simming the same game from the same
 * rosters always gives the same result and a reopened app can't reroll it.
 */
import { makeRng, mixSeed } from "../games/rng";
import { autoDepth, cleanDepth, lineupFrom } from "./depth";
import type { RebuildPack } from "./pack";
import { aiRosterUpkeep, healWeek, processWaivers, rollInjuries } from "./office";
import { simGame, type GameResult, type PlayLog, type TeamBox } from "./sim";
import { aiTrades } from "./trade";
import type { DepthChart, Player, ScheduledGame, StatKey, StatLine, Team } from "./types";

export const SAVE_VERSION = 2;
export const SAVE_SLOTS = 3;

/** Week numbers after the regular season. */
export const WILD_CARD = 19;
export const DIVISIONAL = 20;
export const CONFERENCE = 21;
export const SUPER_BOWL = 22;
export const SEASON_OVER = 23;

export type Difficulty = "casual" | "realistic" | "shark";

export interface SaveSettings {
  difficulty: Difficulty;
  /** Owner can fire the GM (later phases). */
  firing: boolean;
  /** Sandbox: rating edits and forced moves allowed. */
  sandbox: boolean;
}

export interface BoxScore {
  team: [TeamBox, TeamBox];
  players: Record<string, StatLine>;
  side: Record<string, 0 | 1>;
}

export interface RebuildSave {
  v: number;
  slot: number;
  created: number;
  updated: number;
  /** Pack the save started from. */
  packBuilt: string;
  season: number;
  /** Next week to play (1–18 regular season, 19–22 playoffs, 23 = season over). */
  week: number;
  /** The user's team index. */
  team: number;
  seed: number;
  settings: SaveSettings;
  teams: Team[];
  players: Player[];
  /** Depth chart per team index. */
  depth: DepthChart[];
  schedule: ScheduledGame[];
  /** Season totals by player id (real stats before the save + simulated games). */
  stats: Record<string, StatLine>;
  /** Box scores of simulated games by game id. */
  box: Record<string, BoxScore>;
  /** Play-by-play of the user's games by game id. */
  plays: Record<string, PlayLog[]>;
  /** Super Bowl winner once the season is over. */
  champion?: number;
  // ---- front office (Phase 2) ----
  /** This season's salary cap ($K). */
  cap: number;
  /** Cap room each team carried over into this season ($K). */
  carry: number[];
  /** Dead money still on the books. */
  dead: DeadCharge[];
  /** Draft picks this season and the next two. */
  picks: DraftPick[];
  /** Everything that happened, newest last. */
  tx: Transaction[];
  /** Players waived this week; claims are settled when the week is played. */
  waivers: WaiverEntry[];
  /** Players the user put a claim in for. */
  claims: string[];
  /** Last week trades are allowed before the season's deadline passes. */
  deadline: number;
}

export interface DeadCharge {
  t: number;
  s: number;
  amt: number;
  id: string;
  n: string;
}

export interface DraftPick {
  /** Draft year. */
  s: number;
  r: number;
  /** Team the pick originally belonged to. */
  o: number;
  /** Team that owns it now. */
  own: number;
}

export type TxKind = "cut" | "sign" | "trade" | "claim" | "ir" | "activate" | "promote" | "demote" | "restructure" | "injury" | "waive";

export interface Transaction {
  s: number;
  w: number;
  /** Teams involved. */
  t: number[];
  k: TxKind;
  txt: string;
  ids?: string[];
}

export interface WaiverEntry {
  id: string;
  /** Team that waived him. */
  from: number;
  /** Week placed. */
  w: number;
  /** Going back to the practice squad if nobody claims him. */
  ps?: 1;
  /** Salary the old team already paid him this season (it keeps that, plus his bonus, if he's claimed). */
  dead?: number;
}

export const DEFAULT_SETTINGS: SaveSettings = { difficulty: "realistic", firing: true, sandbox: false };

/** Start a save from the pack at "today": real rosters, real results so far. */
export function newSave(pack: RebuildPack, team: number, slot: number, seed: number, settings: SaveSettings = DEFAULT_SETTINGS): RebuildSave {
  const players: Player[] = pack.players.map((p) => ({ ...p, a: { ...p.a } }));
  const depth = pack.teams.map((_, t) => autoDepth(players.filter((p) => p.t === t)));
  const now = Date.now();
  return {
    v: SAVE_VERSION,
    slot,
    created: now,
    updated: now,
    packBuilt: pack.built,
    season: pack.season,
    week: pack.week,
    team,
    seed: seed >>> 0,
    settings: { ...settings },
    teams: pack.teams.map((t) => ({ ...t })),
    players,
    depth,
    schedule: pack.schedule.map((g) => ({ ...g })),
    stats: Object.fromEntries(Object.entries(pack.stats).map(([k, v]) => [k, { ...v }])),
    box: {},
    plays: {},
    cap: pack.cap,
    carry: [...pack.capCarry],
    dead: [],
    picks: startingPicks(pack.season, pack.teams.length),
    tx: [],
    waivers: [],
    claims: [],
    // The real deadline is week 9; a save started later gets two weeks to deal.
    deadline: Math.max(TRADE_DEADLINE, pack.week + 1),
  };
}

export const TRADE_DEADLINE = 9;

/** Seven rounds for this season's draft and the next two. */
export function startingPicks(season: number, teams: number): DraftPick[] {
  const out: DraftPick[] = [];
  for (let y = 1; y <= 3; y++) for (let r = 1; r <= 7; r++) for (let t = 0; t < teams; t++) out.push({ s: season + y, r, o: t, own: t });
  return out;
}

/**
 * Bring an older save up to date. Phase 1 saves had no contracts: players
 * take their deal from the current pack by id; anyone not in it gets a minimum deal.
 */
export function migrateSave(save: RebuildSave, pack: RebuildPack): RebuildSave {
  if ((save.v ?? 1) >= SAVE_VERSION) return save;
  const fromPack = new Map(pack.players.map((p) => [p.id, p]));
  for (const p of save.players) {
    const src = fromPack.get(p.id);
    if (!p.k && src?.k) p.k = { ...src.k, base: [...src.k.base], pro: [...src.k.pro], gtd: [...src.k.gtd] };
    if (!p.k) p.k = { s: save.season, base: [885], pro: [0], gtd: [0] };
  }
  const have = new Set(save.players.map((p) => p.id));
  for (const p of pack.players) if (p.st === "fa" && !have.has(p.id)) save.players.push({ ...p, a: { ...p.a } });
  save.cap = pack.cap;
  save.carry = [...pack.capCarry];
  save.dead = [];
  save.picks = startingPicks(save.season, save.teams.length);
  save.tx = [];
  save.waivers = [];
  save.claims = [];
  save.deadline = Math.max(TRADE_DEADLINE, save.week + 1);
  save.v = SAVE_VERSION;
  return save;
}

export const rosterOf = (save: RebuildSave, t: number) => save.players.filter((p) => p.t === t);

export const playerMap = (save: RebuildSave) => new Map(save.players.map((p) => [p.id, p]));

export function depthOf(save: RebuildSave, t: number): DepthChart {
  return cleanDepth(save.depth[t], rosterOf(save, t));
}

const SUM_KEYS: StatKey[] = ["gp", "pc", "pa", "py", "ptd", "int", "sk", "sky", "ra", "ry", "rtd", "fum", "tg", "rc", "wy", "wtd", "tk", "tfl", "sks", "dint", "pd", "ff", "dtd", "fgm", "fga", "xpm", "xpa", "pn", "pny", "pi20"];
const MAX_KEYS: StatKey[] = ["rl", "wl", "fgl"];

export function addLine(into: StatLine, line: StatLine) {
  for (const k of SUM_KEYS) {
    const v = line[k];
    if (v) (into[k] as number) = ((into[k] as number | undefined) ?? 0) + v;
  }
  for (const k of MAX_KEYS) {
    const v = line[k];
    if (v != null && (into[k] == null || (into[k] as number) < v)) (into[k] as number) = v;
  }
}

export const isUserGame = (save: RebuildSave, g: ScheduledGame) => g.h === save.team || g.a === save.team;

/** Simulate one scheduled game and write its result into the save. */
export function playGame(save: RebuildSave, g: ScheduledGame): GameResult {
  const homeRoster = rosterOf(save, g.h);
  const awayRoster = rosterOf(save, g.a);
  const home = lineupFrom(depthOf(save, g.h), homeRoster);
  const away = lineupFrom(depthOf(save, g.a), awayRoster);
  const rng = makeRng(mixSeed(save.seed, g.id));
  const keepPlays = isUserGame(save, g);
  const res = simGame(home, away, rng, { keepPlays, playoff: !!g.po, neutral: g.po === 4 });
  g.hs = res.hs;
  g.as = res.as;
  if (res.ot) g.ot = true;
  // Everyone who suited up as a starter gets a game played.
  const appeared = new Set<string>([...home.rating.keys(), ...away.rating.keys(), ...Object.keys(res.players)]);
  for (const id of appeared) {
    const line = { ...(res.players[id] ?? {}), gp: 1 };
    addLine((save.stats[id] ??= {}), line);
  }
  save.box[g.id] = { team: res.team, players: res.players, side: res.side };
  if (keepPlays && res.plays) save.plays[g.id] = res.plays;
  if (save.dead) {
    const byIdMap = playerMap(save);
    rollInjuries(save, g.id, [...appeared].map((id) => byIdMap.get(id)).filter((p): p is Player => !!p && p.t >= 0));
  }
  return res;
}

export const gamesInWeek = (save: RebuildSave, week: number) => save.schedule.filter((g) => g.week === week);

export const isPlayed = (g: ScheduledGame) => g.hs != null && g.as != null;

/** Simulate every unplayed game of the current week, then move the calendar on. */
export function simWeek(save: RebuildSave): ScheduledGame[] {
  if (save.week >= SEASON_OVER) return [];
  const week = save.week;
  const office = !!save.dead;
  if (office) {
    // Before kickoff: waiver claims settle, AI teams tidy their rosters and sometimes deal.
    processWaivers(save);
    aiTrades(save);
    aiRosterUpkeep(save);
  }
  const games = gamesInWeek(save, week).filter((g) => !isPlayed(g));
  for (const g of games) playGame(save, g);
  if (office) healWeek(save, week);
  advanceCalendar(save);
  save.updated = Date.now();
  return games;
}

/** Move to the next week, building the next playoff round when a round ends. */
export function advanceCalendar(save: RebuildSave) {
  while (save.week < SEASON_OVER && gamesInWeek(save, save.week).every(isPlayed)) {
    if (save.week === 18) {
      buildPlayoffRound(save, WILD_CARD);
      save.week = WILD_CARD;
      continue;
    }
    if (save.week >= WILD_CARD && save.week < SUPER_BOWL) {
      buildPlayoffRound(save, save.week + 1);
      save.week++;
      continue;
    }
    if (save.week === SUPER_BOWL) {
      const sb = gamesInWeek(save, SUPER_BOWL)[0];
      if (sb) save.champion = winnerOf(sb) ?? sb.h;
      save.week = SEASON_OVER;
      return;
    }
    save.week++;
  }
}

export function winnerOf(g: ScheduledGame): number | null {
  if (!isPlayed(g)) return null;
  if ((g.hs ?? 0) > (g.as ?? 0)) return g.h;
  if ((g.as ?? 0) > (g.hs ?? 0)) return g.a;
  return null;
}

// ---------------------------------------------------------------- standings

export interface Standing {
  t: number;
  w: number;
  l: number;
  ties: number;
  pf: number;
  pa: number;
  divW: number;
  divL: number;
  divT: number;
  confW: number;
  confL: number;
  confT: number;
  /** Last results, newest last ("W"/"L"/"T"). */
  form: string[];
  pct: number;
}

const pctOf = (w: number, l: number, t: number) => (w + l + t ? (w + 0.5 * t) / (w + l + t) : 0);

export function standings(save: RebuildSave): Standing[] {
  const rows: Standing[] = save.teams.map((_, t) => ({ t, w: 0, l: 0, ties: 0, pf: 0, pa: 0, divW: 0, divL: 0, divT: 0, confW: 0, confL: 0, confT: 0, form: [], pct: 0 }));
  const regular = save.schedule.filter((g) => !g.po && isPlayed(g)).sort((a, b) => a.week - b.week);
  for (const g of regular) {
    const h = rows[g.h] as Standing;
    const a = rows[g.a] as Standing;
    const hs = g.hs ?? 0;
    const as = g.as ?? 0;
    h.pf += hs;
    h.pa += as;
    a.pf += as;
    a.pa += hs;
    const th = save.teams[g.h] as Team;
    const ta = save.teams[g.a] as Team;
    const sameConf = th.conf === ta.conf;
    const sameDiv = sameConf && th.div === ta.div;
    const res = hs > as ? 1 : hs < as ? -1 : 0;
    for (const [row, r] of [[h, res], [a, -res]] as [Standing, number][]) {
      if (r > 0) {
        row.w++;
        row.form.push("W");
        if (sameConf) row.confW++;
        if (sameDiv) row.divW++;
      } else if (r < 0) {
        row.l++;
        row.form.push("L");
        if (sameConf) row.confL++;
        if (sameDiv) row.divL++;
      } else {
        row.ties++;
        row.form.push("T");
        if (sameConf) row.confT++;
        if (sameDiv) row.divT++;
      }
    }
  }
  for (const r of rows) r.pct = pctOf(r.w, r.l, r.ties);
  return rows;
}

/** Head-to-head win pct of `t` against the other teams in `group` (null if they never met). */
function h2h(save: RebuildSave, t: number, group: number[]): number | null {
  let w = 0;
  let l = 0;
  let ties = 0;
  for (const g of save.schedule) {
    if (g.po || !isPlayed(g)) continue;
    const opp = g.h === t ? g.a : g.a === t ? g.h : -1;
    if (opp < 0 || !group.includes(opp)) continue;
    const mine = g.h === t ? (g.hs ?? 0) : (g.as ?? 0);
    const theirs = g.h === t ? (g.as ?? 0) : (g.hs ?? 0);
    if (mine > theirs) w++;
    else if (mine < theirs) l++;
    else ties++;
  }
  return w + l + ties ? pctOf(w, l, ties) : null;
}

/**
 * Order teams the NFL way (simplified): record, head-to-head among the tied
 * teams, division record (same division), conference record, point
 * differential, then a seeded coin flip so the order never changes on reload.
 */
export function rankTeams(save: RebuildSave, rows: Standing[], teams: number[]): number[] {
  const byT = new Map(rows.map((r) => [r.t, r]));
  const sorted = [...teams].sort((a, b) => (byT.get(b)?.pct ?? 0) - (byT.get(a)?.pct ?? 0));
  const out: number[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    const pct = byT.get(sorted[i] as number)?.pct ?? 0;
    while (j < sorted.length && Math.abs((byT.get(sorted[j] as number)?.pct ?? 0) - pct) < 1e-9) j++;
    const tied = sorted.slice(i, j);
    if (tied.length > 1) {
      const sameDiv = tied.every((t) => save.teams[t]?.div === save.teams[tied[0] as number]?.div && save.teams[t]?.conf === save.teams[tied[0] as number]?.conf);
      const key = (t: number): number[] => {
        const r = byT.get(t) as Standing;
        return [h2h(save, t, tied.filter((x) => x !== t)) ?? 0.5, sameDiv ? pctOf(r.divW, r.divL, r.divT) : 0, pctOf(r.confW, r.confL, r.confT), r.pf - r.pa, mixSeed(save.seed, `coin:${t}`) / 4294967296];
      };
      tied.sort((a, b) => {
        const ka = key(a);
        const kb = key(b);
        for (let k = 0; k < ka.length; k++) {
          const d = (kb[k] as number) - (ka[k] as number);
          if (Math.abs(d) > 1e-9) return d;
        }
        return 0;
      });
    }
    out.push(...tied);
    i = j;
  }
  return out;
}

export interface DivisionTable {
  conf: "AFC" | "NFC";
  div: string;
  teams: Standing[];
}

export function divisionTables(save: RebuildSave): DivisionTable[] {
  const rows = standings(save);
  const out: DivisionTable[] = [];
  for (const conf of ["AFC", "NFC"] as const) {
    for (const div of ["East", "North", "South", "West"]) {
      const ids = save.teams.map((t, i) => ({ t, i })).filter((x) => x.t.conf === conf && x.t.div === div).map((x) => x.i);
      out.push({ conf, div, teams: rankTeams(save, rows, ids).map((t) => rows[t] as Standing) });
    }
  }
  return out;
}

/** Seven playoff seeds per conference: four division winners, then three wild cards. */
export function playoffSeeds(save: RebuildSave): Record<"AFC" | "NFC", number[]> {
  const rows = standings(save);
  const tables = divisionTables(save);
  const out = { AFC: [] as number[], NFC: [] as number[] };
  for (const conf of ["AFC", "NFC"] as const) {
    const winners = tables.filter((d) => d.conf === conf).map((d) => d.teams[0]?.t as number);
    const rankedWinners = rankTeams(save, rows, winners);
    const rest = save.teams.map((t, i) => ({ t, i })).filter((x) => x.t.conf === conf && !winners.includes(x.i)).map((x) => x.i);
    const wild = rankTeams(save, rows, rest).slice(0, 3);
    out[conf] = [...rankedWinners, ...wild];
  }
  return out;
}

/** Saved seeds once the regular season is over (so later standings changes can't move them). */
function seedsAtWildCard(save: RebuildSave) {
  return playoffSeeds(save);
}

function buildPlayoffRound(save: RebuildSave, week: number) {
  if (gamesInWeek(save, week).length) return;
  const seeds = seedsAtWildCard(save);
  const add = (h: number, a: number, po: number, conf: string, n: number) =>
    save.schedule.push({ id: `${save.season}_P${po}_${conf}${n}`, week, h, a, po });
  if (week === WILD_CARD) {
    for (const conf of ["AFC", "NFC"] as const) {
      const s = seeds[conf];
      const pairs: [number, number][] = [[1, 6], [2, 5], [3, 4]];
      pairs.forEach(([hi, lo], n) => add(s[hi] as number, s[lo] as number, 1, conf, n));
    }
    return;
  }
  const alive = (conf: "AFC" | "NFC") => {
    const s = seeds[conf];
    const lost = new Set<number>();
    for (const g of save.schedule) {
      if (!g.po || !isPlayed(g)) continue;
      const w = winnerOf(g);
      lost.add(w === g.h ? g.a : g.h);
    }
    return s.filter((t) => !lost.has(t));
  };
  if (week === DIVISIONAL) {
    for (const conf of ["AFC", "NFC"] as const) {
      const left = alive(conf); // in seed order
      // Top seed hosts the lowest seed left; the other two play each other.
      add(left[0] as number, left[3] as number, 2, conf, 0);
      add(left[1] as number, left[2] as number, 2, conf, 1);
    }
    return;
  }
  if (week === CONFERENCE) {
    for (const conf of ["AFC", "NFC"] as const) {
      const left = alive(conf);
      add(left[0] as number, left[1] as number, 3, conf, 0);
    }
    return;
  }
  if (week === SUPER_BOWL) {
    const afc = alive("AFC")[0] as number;
    const nfc = alive("NFC")[0] as number;
    // Home team alternates by year (it's a neutral site either way).
    const afcHome = save.season % 2 === 0;
    add(afcHome ? afc : nfc, afcHome ? nfc : afc, 4, "SB", 0);
  }
}

export const ROUND_NAME: Record<number, string> = { 1: "Wild Card", 2: "Divisional", 3: "Conference Championship", 4: "Super Bowl" };

export function weekLabel(week: number): string {
  if (week <= 18) return `Week ${week}`;
  if (week === WILD_CARD) return "Wild Card";
  if (week === DIVISIONAL) return "Divisional round";
  if (week === CONFERENCE) return "Conference championships";
  if (week === SUPER_BOWL) return "Super Bowl";
  return "Season over";
}

/** The user's next unplayed game (or null between seasons / when eliminated). */
export function nextGame(save: RebuildSave): ScheduledGame | null {
  return save.schedule.filter((g) => isUserGame(save, g) && !isPlayed(g)).sort((a, b) => a.week - b.week)[0] ?? null;
}

/** League leaders for a stat (regular season and playoffs together). */
export function leaders(save: RebuildSave, key: StatKey, n = 10, filter?: (p: Player) => boolean): { p: Player; v: number }[] {
  const byId = playerMap(save);
  const out: { p: Player; v: number }[] = [];
  for (const [id, line] of Object.entries(save.stats)) {
    const v = line[key];
    const p = byId.get(id);
    if (!v || !p || (filter && !filter(p))) continue;
    out.push({ p, v });
  }
  return out.sort((a, b) => b.v - a.v).slice(0, n);
}

/** Team strength summary used on team select and the hub. */
export function teamOverall(save: RebuildSave, t: number): { off: number; def: number; ovr: number } {
  const l = lineupFrom(depthOf(save, t), rosterOf(save, t));
  const r = (p: Player | undefined) => (p ? (l.rating.get(p.id) ?? p.ovr) : 50);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const off = 0.3 * r(l.QB) + 0.08 * r(l.RB[0]) + 0.27 * avg(l.WR.slice(0, 3).map(r)) + 0.08 * r(l.TE[0]) + 0.27 * avg([...l.OT, ...l.IOL].map(r));
  const def = 0.3 * avg([...l.EDGE, ...l.IDL].map(r)) + 0.2 * avg(l.LB.map(r)) + 0.35 * avg(l.CB.map(r)) + 0.15 * avg(l.S.map(r));
  return { off: Math.round(off), def: Math.round(def), ovr: Math.round(0.53 * off + 0.47 * def) };
}

/** Average age of the 22 starters (team select "roster age"). */
export function starterAge(save: RebuildSave, t: number): number {
  const l = lineupFrom(depthOf(save, t), rosterOf(save, t));
  const starters = [l.QB, l.RB[0], ...l.WR.slice(0, 3), l.TE[0], ...l.OT, ...l.IOL, ...l.EDGE, ...l.IDL, ...l.LB, ...l.CB, ...l.S].filter((p): p is Player => !!p);
  return starters.reduce((t2, p) => t2 + p.age, 0) / Math.max(1, starters.length);
}

/**
 * Rebuild difficulty 1–5 for team select: weak, old rosters are the hardest to
 * turn around. (Cap space joins this in Phase 2.)
 */
export function rebuildDifficulty(save: RebuildSave, t: number): number {
  const { ovr } = teamOverall(save, t);
  const age = starterAge(save, t);
  const score = (84 - ovr) * 0.35 + (age - 26.5) * 0.6;
  return Math.max(1, Math.min(5, Math.round(2.5 + score)));
}
