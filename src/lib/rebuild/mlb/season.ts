/**
 * Rebuild MLB — the save, the 162-game calendar, standings and October. Pure and seeded.
 *
 * A save is plain data. Every game is played by engine.ts from mixSeed(save.seed, game id), so a result
 * can't be rerolled and the box score always agrees with the play list. The league's scoring level is
 * re-measured from the players in it at the start of each season (computeBase), which is what keeps
 * year 12 playing like year 1.
 */
import type { DraftState } from "./draft";
import type { Winter } from "./offseason";
import type { Owner } from "./people";
import { makeRng, mixSeed } from "../../games/rng";
import { BallGame, type Ask, type GameResult, type Play } from "./engine";
import { armAvailable, baseOf, buildSide, canPlay, type Base, type TeamCard } from "./lineup";
import type { MlbPack } from "./pack";
import { batterRates, logit, pitcherRates } from "./ratings";
import { accrueDay, aiRoster, getPlayer, orgOf, playerMap, refreshCard, rollInjuries, setOpeningRoster, settleWaivers, touch, type Move } from "./roster";
import { keyDays } from "./rules";
import { credit, seedTraits, type DevEvent } from "./traits";
import { PITCHER_BAT } from "./ratings";
import { isPitcherPos, type BatLine, type MCoach, type MEnv, type MPlayer, type MTeam, type PackGame, type PitLine } from "./types";

export const MLB_SAVE_VERSION = 1;
/** Baseball saves live in slots 200-202 of the Rebuild device storage. */
export const MLB_SLOT0 = 200;
export const MLB_SLOTS = 3;

/** Small corrections so league totals land on the real ones (found with the realism check, never by feel). */
export const CAL = { k: 0.015, bb: 0.045, hr: 0.11, babip: 0 };

export interface GameRec {
  id: number;
  day: number;
  h: number;
  a: number;
  n: number;
  /** Final score (home, away), innings, and the pitchers of record once played. */
  hs?: number;
  as?: number;
  inn?: number;
  wp?: string;
  lp?: string;
  sv?: string;
}
export interface TeamRec {
  w: number;
  l: number;
  rs: number;
  ra: number;
  hw: number;
  hl: number;
  gp: number;
  /** Last ten results, newest last ("WLWWL..."). */
  form: string;
}
export interface BoxScore {
  g: GameRec;
  line: [number[], number[]];
  hits: [number, number];
  errors: [number, number];
  bat: [Record<string, number[]>, Record<string, number[]>];
  pit: [Record<string, number[]>, Record<string, number[]>];
  order: [string[], string[]];
  arms: [string[], string[]];
  plays?: Play[];
}
export interface InboxItem {
  d: number;
  /** roster, injury, waiver, trade, dev, owner, news. */
  k: string;
  t: string;
  id?: string;
}
export interface Series {
  key: string;
  /** Round 0 wild card, 1 division series, 2 league championship, 3 World Series. League 0/1, 2 for the World Series. */
  rd: number;
  lg: number;
  hi: number;
  lo: number;
  w: [number, number];
  len: number;
  games: GameRec[];
}
export interface PostState {
  /** Six seeds per league. */
  seeds: [number[], number[]];
  series: Series[];
  rd: number;
  day: number;
  champ?: number;
}
export interface Settings {
  difficulty: "casual" | "realistic" | "shark" | "sandbox";
  firing: boolean;
}
export interface SeasonSummary {
  y: number;
  champ: number;
  runner: number;
  /** Your club: record, place in the division, how far it went (0 missed ... 5 champion). */
  w: number;
  l: number;
  place: number;
  po: number;
  /** Final records for every club. */
  rec: [number, number][];
  awards?: Record<string, string>;
}

export interface MlbSave {
  v: number;
  sport: "mlb";
  slot: number;
  seed: number;
  created: number;
  updated: number;
  /** Bumped on every roster change (cache key only). */
  rev: number;
  team: number;
  season: number;
  /** Date of Opening Day (YYYY-MM-DD) and the day of the season (0 = Opening Day). */
  day0: string;
  day: number;
  phase: "winter" | "season" | "post" | "over";
  /** Where the winter is (see offseason.ts). */
  stage: string;
  env: MEnv;
  base: Base;
  teams: MTeam[];
  coaches: MCoach[];
  players: MPlayer[];
  /** The schedule template (the real first season); each season is built from it. */
  tmpl: PackGame[];
  asb: [number, number];
  games: GameRec[];
  rec: TeamRec[];
  cards: TeamCard[];
  bat: Record<string, BatLine>;
  pit: Record<string, PitLine>;
  /** Recent outings by pitcher: [day, pitches], newest last. */
  arm: Record<string, [number, number][]>;
  /** Day of each starter's last start. */
  last: Record<string, number>;
  /** Your club's box scores this season (play lists kept for the newest few). */
  box: Record<string, BoxScore>;
  post?: PostState;
  inbox: InboxItem[];
  moves: Move[];
  /** Waiver claims you have put in. */
  claims: string[];
  /** Money still owed to players who were let go: club, season, amount ($K). */
  owed: { t: number; y: number; amt: number; n: string }[];
  history: SeasonSummary[];
  settings: Settings;
  /** Jobs handed to your Assistant GM. */
  assist: Record<string, boolean>;
  /** A game you are managing: its id and the answers so far (saved before each one is played, so it can't be rerolled). */
  call?: { gid: number; answers: string[]; from?: number };
  names: { f: string[]; l: string[] };
  nextId: number;
  steps: MlbPack["steps"];
  /** Winter state (free agency, arbitration, the drafts): see offseason.ts. */
  winter?: Winter;
  /** Owner, goals, job security: see people.ts. */
  owner?: Owner;
  /** 1 = a franchise started on the new owner goals (new look, Dec 31 on). */
  goals2?: 1;
  /** The July draft: see draft.ts. */
  draft?: DraftState;
  /** Clubs that won a lottery pick, by draft year. */
  lotto?: { y: number; top: number[] }[];
  /** Qualifying-offer picks: gained (after which round) and lost (which of the club's picks), by draft year. */
  comp?: { y: number; t: number; after: number }[];
  lost?: { y: number; t: number; n: number }[];
  /** Trade offers other clubs have sent you. */
  offersIn?: { d: number; a: number; b: number; fromA: string[]; fromB: string[]; why: string }[];
  /** The level the league started at (develop.ts keeps it there). */
  norm?: Record<string, number[]>;
  /** What the average hitter-against-pitcher pairing produced in the starting league (strikeouts, walks, home runs on contact). */
  tgt?: { k: number; bb: number; hr: number };
  /** This winter's free-agent price level (1 = full price; lower when clubs have less to spend than players are asking). */
  price?: number;
  news: { y: number; d: number; t: string; k: string; id?: string }[];
}

const emptyRec = (): TeamRec => ({ w: 0, l: 0, rs: 0, ra: 0, hw: 0, hl: 0, gp: 0, form: "" });

export function newSave(pack: MlbPack, team: number, slot: number, seed: number, settings: Partial<Settings> = {}): MlbSave {
  const players: MPlayer[] = pack.players.map((p) => ({ ...p, h: p.h ? ([...p.h] as MPlayer["h"]) : undefined, pt: p.pt ? ([...p.pt] as MPlayer["pt"]) : undefined, c: p.c ? { ...p.c, y: [...p.c.y], o: p.c.o?.map((o) => ({ ...o })) } : undefined, ps: p.ps ? [...p.ps] : undefined, yrs: p.yrs ? p.yrs.map((y) => ({ ...y })) : undefined }) as MPlayer);
  for (const p of players) {
    if (!p.h) delete p.h;
    if (!p.pt) delete p.pt;
    if (!p.c) delete p.c;
    if (!p.ps) delete p.ps;
    if (!p.yrs) delete p.yrs;
  }
  seedTraits(seed, pack.season, players);
  const save: MlbSave = {
    v: MLB_SAVE_VERSION,
    sport: "mlb",
    slot,
    seed,
    created: Date.now(),
    updated: Date.now(),
    rev: 1,
    team,
    season: pack.season,
    day0: pack.day0,
    day: 0,
    phase: "winter",
    stage: "start",
    env: { ...pack.env, sd: { ...pack.env.sd } },
    base: baseOf(pack.env),
    teams: pack.teams.map((t) => ({ ...t, aff: [...t.aff] })),
    coaches: pack.coaches.map((c) => ({ ...c })),
    players,
    tmpl: pack.games,
    asb: pack.asb,
    games: [],
    rec: pack.teams.map(emptyRec),
    cards: [],
    bat: {},
    pit: {},
    arm: {},
    last: {},
    box: {},
    inbox: [],
    moves: [],
    claims: [],
    owed: [],
    history: [],
    settings: { difficulty: "realistic", firing: true, ...settings },
    assist: {},
    names: pack.names,
    nextId: 1,
    steps: pack.steps,
    news: [],
  };
  for (let t = 0; t < save.teams.length; t++) refreshCard(save, t);
  return save;
}

// ---------------------------------------------------------------- season start

export function buildSchedule(save: MlbSave): GameRec[] {
  const flip = (save.history.length % 2) === 1;
  return save.tmpl.map(([id, day, h, a, num]) => ({ id: id + save.history.length * 1_000_000, day, h: flip ? a : h, a: flip ? h : a, n: num }));
}

/**
 * Re-measure the league's baselines from the players who will actually play, so league totals stay on
 * the real ones. The first time (the real rosters the pack was built from) this records what the
 * average matchup produces; every time after, the baselines are solved so the average over every
 * hitter-against-pitcher pairing still produces exactly that, however the mix of players has changed.
 */
export function computeBase(save: MlbSave): Base {
  const env = save.env;
  const map = playerMap(save);
  const bats: [number, number, number][] = [];
  const arms: [number, number, number, number][] = [];
  let bab = 0;
  for (let t = 0; t < save.teams.length; t++) {
    const card = save.cards[t];
    if (!card) continue;
    for (const [id] of card.vr) {
      const p = map.get(id);
      const r = batterRates(p?.h ?? PITCHER_BAT, env);
      bats.push([logit(r.k), logit(r.bb), logit(r.hrc)]);
      bab += r.babip;
    }
    const arm = (id: string, w: number) => {
      const p = map.get(id);
      if (!p?.pt) return;
      const r = pitcherRates(p.pt, env);
      arms.push([logit(r.k), logit(r.bb), logit(r.hrc), w]);
    };
    for (const id of card.rot) arm(id, 11.6);
    for (const [id, role] of card.pen) arm(id, role === "CL" || role === "SU" ? 6 : role === "MID" ? 5 : 4);
  }
  if (!bats.length || !arms.length) return baseOf(env);
  const pw = arms.reduce((n, a) => n + a[3], 0);
  const meanB = (i: 0 | 1 | 2) => bats.reduce((n, b) => n + b[i], 0) / bats.length;
  const meanP = (i: 0 | 1 | 2) => arms.reduce((n, a) => n + a[i] * a[3], 0) / pw;
  // The straight-line baseline: right for the average matchup, a little off once the spread of players changes.
  const flat = [meanB(0) + meanP(0) - logit(env.k) + CAL.k, meanB(1) + meanP(1) - logit(env.bb) + CAL.bb, meanB(2) + meanP(2) - logit(env.hrc) + CAL.hr] as [number, number, number];
  /** League rate for a baseline, and its slope. */
  const rate = (i: 0 | 1 | 2, base: number): [number, number] => {
    let sum = 0, slope = 0;
    for (const b of bats) for (const a of arms) {
      const e = 1 / (1 + Math.exp(-(b[i] + a[i] - base)));
      sum += e * a[3];
      slope += e * (1 - e) * a[3];
    }
    const n = bats.length * pw;
    return [sum / n, slope / n];
  };
  if (!save.tgt) save.tgt = { k: rate(0, flat[0])[0], bb: rate(1, flat[1])[0], hr: rate(2, flat[2])[0] };
  const solve = (i: 0 | 1 | 2, want: number) => {
    let base = flat[i];
    for (let it = 0; it < 4; it++) {
      const [r, sl] = rate(i, base);
      if (Math.abs(r - want) < 1e-5 || sl <= 0) break;
      base += (r - want) / sl;
    }
    return base;
  };
  return { k: solve(0, save.tgt.k), bb: solve(1, save.tgt.bb), hr: solve(2, save.tgt.hr), babip: env.babip - bab / bats.length + CAL.babip };
}

/** Opening Day: rosters down to 26, cards filled, the schedule laid out, the league re-centered. */
export function openSeason(save: MlbSave, opts: { keepMine?: boolean } = {}) {
  for (let t = 0; t < save.teams.length; t++) {
    if (!(t === save.team && opts.keepMine)) setOpeningRoster(save, t);
  }
  save.phase = "season";
  save.stage = "";
  save.day = 0;
  for (const p of save.players) {
    delete p.sd;
    delete p.od;
    delete p.oc;
    delete p.hold;
  }
  settleWaivers(save);
  for (let t = 0; t < save.teams.length; t++) {
    aiRosterSafe(save, t);
    refreshCard(save, t);
  }
  save.base = computeBase(save);
  save.games = buildSchedule(save);
  save.rec = save.teams.map(emptyRec);
  save.bat = {};
  save.pit = {};
  save.arm = {};
  save.last = {};
  save.box = {};
  delete save.post;
  delete save.call;
}

function aiRosterSafe(save: MlbSave, t: number) {
  if (t === save.team && !save.assist["roster"] && save.phase === "season" && save.day > 0) return false;
  return aiRoster(save, t);
}

// ---------------------------------------------------------------- playing games

export const lastDay = (save: MlbSave) => save.games.reduce((m, g) => Math.max(m, g.day), 0);
export const gamesOn = (save: MlbSave, day: number) => save.games.filter((g) => g.day === day);
/** Your next game that hasn't been played (today's, in the regular season or October). */
export function myGameToday(save: MlbSave): GameRec | undefined {
  if (save.phase === "season") return save.games.find((g) => g.day === save.day && g.hs == null && (g.h === save.team || g.a === save.team));
  if (save.phase === "post" && save.post) for (const s of save.post.series) if (s.rd === save.post.rd && (s.hi === save.team || s.lo === save.team)) { const g = s.games.find((x) => x.hs == null && x.day === save.post?.day); if (g) return g; }
  return undefined;
}

function recent(save: MlbSave, id: string): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  const list = save.arm[id];
  if (!list) return out;
  const today = save.phase === "post" ? 1000 + (save.post?.day ?? 0) : save.day;
  for (const [d, np] of list) {
    const ago = today - d;
    if (ago >= 0 && ago <= 3) out[Math.max(0, ago - 1)] = (out[Math.max(0, ago - 1)] as number) + np;
  }
  return out;
}

/** Whose turn it is to start, skipping anyone who can't go. Returns the id and where the rotation points next. */
export function nextStarter(save: MlbSave, t: number): { id: string; next: number } {
  const card = save.cards[t] as TeamCard;
  const map = playerMap(save);
  const today = save.phase === "post" ? 1000 + (save.post?.day ?? 0) : save.day;
  const n = card.rot.length;
  for (let i = 0; i < n; i++) {
    const at = (card.next + i) % n;
    const id = card.rot[at] as string;
    const p = map.get(id);
    const lastStart = save.last[id];
    if (p && canPlay(p, t) && (lastStart == null || today - lastStart >= 4)) return { id, next: (at + 1) % n };
  }
  // Nobody is rested: a bullpen day behind the freshest long man.
  let best = "";
  let rest = -1;
  for (const [id, role] of card.pen) {
    const p = map.get(id);
    if (!p || !canPlay(p, t)) continue;
    const r = recent(save, id);
    const score = (role === "LONG" ? 100 : 0) + (armAvailable(r) ? 50 : 0) - r[0] - r[1];
    if (score > rest) (rest = score), (best = id);
  }
  if (!best) best = card.rot.find((id) => { const p = map.get(id); return !!p && canPlay(p, t); }) ?? card.rot[0] ?? orgOf(save, t).find((p) => isPitcherPos(p.p))?.id ?? "";
  return { id: best, next: card.next };
}

export interface PlayOpts {
  log?: boolean | undefined;
  manage?: 0 | 1 | undefined;
  answers?: string[] | undefined;
  manageFrom?: number | undefined;
  post?: boolean | undefined;
}

function setupGame(save: MlbSave, g: GameRec, opts: PlayOpts): { game: BallGame; sh: { id: string; next: number }; sa: { id: string; next: number } } {
  const map = playerMap(save);
  const sh = nextStarter(save, g.h);
  const sa = nextStarter(save, g.a);
  const hand = (id: string): 0 | 1 => (map.get(id)?.th === "L" ? 0 : 1);
  const rest = { recent: (id: string) => recent(save, id) };
  const home = buildSide(map, orgOf(save, g.h), g.h, save.cards[g.h] as TeamCard, save.coaches[g.h], hand(sa.id), save.env, save.base, rest, save.rec[g.h]?.gp ?? 0, save.season, sh.id, !!opts.post);
  const away = buildSide(map, orgOf(save, g.a), g.a, save.cards[g.a] as TeamCard, save.coaches[g.a], hand(sh.id), save.env, save.base, rest, save.rec[g.a]?.gp ?? 0, save.season, sa.id, !!opts.post);
  const park = save.teams[g.h] as MTeam;
  const game = new BallGame({ seed: mixSeed(save.seed, g.id), home, away, env: save.env, base: save.base, pf: park.pf, pfh: park.pfh, post: opts.post, log: opts.log, manage: opts.manage, answers: opts.answers, manageFrom: opts.manageFrom });
  return { game, sh, sa };
}

/** Start (or resume) a game you manage. Returns the game paused at its next moment, or finished. */
export function openManaged(save: MlbSave, g: GameRec, answers: string[], from?: number): { game: BallGame; ask: Ask | null } {
  const side: 0 | 1 = g.h === save.team ? 1 : 0;
  const { game } = setupGame(save, g, { log: true, manage: side, answers: [...answers], manageFrom: from, post: save.phase === "post" });
  let ask: Ask | null = null;
  let guard = 0;
  while (!game.done && guard++ < 4000) {
    ask = game.step();
    if (ask) break;
  }
  return { game, ask };
}

function addInto(a: number[], b: number[], n: number) {
  for (let i = 0; i < n; i++) a[i] = (a[i] as number) + (b[i] ?? 0);
}

/** Book a finished game: scores, standings, stats, rest, the rotation, injuries, development credit. */
export function bookGame(save: MlbSave, g: GameRec, res: GameResult, starters: { h: { id: string; next: number }; a: { id: string; next: number } }, opts: { post?: boolean | undefined; keepBox?: boolean | undefined } = {}): DevEvent[] {
  g.hs = res.score[1];
  g.as = res.score[0];
  g.inn = res.innings;
  g.wp = res.wp;
  g.lp = res.lp;
  if (res.sv) g.sv = res.sv;
  const today = opts.post ? 1000 + (save.post?.day ?? 0) : save.day;
  const events: DevEvent[] = [];
  const map = playerMap(save);
  if (!opts.post) {
    const rh = save.rec[g.h] as TeamRec;
    const ra = save.rec[g.a] as TeamRec;
    const homeWon = res.score[1] > res.score[0];
    rh.gp++; ra.gp++;
    rh.rs += res.score[1]; rh.ra += res.score[0];
    ra.rs += res.score[0]; ra.ra += res.score[1];
    if (homeWon) (rh.w++, rh.hw++, ra.l++);
    else (ra.w++, rh.l++, rh.hl++);
    rh.form = (rh.form + (homeWon ? "W" : "L")).slice(-10);
    ra.form = (ra.form + (homeWon ? "L" : "W")).slice(-10);
    for (const side of [0, 1] as const) {
      for (const id in res.bat[side]) addInto((save.bat[id] ??= [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), res.bat[side][id] as number[], 16);
      for (const id in res.pit[side]) addInto((save.pit[id] ??= [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), res.pit[side][id] as number[], 16);
    }
  }
  // Rest and the rotation.
  const pitched: Record<string, number> = {};
  for (const side of [0, 1] as const)
    for (const id in res.pit[side]) {
      const np = (res.pit[side][id] as number[])[16] ?? 0;
      pitched[id] = np;
      const list = (save.arm[id] ??= []);
      list.push([today, np]);
      if (list.length > 4) list.shift();
    }
  const started = new Set<string>([res.arms[0][0] as string, res.arms[1][0] as string]);
  for (const id of started) save.last[id] = today;
  const ch = save.cards[g.h] as TeamCard;
  const ca = save.cards[g.a] as TeamCard;
  if (ch.rot.includes(starters.h.id)) ch.next = starters.h.next;
  if (ca.rot.includes(starters.a.id)) ca.next = starters.a.next;
  // Injuries.
  const ids = [...Object.keys(res.bat[0]), ...Object.keys(res.bat[1]), ...Object.keys(pitched)];
  const hurt = rollInjuries(save, ids, pitched, started, makeRng(mixSeed(save.seed, `inj:${g.id}`)));
  for (const p of hurt) {
    if (p.t === save.team) save.inbox.push({ d: save.day, k: "injury", t: `${p.n} left with ${/(strain|sprain|hand|blister)$/.test(p.inj?.n ?? "") ? (/^[aeiou]/.test(p.inj?.n ?? "") ? "an " : "a ") : ""}${p.inj?.n}: ${p.inj && p.inj.d <= 6 ? "day to day" : `about ${p.inj?.d} days`}.`, id: p.id });
  }
  if (hurt.length) touch(save);
  // Development: knowledge and big-league proof.
  for (const id of ids) {
    const p = map.get(id);
    if (!p || (p.dev < 2 && (p.dk ?? 0) >= 100)) continue;
    const before = events.length;
    credit(p, save.season, 0.45, pitched[id] != null ? (started.has(id) ? 5 : 2) : 1, events);
    if (events.length > before && p.t !== save.team) events.length = before;
  }
  if (opts.keepBox) {
    const box: BoxScore = { g: { ...g }, line: res.line, hits: res.hits, errors: res.errors, bat: res.bat, pit: res.pit, order: res.order, arms: res.arms };
    if (res.plays) box.plays = res.plays;
    save.box[String(g.id)] = box;
    // Keep play lists for the newest three games only.
    const withPlays = Object.values(save.box).filter((b) => b.plays).sort((a, b) => a.g.day - b.g.day);
    while (withPlays.length > 3) delete (withPlays.shift() as BoxScore).plays;
  }
  return events;
}

/** Play one scheduled game start to finish (the bench makes every call) and book it. */
export function playOne(save: MlbSave, g: GameRec, opts: PlayOpts = {}): GameResult {
  const mine = g.h === save.team || g.a === save.team;
  const { game, sh, sa } = setupGame(save, g, { ...opts, log: opts.log ?? false });
  const res = game.run();
  bookGame(save, g, res, { h: sh, a: sa }, { post: opts.post, keepBox: mine });
  return res;
}

/** Finish a game you managed (any moments left are the bench's) and book it. */
export function finishManaged(save: MlbSave): GameResult | null {
  const call = save.call;
  if (!call) return null;
  const g = save.phase === "post" ? save.post?.series.flatMap((s) => s.games).find((x) => x.id === call.gid) : save.games.find((x) => x.id === call.gid);
  delete save.call;
  if (!g || g.hs != null) return null;
  const side: 0 | 1 = g.h === save.team ? 1 : 0;
  const post = save.phase === "post";
  const { game, sh, sa } = setupGame(save, g, { log: true, manage: side, answers: [...call.answers], manageFrom: call.from, post });
  const res = game.run();
  bookGame(save, g, res, { h: sh, a: sa }, { post, keepBox: true });
  if (post) afterPostGame(save, g);
  return res;
}

export interface DayReport {
  day: number;
  /** Your result today, if you played. */
  mine?: GameRec | undefined;
  hurt: string[];
}

/** Play every game left today, do the day's roster work, and move to tomorrow. */
export function simDay(save: MlbSave): DayReport {
  const report: DayReport = { day: save.day, hurt: [] };
  if (save.phase === "post") {
    simPostDay(save);
    return report;
  }
  if (save.phase !== "season") return report;
  if (save.call) finishManaged(save);
  const today = save.games.filter((g) => g.day === save.day);
  for (const g of today) {
    if (g.hs != null) continue;
    const mine = g.h === save.team || g.a === save.team;
    playOne(save, g, { log: mine });
  }
  report.mine = today.find((g) => g.h === save.team || g.a === save.team);
  accrueDay(save);
  settleWaivers(save);
  save.day++;
  const end = lastDay(save);
  if (save.day > end) {
    startPost(save);
    return report;
  }
  for (let t = 0; t < save.teams.length; t++) {
    const mine = t === save.team;
    const changed = mine && !save.assist["roster"] ? false : aiRoster(save, t);
    if (changed || save.day % 6 === t % 6 || (mine && cardBroken(save, t))) refreshCard(save, t);
  }
  // Re-center on the players actually playing (injuries and call-ups move the league's mix).
  if (save.day % 10 === 0) save.base = computeBase(save);
  return report;
}

/** Someone in your card can't play today. */
export function cardBroken(save: MlbSave, t: number): boolean {
  const card = save.cards[t];
  if (!card) return true;
  const map = playerMap(save);
  const bad = (id: string) => { const p = map.get(id); return !p || !canPlay(p, t); };
  return card.vr.some(([id]) => bad(id)) || card.vl.some(([id]) => bad(id)) || card.rot.some(bad) || card.pen.some(([id]) => bad(id));
}

// ---------------------------------------------------------------- standings

export const pctOf = (r: TeamRec | undefined) => (r && r.w + r.l > 0 ? r.w / (r.w + r.l) : 0);
const better = (save: MlbSave) => (a: number, b: number) => {
  const ra = save.rec[a] as TeamRec, rb = save.rec[b] as TeamRec;
  return pctOf(rb) - pctOf(ra) || rb.rs - rb.ra - (ra.rs - ra.ra) || a - b;
};
export function divisionOrder(save: MlbSave, lg: number, div: number): number[] {
  return save.teams.map((_, i) => i).filter((i) => save.teams[i]?.lg === lg && save.teams[i]?.div === div).sort(better(save));
}
/** The six playoff seeds of a league as things stand: three division winners by record, then three wild cards. */
export function seedsOf(save: MlbSave, lg: number): number[] {
  const winners = [0, 1, 2].map((d) => divisionOrder(save, lg, d)[0] as number).sort(better(save));
  const rest = save.teams.map((_, i) => i).filter((i) => save.teams[i]?.lg === lg && !winners.includes(i)).sort(better(save));
  return [...winners, ...rest.slice(0, 3)];
}
export function gamesBack(save: MlbSave, t: number, leader: number): number {
  const a = save.rec[t] as TeamRec, b = save.rec[leader] as TeamRec;
  return (b.w - a.w + (a.l - b.l)) / 2;
}

// ---------------------------------------------------------------- October

const HOME_PATTERN: Record<number, number[]> = { 3: [1, 1, 1], 5: [1, 1, 0, 0, 1], 7: [1, 1, 0, 0, 0, 1, 1] };
const SERIES_LEN = [3, 5, 7, 7];

function makeSeries(save: MlbSave, key: string, rd: number, lg: number, a: number, b: number, day: number): Series {
  // The better record hosts (the higher seed inside a league).
  const cmp = better(save)(a, b);
  const hi = cmp <= 0 ? a : b;
  const lo = hi === a ? b : a;
  const s: Series = { key, rd, lg, hi, lo, w: [0, 0], len: SERIES_LEN[rd] as number, games: [] };
  addSeriesGame(save, s, day);
  return s;
}
function addSeriesGame(save: MlbSave, s: Series, day: number) {
  const n = s.games.length;
  const homeHi = (HOME_PATTERN[s.len] as number[])[n] === 1;
  s.games.push({ id: 900_000_000 + save.history.length * 100_000 + s.rd * 10_000 + s.lg * 1000 + (s.key.charCodeAt(s.key.length - 1) % 10) * 100 + n, day, h: homeHi ? s.hi : s.lo, a: homeHi ? s.lo : s.hi, n: n + 1 });
}

export function startPost(save: MlbSave) {
  save.phase = "post";
  const seeds: [number[], number[]] = [seedsOf(save, 0), seedsOf(save, 1)];
  const series: Series[] = [];
  for (const lg of [0, 1] as const) {
    const s = seeds[lg];
    series.push(makeSeries(save, `wc${lg}a`, 0, lg, s[2] as number, s[5] as number, 0));
    series.push(makeSeries(save, `wc${lg}b`, 0, lg, s[3] as number, s[4] as number, 0));
  }
  save.post = { seeds, series, rd: 0, day: 0 };
  // Rosters are back to 26 for October.
  for (let t = 0; t < save.teams.length; t++) if (seeds[0].includes(t) || seeds[1].includes(t)) { if (t !== save.team || save.assist["roster"]) aiRoster(save, t); refreshCard(save, t); }
}

const seriesWinner = (s: Series) => (s.w[0] > s.len / 2 ? s.hi : s.w[1] > s.len / 2 ? s.lo : -1);

function afterPostGame(save: MlbSave, g: GameRec) {
  const post = save.post;
  if (!post) return;
  const s = post.series.find((x) => x.games.includes(g));
  if (!s || g.hs == null || g.as == null) return;
  const winner = g.hs > g.as ? g.h : g.a;
  s.w[winner === s.hi ? 0 : 1]++;
}

/** Play today's October games and move the bracket along. */
export function simPostDay(save: MlbSave) {
  const post = save.post;
  if (!post || save.phase !== "post") return;
  if (save.call) finishManaged(save);
  const live = post.series.filter((s) => s.rd === post.rd && seriesWinner(s) < 0);
  for (const s of live) {
    const g = s.games[s.games.length - 1] as GameRec;
    if (g.hs == null) {
      playOne(save, g, { post: true, log: g.h === save.team || g.a === save.team });
      afterPostGame(save, g);
    }
  }
  for (const p of save.players) if (p.inj) { p.inj.d--; if (p.inj.d <= 0 && !p.inj.il) delete p.inj; }
  post.day++;
  const round = post.series.filter((s) => s.rd === post.rd);
  for (const s of round) if (seriesWinner(s) < 0 && (s.games[s.games.length - 1] as GameRec).hs != null) addSeriesGame(save, s, post.day);
  if (round.every((s) => seriesWinner(s) >= 0)) {
    const win = (key: string) => seriesWinner(post.series.find((s) => s.key === key) as Series);
    post.day++;
    if (post.rd === 0) {
      for (const lg of [0, 1] as const) {
        const sd = post.seeds[lg];
        post.series.push(makeSeries(save, `ds${lg}a`, 1, lg, sd[0] as number, win(`wc${lg}b`), post.day));
        post.series.push(makeSeries(save, `ds${lg}b`, 1, lg, sd[1] as number, win(`wc${lg}a`), post.day));
      }
      post.rd = 1;
    } else if (post.rd === 1) {
      for (const lg of [0, 1] as const) post.series.push(makeSeries(save, `cs${lg}a`, 2, lg, win(`ds${lg}a`), win(`ds${lg}b`), post.day));
      post.rd = 2;
    } else if (post.rd === 2) {
      post.series.push(makeSeries(save, "wsa", 3, 2, win("cs0a"), win("cs1a"), post.day));
      post.rd = 3;
    } else {
      post.champ = win("wsa");
      endSeason(save);
    }
  }
}

/** How far a club went: 0 missed, 1 lost in the wild card round ... 4 lost the World Series, 5 champion. */
export function finishOf(save: MlbSave, t: number): number {
  const post = save.post;
  if (!post) return 0;
  if (post.champ === t) return 5;
  let best = 0;
  for (const s of post.series) if (s.hi === t || s.lo === t) best = Math.max(best, s.rd + 1);
  if (!best && (post.seeds[0].includes(t) || post.seeds[1].includes(t))) best = 1;
  return best;
}

function endSeason(save: MlbSave) {
  const post = save.post as PostState;
  save.phase = "over";
  const ws = post.series.find((s) => s.key === "wsa") as Series;
  const mine = save.teams[save.team] as MTeam;
  const place = divisionOrder(save, mine.lg, mine.div).indexOf(save.team) + 1;
  const r = save.rec[save.team] as TeamRec;
  save.history.push({ y: save.season, champ: post.champ as number, runner: ws.hi === post.champ ? ws.lo : ws.hi, w: r.w, l: r.l, place, po: finishOf(save, save.team), rec: save.rec.map((x) => [x.w, x.l]) });
  for (let t = 0; t < save.teams.length; t++) {
    const tm = save.teams[t] as MTeam;
    tm.w = (save.rec[t] as TeamRec).w;
    tm.l = (save.rec[t] as TeamRec).l;
    tm.po = finishOf(save, t);
  }
  save.news.push({ y: save.season, d: 999, k: "champ", t: `${(save.teams[post.champ as number] as MTeam).n} win the ${save.season} World Series.` });
}

/** Sim the rest of the regular season and October (tests, autopilot, "sim to the end"). */
export function simToEnd(save: MlbSave, opts: { stopAtPost?: boolean } = {}) {
  let guard = 0;
  while (save.phase === "season" && guard++ < 400) simDay(save);
  if (opts.stopAtPost) return;
  guard = 0;
  while (save.phase === "post" && guard++ < 80) simPostDay(save);
}

export const teamOf = (save: MlbSave, p: MPlayer) => (p.t >= 0 ? save.teams[p.t] : undefined);
export const keyDaysOf = (save: MlbSave) => keyDays(save.day0);
export { getPlayer };
