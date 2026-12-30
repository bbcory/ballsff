/**
 * Career story · Basketball — what the story keeps in the basketball world (`HoopsWorld.tale`): which team the rival
 * is on, what he really did, and the doors that change something. A career without `tale` never gets past the first
 * line of anything here. Pure except where it says a world copy is changed.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import { minSalary } from "@/lib/rebuild/nba/cba";
import { release, signPlayer } from "@/lib/rebuild/nba/office";
import { standardOf } from "@/lib/rebuild/nba/save";
import { clamp, type NPlayer, type NPos } from "@/lib/rebuild/nba/types";
import type { CareerSave, GameAsk, GameResult } from "../../contract";
import type { TaleGame, TaleState } from "../../tale/types";
import { cast } from "../../tale/cast";
import { isReal, madeName, makeMate, type Mate } from "../world/people";
import { SCHOOLS } from "../world/schools";
import type { HoopsWorld } from "../world/state";
import type { TaleAsk, TaleResult } from "./floor";

export const BELL = "bell";
/** The two games of the five that are against him. */
export const HIS = [0, 4];
/** (The short school has the first and the last of the five.) */
export const hisNights = (w: HoopsWorld) => (w.short ? [0, 1] : HIS);

/** One night in high school, or a night against him later. */
export interface Night {
  won: boolean;
  margin: number;
  pts: number;
  started: boolean;
  /** His line, when he was on the floor. */
  his?: Record<string, number>;
}
export interface TaleWorld {
  bell: {
    name: string;
    /** The same spot as yours. */
    pos: NPos;
    /** College, once he is there. */
    s?: number;
    /** The league's id for him, once he is in it. */
    lg?: string;
    /** The season he hurt his knee. */
    knee?: number;
    /** His club when last looked at, and every move since. */
    t?: number;
    moves: { from: number; to: number; s: number }[];
    /** He came to your team because you asked. */
    joined?: number;
  };
  /** The friend from home, on the high school team. */
  mate?: string;
  /** The game of the five you don't start. */
  sits?: number;
  /** The small line the next game says once ("Sunny is in the corner"). */
  note?: string;
  nights: Night[];
  met: (Night & { season: number; stage: "college" | "pro" })[];
  /** Chapter 2 (chair.ts) started with this career: its two team-mates play in its pro games. `back` = the league day Dez is well again. */
  chair?: Chair;
  /** Nights you had more than he had, nights he had more, since the first one. */
  vs?: [number, number];
  /** The season he said was his last. */
  bye?: number;
  /** He has said goodbye at center court (last.ts). */
  farewell?: true;
  /** The summer he took that back. Once in a career. */
  again?: number;
  /** You had the most points a game on your team, this season so far (or the one just over). */
  top?: boolean;
  /** Your club when last looked at, and the last time it changed. */
  mine?: number;
  went?: { from: number; to: number; s: number };
  /** The last game played, of any kind. */
  last?: Night & { stats: Record<string, number> };
}

/** The league story's own two (chair.ts, somebody.ts). A team is a number of the league's; -1: nobody's. Left out: on yours, as in the first season. */
export interface Chair {
  back?: number;
  cut?: true;
  /** Where Dez is after it: beside your coach, with another team, or still on your bench (left out). */
  dez?: "coach" | "other";
  dt?: number;
  /** Sunny's team; his season as your games saw it; the season he is asked back for. */
  nt?: number;
  ny?: { s: number; gp: number; pts: number };
  safe?: number;
  room?: number;
  /** Renner's team, and the season it let him go. */
  rt?: number;
  fired?: number;
  /** The team whose head coach is Renner, as the draft made it; the teams of the three who interviewed him. */
  renner?: number;
  rooms?: number[];
  /** Who coached his team when the story began, and the season somebody else did: from then on he is nobody's coach. */
  hc?: string;
  let?: number;
  /** The summer Mr. Pike's own club let him go. */
  pf?: number;
  /** Bell has stopped playing: the team he helps coach. */
  bt?: number;
  /** Dell (chapter 4) and Junie (chapter 6), the first-year men at your spot. */
  dl?: Kid;
  jn?: Kid;
  /** What was on the table the day Vance laid it out: the first one, and the most a season that anybody offered. */
  table?: { t: number; first: number; most: number; s: number };
}
/** A first-year team-mate of the story: his team, the season he came, that he starts, how long he is out, and his season as your games saw it. */
export interface Kid {
  t: number;
  s: number;
  st?: true;
  out?: number;
  /** The season that is said of. */
  os?: number;
  y?: { s: number; gp: number; pts: number };
}

export const taleOf = (s: CareerSave): TaleState | undefined => (s as CareerSave & { tale?: TaleState }).tale;
export const worldOf = (s: CareerSave) => s.world as HoopsWorld;
const lastName = (n: string) => n.split(" ").slice(1).join(" ") || n;

/** The story moves in: he gets a name and a team, and the last of the five games is against the school of the first. Done once, when a career is made. Changes `w`. */
export function begin(w: HoopsWorld, o: { you: string; pos: NPos; friend?: string | undefined; others: string[] }) {
  if (w.tale || !w.hs) return;
  const hs = w.hs;
  const taken = new Set([o.you, lastName(hs.coach), ...o.others.map(lastName)].map((x) => x.toLowerCase()));
  const r = makeRng(mixSeed(w.seed, "tale:rival"));
  let name = madeName(r);
  for (let i = 0; i < 60 && (/^Core?y /.test(name) || taken.has(lastName(name).toLowerCase()) || isReal(name) || w.lg.players.some((x) => x.n === name)); i++) name = madeName(r);
  w.tale = { bell: { name, pos: o.pos, moves: [] }, nights: [], met: [] };
  // The friend from home plays on his team.
  const mate = hs.mates[1] ?? hs.mates[0];
  if (mate && o.friend) (mate.n = o.friend), (w.tale.mate = mate.id);
  const first = hs.games[0], last = hs.games.at(-1), fourth = hs.games.length > 2 ? hs.games[3] : undefined;
  if (!first || !last || (!w.short && !fourth) || hs.games.some((g) => g.res)) return;
  // The same school twice, a little better in spring. The rivalry is the final now.
  first.str = 48 + Math.round((first.str - 44) / 2);
  Object.assign(last, { opp: first.opp, ab: first.ab, c: first.c, c2: first.c2, str: first.str + 4, note: "Regional final, in their gym. The same team you opened with." });
  if (fourth) fourth.note = "The last home game before the final. The front row is all seniors.";
}

/** How good he is, next to you, in school: a step better, so his nights look like yours. */
export function bellMate(w: HoopsWorld, mine: number): Mate {
  const r = makeRng(mixSeed(w.seed, "tale:him"));
  const m = makeMate(r, BELL, w.tale!.bell.pos, mine, 4, new Set(), 1.2);
  return { ...m, n: w.tale!.bell.name, ovr: Math.round(clamp(mine + 4, 40, 80)) };
}
/** His team in games one and five: made from the school's name, so it is the same people both times. */
export const oppSeed = (w: HoopsWorld, i: number, opp: string) => (w.tale && hisNights(w).includes(i) ? `tale:opp:${opp}` : `hsopp:${i}`);
export const oppId = (w: HoopsWorld, i: number, k: number) => (w.tale && hisNights(w).includes(i) ? `ob-${k}` : `o${i}-${k}`);
/** Puts him in the seat of the man at his spot. */
export function seatHs(w: HoopsWorld, i: number, mine: number, them: Mate[]): Mate[] {
  if (!w.tale || !hisNights(w).includes(i)) return them;
  const k = them.findIndex((m) => m.p === w.tale!.bell.pos);
  const him = bellMate(w, mine);
  return them.map((m, j) => (j === k ? { ...him, j: m.j } : m));
}

/** One night he comes in at the second quarter: about 18 of 32 minutes. */
export function benched(w: HoopsWorld, i: number, role: GameAsk["role"]): { role: GameAsk["role"]; late?: true } {
  if (w.tale?.sits !== i) return { role };
  const share = Math.min(role.share, 18 / 32);
  // (No `base`: a night the coach sat him to make a point says nothing about the minutes he has earned.)
  return { late: true, role: { starter: false, share, ...(role.mins === undefined ? {} : { mins: Math.round(share * 32), of: 32, more: Math.round(share * 32) }) } };
}

/** Tells the game whose line to keep. */
export function watching(w: HoopsWorld, plain: GameAsk): GameAsk {
  if (!w.tale) return plain;
  if (w.tale.note) plain = { ...plain, note: w.tale.note };
  // (And who looks like whom, for the arcade game: him and the friend, wherever they are.)
  const ask = cast(plain, [[BELL, "bell"], [w.tale.bell.lg, "bell"], [w.stage === "hs" ? w.tale.mate : undefined, "tay"], ["ch-junie", "junie-grown"], ["ch-dell", "dell"]]);
  const them = ask.them.roster as { id: string }[];
  const id = [BELL, w.tale.bell.lg].find((x) => x && them.some((p) => p.id === x));
  return id ? ({ ...ask, watch: id } as TaleAsk) : ask;
}
/** Keeps a finished game. Changes `w`. */
export function keep(w: HoopsWorld, stage: string, r: GameResult) {
  const t = w.tale;
  if (!t) return;
  delete t.note;
  const his = (r as TaleResult).watched;
  const late = stage === "hs" && t.sits === t.nights.length;
  const n: Night = { won: r.won, margin: r.score[0] - r.score[1], pts: r.stats["pts"] ?? 0, started: stage === "hs" ? !late : r.role ? r.role.starter : true, ...(his ? { his } : {}) };
  t.last = { ...n, stats: { ...r.stats, ...(r as TaleResult).keys } };
  // (Made before there was a count: what is still written down of it.)
  if (his) {
    const [a, b] = t.vs ?? [...t.nights, ...t.met].reduce<[number, number]>((v, x) => (x.his ? [v[0] + +(x.pts > (x.his["pts"] ?? 0)), v[1] + +(x.pts < (x.his["pts"] ?? 0))] : v), [0, 0]);
    t.vs = [a + +(n.pts > (his["pts"] ?? 0)), b + +(n.pts < (his["pts"] ?? 0))];
  }
  const nk = (r as TaleResult).keys, c = t.chair;
  if (c && stage === "pro" && nk && (nk["nkMin"] ?? 0) > 0) {
    const was = c.ny?.s === w.season ? c.ny : { s: w.season, gp: 0, pts: 0 };
    t.chair = { ...c, ny: { s: w.season, gp: was.gp + 1, pts: was.pts + (nk["nkPts"] ?? 0) } };
  }
  for (const k of ["dl", "jn"] as const) {
    const x = t.chair?.[k];
    if (!x || stage !== "pro" || !nk || !((nk[`${k}Min`] ?? 0) > 0)) continue;
    const was = x.y?.s === w.season ? x.y : { s: w.season, gp: 0, pts: 0 };
    t.chair = { ...t.chair!, [k]: { ...x, y: { s: w.season, gp: was.gp + 1, pts: was.pts + (nk[`${k}Pts`] ?? 0) } } };
  }
  if (stage === "hs") {
    t.nights.push(n);
    if (late) delete t.sits;
  } else if (his && (stage === "college" || stage === "pro")) t.met = [...t.met, { ...n, season: w.season, stage } as TaleWorld["met"][number]].slice(-12);
}

// ---------------------------------------------------------------- college

/** A new school year: where he plays, and one night a year against him. Changes `w`. */
export function schoolYear(w: HoopsWorld) {
  const t = w.tale, c = w.col;
  if (!t || !c) return;
  if (t.bell.s === undefined || t.bell.s === c.s) {
    const list = SCHOOLS.filter((s) => s.pr >= 74 && s.i !== c.s && s.i !== t.bell.s);
    t.bell.s = list[(mixSeed(w.seed, `tale:school:${t.bell.s ?? ""}`) >>> 0) % list.length]!.i;
  }
  const s = t.bell.s;
  if (c.games.some((g) => g.opp === s)) return;
  const g = c.games.find((x) => x.k === "non" && x.wk === 5 && !x.rival) ?? c.games.find((x) => x.k === "non" && !x.rival && x.wk > 1);
  if (g) g.opp = s;
}
/** Is he on that college team tonight? */
export function bellAt(w: HoopsWorld, school: number): Mate | null {
  const t = w.tale;
  if (!t || w.stage !== "college" || t.bell.s !== school || t.bell.knee === w.season) return null;
  const m = bellMate(w, 60);
  const yr = Math.min(4, w.col?.yr ?? 1);
  return { ...m, yr, ovr: Math.round(62 + yr * 2.5 + (makeRng(mixSeed(w.seed, `tale:col:${w.season}`)).next() - 0.5) * 5) };
}

// ---------------------------------------------------------------- the league

export const bellIn = (w: HoopsWorld): NPlayer | undefined => (w.tale?.bell.lg ? w.lg.players.find((x) => x.id === w.tale!.bell.lg) : undefined);
export const youIn = (w: HoopsWorld) => w.lg.players.find((x) => x.id === w.id);
/** After every step: has he moved? Changes `w`. */
export function follow(w: HoopsWorld) {
  const b = w.tale?.bell;
  if (!b || w.stage !== "pro") return;
  const me = youIn(w), tw = w.tale!, kid = tw.chair?.jn;
  // (A new season: whoever was out, or sent down, is back.)
  if (kid?.os !== undefined && kid.os < w.season) { const { out: _out, os: _os, ...back } = kid; tw.chair = { ...tw.chair!, jn: back }; }
  if (me && me.t >= 0) {
    if (tw.mine !== undefined && tw.mine !== me.t) tw.went = { from: tw.mine, to: me.t, s: w.season };
    tw.mine = me.t;
    if ((me.s?.gp ?? 0) >= 15) {
      const avg = (x: NPlayer) => ((x.s?.gp ?? 0) >= 10 ? x.s.pts / x.s.gp : 0);
      tw.top = !w.lg.players.some((x) => x.t === me.t && x !== me && avg(x) >= avg(me));
    }
  }
  const c = tw.chair, cn = w.pro?.cn;
  if (c && cn && c.let === undefined && cn[0] === (c.rt ?? tw.went?.from ?? tw.mine)) {
    if (c.hc === undefined) tw.chair = { ...c, hc: cn[1] };
    else if (c.hc !== cn[1]) tw.chair = { ...c, let: w.season };
  }
  const id = b.lg ?? w.lg.players.find((x) => x.n === b.name)?.id;
  if (id) b.lg = id;
  const x = bellIn(w);
  if (!x || x.t < 0) return;
  if (b.t !== undefined && b.t !== x.t) b.moves = [...b.moves, { from: b.t, to: x.t, s: w.season }].slice(-8);
  b.t = x.t;
}
const clubName = (w: HoopsWorld, t: number) => w.lg.teams[t]?.n ?? "";
export const bellClub = (w: HoopsWorld) => { const x = bellIn(w); return x && x.t >= 0 ? clubName(w, x.t) : ""; };
export const clubOf = clubName;
export const sameTeam = (w: HoopsWorld) => { const [a, b] = [bellIn(w), youIn(w)]; return w.stage === "pro" && !!a && !!b && a.t >= 0 && a.t === b.t; };

/** He signs with your club for the least there is, and the last man on the bench makes room. Changes `w`. */
function join(w: HoopsWorld) {
  const [x, me] = [bellIn(w), youIn(w)];
  if (!x || !me || me.t < 0 || x.t === me.t || x.t < -1) return;
  const lg = w.lg;
  if (standardOf(lg, me.t).length >= 15) {
    const out = standardOf(lg, me.t).filter((p) => p.id !== me.id).sort((a, b) => a.ovr + a.pot * 0.3 - b.ovr - b.pot * 0.3)[0];
    if (out) release(out);
  }
  const was = x.t;
  const kept = { c: x.c, r: x.r, bird: x.bird };
  if (was >= 0) release(x);
  const ok = signPlayer(lg, me.t, x.id, { s: lg.season, y: [minSalary(lg.cap, x.exp)] }, "min").ok;
  if (!ok) {
    // Nothing happened after all: he stays where he was.
    x.t = was;
    if (kept.c) x.c = kept.c;
    if (kept.r) x.r = kept.r;
    x.bird = kept.bird;
    return;
  }
  w.tale!.bell.joined = w.season;
  follow(w);
}

/**
 * The doors a scene can open.
 *   begin        the story moves into the world. Once, right after a career is made (safe to call again).
 *   sit-next     he doesn't start his next high school game.
 *   bell-hurt    his knee: he misses this college season, or about four months of the pro one.
 *   bell-joins   he comes to your team.
 */
export function world(save: CareerSave, door: string): CareerSave {
  const w = structuredClone(worldOf(save));
  if (door === "begin") begin(w, { you: save.player.last, pos: save.player.pos as NPos, friend: save.story.cast.friend, others: Object.values(save.story.cast) });
  else if (!w.tale) return save;
  else if (door === "sit-next") w.tale.sits = w.tale.nights.length;
  else if (door.startsWith("note:")) w.tale.note = door.slice(5).replace(/\bBell\b/g, lastName(w.tale.bell.name));
  else if (door === "bye") w.tale.bye ??= w.season;
  else if (door === "farewell") w.tale.farewell = true;
  else if (door === "bell-hurt") {
    w.tale.bell.knee = w.season;
    const x = bellIn(w);
    if (w.stage === "pro" && x && x.t >= 0) x.inj = { t: "Torn knee ligament", d: Math.max(120, x.inj?.d ?? 0) };
  } else if (door === "bell-joins") join(w);
  else return save;
  return { ...save, world: w };
}

/** The last game, for the story. */
export function game(save: CareerSave): TaleGame | undefined {
  const l = worldOf(save).tale?.last;
  return l && { won: l.won, margin: l.margin, stats: l.stats, started: l.started, ...(l.his ? { other: l.his } : {}) };
}
/** His points on a night he played somewhere else (games 2 to 4): drawn once, always the same for a career. */
export const drawn = (seed: number, g: number) => 10 + Math.floor(makeRng(mixSeed(seed, `tale:his:${g}`)).next() * 13);
/** His scoring average in a college season. */
export const collegeAvg = (seed: number, season: number, yr: number) => Math.round((9 + yr * 2.4 + makeRng(mixSeed(seed, `tale:avg:${season}`)).next() * 5) * 10) / 10;
