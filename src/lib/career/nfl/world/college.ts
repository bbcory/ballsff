/**
 * Career · Football world — Part 3: college.
 *
 * Real schools (schools.ts), made-up rosters, a full FBS season around him (league.ts), conference title
 * games, the 12-team playoff and bowls. He may sit and have to win the job: a depth chart that moves with
 * his ratings, his play and his coaches' trust. A rival at his position from his own class. Coaches get
 * fired or leave. After each season: stay, transfer through the portal, or declare (football: three
 * years out of high school).
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { tvWord } from "./school-nights";
import { fixOn } from "../../fixes";
import { A_MINUS, B_MINUS, fairClimb } from "../../fair";
import { campMove, decidedGame, door, jobOpen, LINES, looked, MOP_UP } from "./win-job";
import { buildAttrs } from "@/lib/rebuild/ratings";
import { archetypeFor, ovrFrom } from "@/lib/rebuild/positions";
import type { Player, Pos } from "@/lib/rebuild/types";
import type { CareerPlayer, Fact, GameResult, Todo } from "../../contract";
import {
  COLLEGE_BASE,
  COLLEGE_PER_PULL,
  BOWL_WEEK,
  CONF_TITLE_WEEK,
  PO_ROUND_NAME,
  collegeSchedule,
  confTable,
  emptyRec,
  firstRound,
  playWeek,
  playoffField,
  recordGame,
  sameConf,
  scheduleOf,
  schoolStrengths,
  titleGames,
  top25,
  type Pair,
} from "./league";
import { DRILLS_ON, drillsFor } from "./drills";
import { makeRoster, meId, overallNow } from "./roster";
import { addGame, addGameWithout, avgGrade, castName, newRun, record, seasonLine, setPerson, squadOf, weekOptions } from "./run";
import { CONFERENCES, SCHOOLS, confAt, rivalOf, school, schoolsIn, type ConfId, type School } from "./schools";
import { quickScore, simWithout } from "./sim";
import type { ColState, NflWorld, SchedGame, TeamTag } from "./state";
import { wearNumber } from "../../numbers";
import { clamp, madeUpName, mixSeed, ord, rngFor } from "./util";

export const tagOf = (s: School): TeamTag => ({ name: s.name, ab: s.ab, c: s.c, c2: s.c2 });

/** His school's conference this season (conferences moved around before 2026). */
export const confOf = (col: { ab: string; run: { year: number } }): ConfId => confAt(col.ab, col.run.year) ?? "ind";

/** Football: three years out of high school before he can declare (PLAN.md). */
export const DECLARE_AFTER = 3;
export const MAX_PLAYED = 4;
export const MAX_YEARS = 5;

const BOWLS = ["Desert Classic", "Gulf Coast Bowl", "Mountain Bowl", "Bayou Classic", "Harbor Bowl", "Lone Prairie Bowl", "Twin Rivers Bowl", "Pinewood Bowl", "Sunset Classic", "Capital City Bowl"];

/** A fresh college year at school `ab`. Used at signing, after a transfer and every new season. */
export function collegeYear(w: NflWorld, p: CareerPlayer, ab: string, year: number, prev?: ColState, promised = false): ColState {
  const strength = schoolStrengths(w.seed, year);
  const str = strength[ab] ?? 60;
  const roster = makeRoster(w.seed, `${ab}:${year}`, str, "college", year);
  const me = meId(p);
  const pos = p.pos as Pos;
  // The rival: same position, same class. Follows him through his years at one school.
  const rivalId = `${ab}-rival`;
  let rival = prev && prev.ab === ab ? prev.roster.find((x) => x.id === prev.rival) : undefined;
  if (rival) rival = grownRival(rival, w.seed, year);
  else rival = makeRival(w.seed, ab, pos, overallNow(p), year, rivalId);
  roster.push(rival);
  if (fixOn("mates")) {
    // The men who were there last year are back, a year on, and the rival is in the same year of school as him, wherever he goes.
    if (prev && prev.ab === ab) roster.splice(0, roster.length, ...carried(prev, roster, w.seed, year));
    else if (prev) Object.assign(rival, { exp: Math.min(3, prev.years), age: 18 + Math.min(3, prev.years) });
  }
  const games = scheduleFor(w.seed, ab, year, strength);
  const run = newRun(year, fixOn("schedule") ? twelve(w.seed, ab, year, strength, games) : games);
  const keep = prev && prev.ab === ab;
  const col: ColState = {
    ab,
    played: prev?.played ?? 0,
    years: prev?.years ?? 0,
    redshirt: false,
    usedRedshirt: prev?.usedRedshirt ?? false,
    str,
    roster,
    depth: [],
    rival: rival.id,
    coach: keep && prev ? { ...prev.coach, yrs: prev.coach.yrs + 1 } : { name: castName(w.seed, "coach", ab), trust: 50, yrs: 1 + rngFor(w.seed, "hcyrs", ab).int(6), seat: 30 },
    pos: keep && prev ? { ...prev.pos, yrs: prev.pos.yrs + 1 } : { name: castName(w.seed, "posCoach", ab), trust: 50, yrs: 1 },
    run,
    strength,
    table: {},
    week: 1,
    ranks: [],
    champs: [],
    phase: "season",
    awards: [],
    transfers: prev?.transfers ?? 0,
  };
  if (promised) {
    holdPromise(p, col);
    col.coach.trust = 58;
    col.pos.trust = 58;
  }
  col.depth = depthOrder(w, p, col);
  if (jobOpen(w) && !promised && seen(w, col)) summerCamp(w, p, col);
  return col;
}

/** How far ahead of him the man at `place` is, in the chart's own numbers, so he can be moved just past. */
function toPass(w: NflWorld, p: CareerPlayer, col: ColState, place: number): number {
  const vals = col.roster.filter((x) => x.p === p.pos).map((x) => x.ovr + x.exp * 0.6).sort((a, b) => b - a);
  const mine = overallNow(p) + ((col.coach.trust + col.pos.trust) / 2 - 50) / 10 + col.years * 0.6 + (col.boost ?? 0);
  return Math.max(0, (vals[place - 1] ?? 0) + 1.5 - mine);
}

/** Summer camp, where he'd sit: up a place or two for a big name, never straight into the starters. */
function summerCamp(w: NflWorld, p: CareerPlayer, col: ColState) {
  const n = STARTERS_AT[p.pos] ?? 1, was = placeOf(col, p);
  if (was < n + 2) return;
  const to = Math.max(n + 1, was - campMove(w.seed, col.ab, col.run.year, w.hs?.stars ?? 3));
  if (to >= was) return;
  col.boost = (col.boost ?? 0) + toPass(w, p, col, to);
  col.depth = depthOrder(w, p, col);
  if (placeOf(col, p) < was) col.camp = LINES.camp(ord(placeOf(col, p)));
}

function makeRival(seed: number, ab: string, pos: Pos, ovr: number, year: number, id: string): Player {
  const rng = rngFor(seed, "rival", ab, year);
  const a = buildAttrs(pos, clamp(ovr + rng.normal() * 2 + 1, 40, 80), {}, (rng.next() * 2 ** 31) | 0);
  const n = madeUpName(rng);
  rng.int(99);
  return { id, n, p: pos, t: 0, j: wearNumber("nfl", pos, "college", new Set(), mixSeed(seed, `num:${id}`)), age: 18, ht: 73, wt: 210, col: "", exp: 0, dy: 0, dr: 0, dp: 0, h: "", e: "", ovr: ovrFrom(pos, a), pot: ovrFrom(pos, a) + 10, dev: 2, arch: archetypeFor(pos, a), a, st: "act" };
}

/** A year older: the rival grows a few points, like a normal good college player. */
function grownRival(r: Player, seed: number, year: number): Player {
  const rng = rngFor(seed, "rival-grow", year);
  const up = 2 + rng.int(4);
  const a = { ...r.a };
  for (const k of Object.keys(a) as (keyof typeof a)[]) a[k] = clamp((a[k] ?? 50) + up + Math.round(rng.normal()), 25, 92);
  return { ...r, a, ovr: ovrFrom(r.p, a), exp: r.exp + 1, age: r.age + 1 };
}

/**
 * Last year's room a year older, less the men who used up their four years and the best of the third-years, who leave early.
 * Each hole is filled by this year's best man at the spot, as a freshman. The rival is already in `fresh`.
 */
export function carried(prev: ColState, fresh: Player[], seed: number, year: number): Player[] {
  const back = prev.roster
    .filter((x) => x.id !== prev.rival && x.exp < 4 && !(x.exp >= 3 && x.ovr >= 80))
    .map((x) => {
      const rng = rngFor(seed, "back", x.id, year), up = 1 + rng.int(3), a = { ...x.a };
      for (const k of Object.keys(a) as (keyof typeof a)[]) a[k] = clamp((a[k] ?? 50) + up, 25, 92);
      return { ...x, a, ovr: ovrFrom(x.p, a), exp: x.exp + 1, age: x.age + 1 };
    });
  const rival = fresh.filter((x) => x.id === prev.rival);
  const taken = new Set(back.map((x) => x.j));
  const news: Player[] = [];
  for (const pos of new Set(fresh.map((x) => x.p))) {
    const room = fresh.filter((x) => x.p === pos && x.id !== prev.rival);
    for (const x of room.sort((a, b) => b.ovr - a.ovr).slice(0, Math.max(0, room.length - back.filter((y) => y.p === pos).length))) {
      const j = taken.has(x.j) ? wearNumber("nfl", x.p, "college", taken, mixSeed(seed, `num:${x.id}`)) : x.j;
      taken.add(j);
      news.push({ ...x, j, exp: 0, age: 18 });
    }
  }
  return [...back, ...news, ...rival];
}

/** His regular season from the league schedule. */
function scheduleFor(seed: number, ab: string, year: number, strength: Record<string, number>): SchedGame[] {
  const sched = collegeSchedule(seed, year);
  const mine = scheduleOf(sched, ab);
  const out: SchedGame[] = [];
  mine.forEach((g, wk) => {
    if (!g) return;
    const vs = school(g.vs);
    const rival = rivalOf(ab, g.vs);
    out.push({
      id: `g:${year}:c:${wk + 1}`,
      when: `Week ${wk + 1}`,
      vs: tagOf(vs),
      str: strength[g.vs] ?? 60,
      home: g.home,
      kind: sameConf(ab, g.vs, year) ? "conf" : "reg",
      ...(rival ? { name: rival, stakes: `Rivalry game: ${rival}` } : {}),
    });
  });
  return out;
}

/**
 * Twelve games, six at home: a week off gets a game against a school that has the week off too where one does, and home
 * sides are swapped until they're even (rivalries last). His games only: the rest of the country plays as it did.
 */
export function twelve(seed: number, ab: string, year: number, strength: Record<string, number>, games: SchedGame[]): SchedGame[] {
  const sched = collegeSchedule(seed, year), rng = rngFor(seed, "twelve", ab, year);
  const out = games.map((g) => ({ ...g }));
  const met = new Set(out.map((g) => g.vs.ab));
  for (let wk = 1; wk <= sched.length && out.length < 12; wk++) {
    if (out.some((g) => weekOf(g) === wk)) continue;
    const busy = new Set((sched[wk - 1] ?? []).flat());
    const others = schoolsIn(year).map((s) => s.ab).filter((x) => x !== ab && !met.has(x) && !sameConf(ab, x, year));
    const free = others.filter((x) => !busy.has(x)), pool = rng.shuffle(free.length ? free : others);
    const vs = pool[0];
    if (!vs) continue;
    met.add(vs);
    out.push({ id: `g:${year}:c:${wk}`, when: `Week ${wk}`, vs: tagOf(school(vs)), str: strength[vs] ?? 60, home: true, kind: "reg" });
  }
  out.sort((a, b) => weekOf(a) - weekOf(b));
  const half = Math.floor(out.length / 2);
  for (const list of [out.filter((g) => !g.name), out.filter((g) => g.name)]) {
    for (const g of rng.shuffle(list)) {
      const home = out.filter((x) => x.home).length;
      if (g.home && home > out.length - half) g.home = false;
      else if (!g.home && home < half) g.home = true;
    }
  }
  return out;
}

/** Week number (1-based) of a regular-season game id. */
export const weekOf = (g: SchedGame) => Number(g.id.split(":")[3] ?? 0);

/**
 * The depth chart at his position. Coaches go by ratings, then by how he has played lately and how much
 * they trust him; a small lean toward the older player.
 */
export function depthOrder(w: NflWorld, p: CareerPlayer, col: ColState): string[] {
  const me = meId(p);
  const recent = col.run.grades.slice(-3);
  const form = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length - 60 : 0;
  const trust = (col.coach.trust + col.pos.trust) / 2;
  // A man off the bench is judged harder on what he does with his snaps: three big games in mop-up time are worth
  // about nine points, enough to pass the men just ahead of him. A starter's form moves him half as much.
  const bench = col.depth.length > 0 && col.depth.indexOf(me) + 1 > (STARTERS_AT[p.pos] ?? 1);
  const mine = overallNow(p) + (trust - 50) / 10 + form / (bench ? 4 : 8) + col.years * 0.6 + (col.boost ?? 0);
  const rng = rngFor(w.seed, "depth", col.ab, col.run.year, col.week);
  const others = col.roster.filter((x) => x.p === p.pos).map((x) => ({ id: x.id, v: x.ovr + x.exp * 0.6 + rng.normal() * 0.8 }));
  return [{ id: me, v: mine }, ...others].sort((a, b) => b.v - a.v).map((x) => x.id);
}

export const placeOf = (col: ColState, p: CareerPlayer) => col.depth.indexOf(meId(p)) + 1;

/**
 * Where he would stand at a school the fall he arrives, from that school's real room at his position (the same roster
 * `collegeYear` builds). Recruiting goes by this, so what a coach says in his living room is what he finds on campus.
 */
export function spotAt(seed: number, ab: string, p: CareerPlayer, year: number): { place: number; of: number } {
  const str = schoolStrengths(seed, year)[ab] ?? 60;
  const room = makeRoster(seed, `${ab}:${year}`, str, "college", year).filter((x) => x.p === p.pos);
  const mine = overallNow(p);
  return { place: 1 + room.filter((x) => x.ovr + x.exp * 0.6 > mine).length, of: room.length + 1 };
}

/** A promise is only made where he'd be a starter or the first man behind one. */
export const promisedAt = (pos: string, place: number) => place <= (STARTERS_AT[pos] ?? 1) + 1;

/**
 * The promise kept on arrival: the men who would have stood between him and the first spot off the bench are the ones
 * who left (that is why the school needed him). He still has to win the job from the starters.
 */
function holdPromise(p: CareerPlayer, col: ColState) {
  const n = STARTERS_AT[p.pos] ?? 1;
  const mine = overallNow(p);
  const room = col.roster.filter((x) => x.p === p.pos).sort((a, b) => b.ovr + b.exp * 0.6 - (a.ovr + a.exp * 0.6));
  for (const x of room.slice(n)) {
    const top = Math.floor(mine - x.exp * 0.6 - 2);
    if (x.ovr > top) x.ovr = top;
  }
}

/** How many start at his position (two safeties, three receivers…). */
export const STARTERS_AT: Record<string, number> = { QB: 1, RB: 1, WR: 3, TE: 1, EDGE: 2, LB: 2, CB: 2, S: 2 };

export function isStarter(col: ColState, p: CareerPlayer): boolean {
  return placeOf(col, p) <= (STARTERS_AT[p.pos] ?? 1);
}

/** Share of snaps he gets at his place on the chart. */
export function shareAt(place: number, starters: number): number {
  if (place <= starters) return 1;
  const back = place - starters;
  return back === 1 ? 0.22 : back === 2 ? 0.08 : 0.03;
}

// ---------------------------------------------------------------- todos

export function collegeTodos(w: NflWorld, p: CareerPlayer): Todo[] {
  const col = w.col as ColState;
  if (col.phase === "awards") return [{ id: "c:awards", kind: "advance", title: "Season awards", note: "The season is over. See how it is remembered." }];
  if (col.phase === "offseason") return offseasonTodos(w, p);
  const run = col.run;
  const i = run.games.findIndex((g) => !g.res);
  if (i < 0) return [{ id: "c:post", kind: "advance", title: "On to the post-season" }];
  const g = run.games[i] as SchedGame;
  const out: Todo[] = [];
  if (i === 0 && col.played === 0 && !col.usedRedshirt && !col.redshirt && !isStarter(col, p) && !run.chose.includes(-1)) {
    out.push({ id: "c:redshirt", kind: "decision", title: "Redshirt this season?", note: `You're ${ord(placeOf(col, p))} on the depth chart. A redshirt year keeps a season of eligibility: you practice, you don't play.`, options: [{ id: "no", label: "Play this year" }, { id: "yes", label: "Redshirt", note: "Training all year, no games" }] });
    return out;
  }
  if (col.redshirt) return [{ id: "c:rs-season", kind: "advance", title: "Redshirt season", note: "A year of practice: training points, no games." }];
  if (run.hurt > 0) return [{ id: `c:hurt:${i}`, kind: "advance", title: `${g.when}: out hurt`, note: `${run.hurt} more week${run.hurt === 1 ? "" : "s"} to go. The team plays without you.` }];
  if (DRILLS_ON && !(run.drilled ?? []).includes(i)) {
    const list = drillsFor(p.pos);
    const d = list[(i + col.run.year) % Math.max(1, list.length)];
    if (d) out.push({ id: `c:drill:${i}:${d.id}`, kind: "drill", title: `Practice: ${d.name}`, note: d.how });
  }
  if (!run.chose.includes(i)) out.push({ id: `c:choice:${i}`, kind: "choice", title: "This week, off the field", options: weekOptions("college", w.followers) });
  const where = g.neutral ? "vs" : g.home ? "vs" : "at";
  out.push({ id: g.id, kind: "game", title: `${g.name && g.kind !== "conf" && g.kind !== "reg" ? g.name : g.when}: ${where} ${g.vs.name}`, note: [stakesOf(col, g, p, jobOpen(w)), tvWord(w, col, g)].filter(Boolean).join(". ") });
  out.push(skipTodo(g.kind === "reg" || g.kind === "conf"));
  return out;
}

/** Skip ahead: games simmed from his ratings (the core grows him from each one). */
export function skipTodo(regular: boolean): Todo {
  return {
    id: "skip",
    kind: "choice",
    title: "Skip ahead",
    note: "Games are simmed from your ratings.",
    options: [{ id: "week", label: "This week" }, { id: "month", label: "Four weeks" }, ...(regular ? [{ id: "season", label: "To the end of the regular season" }] : [{ id: "season", label: "To the end of the season" }])],
  };
}

/** Before a game, for a man who isn't starting: when he can expect to get in, and what it's worth. */
function benchLine(col: ColState, p: CareerPlayer): string {
  if (isStarter(col, p)) return "";
  const place = placeOf(col, p);
  const back = place - (STARTERS_AT[p.pos] ?? 1);
  return back === 1
    ? `You're ${ord(place)} on the chart: first off the bench, with a series planned for you. Coaches grade every snap`
    : `You're ${ord(place)} on the chart: you only get in if the game is decided either way. A few good snaps move you up`;
}

function stakesOf(col: ColState, g: SchedGame, p: CareerPlayer, job: boolean): string {
  if (job && !isStarter(col, p) && decidedGame(col.str, g.str) && !g.stakes) return LINES.snaps;
  if (g.stakes) return [g.stakes, benchLine(col, p)].filter(Boolean).join(". ");
  const rank = col.ranks[col.ranks.length - 1];
  const theirs = top25(col.table, col.strength, col.run.year).indexOf(g.vs.ab);
  const bits: string[] = [];
  if (rank) bits.push(`You're No. ${rank}`);
  if (theirs >= 0) bits.push(`${bits.length ? "they're" : "They're"} No. ${theirs + 1}`);
  return [bits.join(", ") || (g.kind === "conf" ? `${CONFERENCES[confOf(col)].name} play` : "Non-conference game"), benchLine(col, p)].filter(Boolean).join(". ");
}

// ---------------------------------------------------------------- a game

/** The staff is giving him a look this season (win-job.ts). */
const seen = (w: NflWorld, col: ColState) => looked(w.seed, col.ab, col.run.year, w.hs?.stars ?? 3, school(col.ab).p);

/** Take one of his games into the college world. */
export function collegePlayed(w: NflWorld, p: CareerPlayer, todo: string, r: GameResult, facts: Fact[], notes: string[]) {
  const col = w.col as ColState;
  const g = col.run.games.find((x) => x.id === todo);
  if (!g || g.res) return;
  const started = isStarter(col, p);
  addGame(col.run, g, r, started);
  // (Snaps in a game that was already over still count with the staff.)
  if (jobOpen(w) && seen(w, col) && !started && decidedGame(col.str, g.str) && r.grade >= B_MINUS) {
    col.boost = (col.boost ?? 0) + (r.grade >= A_MINUS ? 5 : 3);
    notes.push(LINES.earned);
  }
  finishWeekWith(w, p, g, r.score[0], r.score[1], facts, notes);
  // Trust follows the grade on his own job.
  const d = (r.grade - 60) / 7;
  col.coach.trust = clamp(Math.round(col.coach.trust + d * 0.8), 0, 100);
  col.pos.trust = clamp(Math.round(col.pos.trust + d), 0, 100);
  if (r.injury) {
    col.run.hurt = r.injury.weeks;
    facts.push({ k: "injury", v: r.injury.what, t: `${r.injury.what}: out ${r.injury.weeks} week${r.injury.weeks === 1 ? "" : "s"}` });
  }
  for (const m of r.moments.slice(0, 2)) if (m.k !== "game.win" && m.k !== "game.loss" && m.k !== "game.rival") facts.push({ k: m.k, v: g.vs.ab, t: m.text });
  facts.push({ k: r.won ? "game.win" : "game.loss", v: g.vs.ab, t: `${r.won ? "Beat" : "Lost to"} ${g.vs.name} ${r.score[0]}-${r.score[1]}` });
  if (g.name && rivalOf(col.ab, g.vs.ab)) facts.push({ k: "game.rival", v: r.won ? "won" : "lost", t: `${r.won ? "Won" : "Lost"} ${g.name}` });
}

/** A week he didn't play in (hurt or redshirt): the team plays on. */
export function collegeWithout(w: NflWorld, p: CareerPlayer, g: SchedGame, facts: Fact[], notes: string[]) {
  const col = w.col as ColState;
  // The team plays it for real, so there is a box score to read from the sideline (Dec 25, 2026; it was a score alone).
  const meIs = meId(p);
  const out = simWithout(rngFor(w.seed, "without", g.id).int(2 ** 31), col.roster.filter((x) => x.id !== meIs), makeRoster(w.seed, `${g.vs.ab}:${col.run.year}`, g.str, "college", col.run.year), g.neutral ? true : g.home, "college");
  const [us, them] = out.score;
  addGameWithout(g, us, them, col.run, out.box);
  finishWeekWith(w, p, g, us, them, facts, notes);
  if (col.run.hurt > 0) {
    col.run.hurt--;
    if (col.run.hurt === 0) {
      facts.push({ k: "return", t: "Cleared to play again" });
      notes.push("You're cleared to play.");
    }
  }
}

/** After his game: the rest of the league plays the week, the poll comes out, the depth chart moves. */
function finishWeekWith(w: NflWorld, p: CareerPlayer, g: SchedGame, us: number, them: number, facts: Fact[], notes: string[]) {
  const col = w.col as ColState;
  const reg = g.kind === "reg" || g.kind === "conf";
  if (reg) {
    const wk = weekOf(g);
    // Weeks without a game for him (a bye) are played by everyone else first.
    while (col.week < wk) playLeagueWeek(w, col, col.week, null);
    const [h, a] = g.home ? [col.ab, g.vs.ab] : [g.vs.ab, col.ab];
    recordGame(col.table, col.strength, h, a, g.home ? us : them, g.home ? them : us, sameConf(col.ab, g.vs.ab, col.run.year));
    playLeagueWeek(w, col, wk, col.ab);
    const rank = top25(col.table, col.strength, col.run.year).indexOf(col.ab);
    col.ranks.push(rank >= 0 ? rank + 1 : null);
    // His spot on the chart.
    const before = placeOf(col, p);
    // (Once a season the man ahead may be hurt or sat down: then he's in, whatever the last grade was.)
    const open = jobOpen(w) && seen(w, col) ? door(w.seed, col.ab, col.run.year, w.hs?.stars ?? 3) : null;
    const starters = STARTERS_AT[p.pos] ?? 1;
    let opened = false;
    if (open && !col.opened && wk >= open.week && before > starters && before <= starters + 2) {
      const man = col.roster.find((x) => x.id === col.depth[starters - 1]);
      col.opened = true;
      opened = true;
      col.boost = (col.boost ?? 0) + toPass(w, p, col, starters);
      if (man) notes.push(open.hurt ? LINES.hurt(man.n) : LINES.benched(man.n));
    }
    col.depth = w.short && !opened ? fairClimb(depthOrder(w, p, col), meId(p), before, starters, col.run.grades) : depthOrder(w, p, col);
    const after = placeOf(col, p);
    const n = STARTERS_AT[p.pos] ?? 1;
    if (before > n && after <= n) {
      facts.push({ k: "starter", t: `Won the starting job at ${school(col.ab).name}` });
      notes.push("Coach named you a starter.");
    } else if (before <= n && after > n) {
      facts.push({ k: "benched", t: "Lost the starting job" });
      notes.push(`Coach moved you to ${ord(after)} on the depth chart.`);
    } else if (after !== before) {
      facts.push({ k: "depth", v: after, t: `Now ${ord(after)} on the depth chart` });
      notes.push(`You're ${ord(after)} on the depth chart now.`);
    }
    // A promise made in recruiting comes due by week six.
    if (col.promise && !col.promise.kept && wk >= col.promise.by) {
      if (after <= n) col.promise.kept = true;
      else {
        col.promise.kept = false;
        col.coach.trust = clamp(col.coach.trust - 6, 0, 100);
        facts.push({ k: "promise.broken", t: `${school(col.ab).name} promised you a shot to start. Week ${wk} and you're still waiting.` });
        delete col.promise;
      }
    }
    if (wk >= 12) startPost(w, p, facts, notes);
  } else {
    postAfter(w, p, g, us, them, facts, notes);
  }
}

function playLeagueWeek(w: NflWorld, col: ColState, wk: number, skip: string | null) {
  const sched = collegeSchedule(w.seed, col.run.year);
  playWeek(w.seed, col.run.year, wk, sched[wk - 1] ?? [], col.strength, col.table, skip);
  col.week = wk + 1;
}

// ---------------------------------------------------------------- post-season

/** After week 12: conference title games, then the playoff or a bowl. */
function startPost(w: NflWorld, p: CareerPlayer, facts: Fact[], notes: string[]) {
  const col = w.col as ColState;
  while (col.week <= 12) playLeagueWeek(w, col, col.week, null);
  col.phase = "post";
  const games = titleGames(col.table, col.strength, col.run.year);
  const mine = games.find((x) => x.pair.includes(col.ab));
  for (const tg of games) {
    if (tg === mine) continue;
    const [h, a] = tg.pair;
    const [hs, as] = quickScore(w.seed, `${col.run.year}:title:${h}`, col.strength[h] ?? 60, col.strength[a] ?? 60, "college", true);
    recordGame(col.table, col.strength, h, a, hs, as, false);
    col.champs.push(hs > as ? h : a);
  }
  if (mine) {
    const vs = mine.pair[0] === col.ab ? mine.pair[1] : mine.pair[0];
    const conf = CONFERENCES[confOf(col)].name;
    col.run.games.push({ id: `g:${col.run.year}:c:title`, when: "Championship week", vs: tagOf(school(vs)), str: col.strength[vs] ?? 60, home: true, neutral: true, kind: "title", name: `${conf} championship`, stakes: `The ${conf} title` });
    notes.push(`You're playing for the ${conf} title.`);
    return;
  }
  void facts;
  void p;
  seedPlayoff(w, notes);
}

/** The field is set: his first playoff game, or a bowl, or the season is done. */
function seedPlayoff(w: NflWorld, notes: string[]) {
  const col = w.col as ColState;
  col.field = playoffField(col.champs, col.table, col.strength, col.run.year);
  col.bracket = [];
  if (col.field.includes(col.ab)) {
    const seed = col.field.indexOf(col.ab) + 1;
    notes.push(`In the playoff as the No. ${seed} seed.`);
    advanceBracket(w);
    return;
  }
  const rec = col.table[col.ab] ?? emptyRec();
  advanceBracket(w);
  if (rec.w >= 6) {
    const rng = rngFor(w.seed, "bowl", col.run.year);
    const pool = schoolsIn(col.run.year).filter((s) => s.ab !== col.ab && !col.field?.includes(s.ab) && (col.table[s.ab]?.w ?? 0) >= 6).sort((a, b) => Math.abs((col.table[a.ab]?.w ?? 0) - rec.w) - Math.abs((col.table[b.ab]?.w ?? 0) - rec.w) || a.ab.localeCompare(b.ab));
    const vs = pool[rng.int(Math.min(6, pool.length))] ?? pool[0];
    if (vs) {
      const name = rng.pick(BOWLS);
      col.run.games.push({ id: `g:${col.run.year}:c:bowl`, when: "Bowl season", vs: tagOf(vs), str: col.strength[vs.ab] ?? 60, home: false, neutral: true, kind: "bowl", name, stakes: `The ${name}` });
      notes.push(`Bowl bid: the ${name} against ${vs.name}.`);
      return;
    }
  }
  col.phase = "awards";
}

/** Pairs of the next playoff round from the winners so far. Rounds: first round, quarterfinal, semifinal, final. */
export function nextPairs(field: string[], bracket: string[][]): Pair[] | null {
  const s = (n: number) => field[n - 1] as string;
  const r = bracket.length;
  if (r === 0) return firstRound(field);
  if (r === 1) {
    const [w812, w512, w611, w710] = [bracket[0]?.[3], bracket[0]?.[0], bracket[0]?.[1], bracket[0]?.[2]];
    return [[s(1), w812], [s(4), w512], [s(3), w611], [s(2), w710]].filter((x): x is Pair => !!x[0] && !!x[1]);
  }
  if (r === 2) {
    const q = bracket[1] ?? [];
    return [[q[0], q[1]], [q[2], q[3]]].filter((x): x is Pair => !!x[0] && !!x[1]);
  }
  if (r === 3) {
    const sf = bracket[2] ?? [];
    return sf.length === 2 ? [[sf[0] as string, sf[1] as string]] : null;
  }
  return null;
}

/** Play playoff rounds until his team has a game to play or the champion is crowned. */
function advanceBracket(w: NflWorld) {
  const col = w.col as ColState;
  const field = col.field ?? [];
  const bracket = (col.bracket ??= []);
  for (let guard = 0; guard < 5; guard++) {
    const pairs = nextPairs(field, bracket);
    if (!pairs) {
      const champ = bracket[3]?.[0];
      if (champ) col.champion = champ;
      if (col.phase === "post" && !col.run.games.some((g) => !g.res)) col.phase = "awards";
      return;
    }
    const round = bracket.length;
    const mine = pairs.find((pr) => pr.includes(col.ab));
    const id = `g:${col.run.year}:c:po${round}`;
    if (mine && !col.run.games.some((g) => g.id === id)) {
      const vs = mine[0] === col.ab ? mine[1] : mine[0];
      const home = round === 0 && mine[0] === col.ab;
      col.run.games.push({ id, when: PO_ROUND_NAME[round] ?? "Playoff", vs: tagOf(school(vs)), str: col.strength[vs] ?? 60, home, neutral: round > 0, kind: "po", name: PO_ROUND_NAME[round] ?? "Playoff", stakes: round === 3 ? "For the national title" : `${PO_ROUND_NAME[round]}: win or go home` });
      return;
    }
    const winners: string[] = [];
    for (const [h, a] of pairs) {
      const played = col.run.games.find((g) => g.id === id && g.res);
      if (played && (h === col.ab || a === col.ab)) {
        winners.push(played.res?.won ? col.ab : h === col.ab ? a : h);
        continue;
      }
      const [hs, as] = quickScore(w.seed, `${col.run.year}:po${round}:${h}`, col.strength[h] ?? 60, col.strength[a] ?? 60, "college", round > 0);
      winners.push(hs > as ? h : a);
    }
    bracket.push(winners);
  }
}

function postAfter(w: NflWorld, p: CareerPlayer, g: SchedGame, us: number, them: number, facts: Fact[], notes: string[]) {
  const col = w.col as ColState;
  const won = us > them;
  if (g.kind === "title") {
    recordGame(col.table, col.strength, col.ab, g.vs.ab, us, them, false);
    col.champs.push(won ? col.ab : g.vs.ab);
    if (won) facts.push({ k: "title", v: "conf", t: `Won the ${g.name}` });
    seedPlayoff(w, notes);
    return;
  }
  if (g.kind === "po") {
    advanceBracket(w);
    if (col.champion === col.ab) facts.push({ k: "title", v: "national", t: "Won the national championship" });
    if (!col.run.games.some((x) => !x.res)) col.phase = "awards";
    return;
  }
  // A bowl.
  if (won) facts.push({ k: "game.big", v: "bowl", t: `Won the ${g.name}` });
  col.phase = "awards";
  void p;
}

// ---------------------------------------------------------------- awards and the offseason

export interface AwardDef {
  id: string;
  name: string;
}

export const COLLEGE_AWARDS: Record<string, string> = {
  poy: "College Football Player of the Year",
  "pos:QB": "Top Quarterback in the Country",
  "pos:RB": "Top Running Back in the Country",
  "pos:WR": "Top Receiver in the Country",
  "pos:TE": "Top Tight End in the Country",
  "pos:EDGE": "Top Pass Rusher in the Country",
  "pos:LB": "Top Linebacker in the Country",
  "pos:CB": "Top Defensive Back in the Country",
  "pos:S": "Top Defensive Back in the Country",
  allam1: "First-team All-American",
  allam2: "Second-team All-American",
  allconf1: "First-team all-conference",
  allconf2: "Second-team all-conference",
  fresh: "Freshman of the Year in the conference",
};

/** How the season will be remembered: one number from his grades, his numbers, the team's wins and the level. */
export function seasonScore(col: ColState, pos: string): number {
  const run = col.run;
  if (run.gs < 6) return 0;
  const rec = record(run);
  const power = CONFERENCES[confOf(col)].power;
  const s = run.stats;
  const g = Math.max(1, run.gp);
  let prod = 0;
  if (pos === "QB") prod = ((s["pyd"] ?? 0) / g - 220) / 18 + ((s["ptd"] ?? 0) - (s["int"] ?? 0) * 1.5) / g * 3 + ((s["ryd"] ?? 0) / g) / 25;
  else if (pos === "RB") prod = ((s["ryd"] ?? 0) / g - 80) / 9 + (s["rtd"] ?? 0) / g * 4;
  else if (pos === "WR" || pos === "TE") prod = ((s["recyd"] ?? 0) / g - (pos === "TE" ? 45 : 65)) / 7 + (s["rectd"] ?? 0) / g * 5;
  else if (pos === "EDGE") prod = ((s["sack"] ?? 0) / g - 0.5) * 9 + (s["tfl"] ?? 0) / g * 2;
  else if (pos === "LB") prod = ((s["tkl"] ?? 0) / g - 7) * 1.2 + (s["tfl"] ?? 0) / g * 3 + (s["dint"] ?? 0) * 1.5;
  else prod = (s["pd"] ?? 0) / g * 4 + (s["dint"] ?? 0) * 1.6 - 3;
  return avgGrade(run) + clamp(prod, -8, 14) + (rec.w - 7) * 0.7 + (power ? 2 : -2);
}

/** Season awards: facts and the award ids. Thresholds come from a seeded field of other players. */
export function collegeAwards(w: NflWorld, p: CareerPlayer): { ids: string[]; facts: Fact[] } {
  const col = w.col as ColState;
  const sc = seasonScore(col, p.pos);
  const rng = rngFor(w.seed, "awards", col.run.year);
  const field = 82 + rng.normal() * 2.5;
  const ids: string[] = [];
  const facts: Fact[] = [];
  const conf = CONFERENCES[confOf(col)].name;
  if (sc >= 74) ids.push("allconf1");
  else if (sc >= 69) ids.push("allconf2");
  if (sc >= 80) ids.push("allam1");
  else if (sc >= 77) ids.push("allam2");
  if (col.played === 0 && sc >= 68) ids.push("fresh");
  const posAward = `pos:${p.pos}`;
  if (sc >= field + 2) ids.push(posAward);
  else if (sc >= field - 1) facts.push({ k: "award.finalist", v: posAward, t: `Finalist: ${COLLEGE_AWARDS[posAward]}` });
  const offense = ["QB", "RB", "WR"].includes(p.pos);
  const poyBar = field + (offense ? 5 : 8);
  if (sc >= poyBar && record(col.run).w >= 9) ids.push("poy");
  else if (sc >= poyBar - 3) facts.push({ k: "award.finalist", v: "poy", t: `Finalist: ${COLLEGE_AWARDS["poy"]}` });
  for (const id of ids) {
    const name = COLLEGE_AWARDS[id] ?? id;
    if (id.startsWith("allconf")) facts.push({ k: "allconf", v: id === "allconf1" ? 1 : 2, t: `${name} (${conf})` });
    else if (id.startsWith("allam")) facts.push({ k: "allamerican", v: id === "allam1" ? 1 : 2, t: name });
    else facts.push({ k: "award", v: id, t: name });
  }
  return { ids, facts };
}

/** The end of a college season: awards, the history line, coaching moves. */
export function closeSeason(w: NflWorld, p: CareerPlayer, facts: Fact[], notes: string[]) {
  const col = w.col as ColState;
  const { ids, facts: af } = collegeAwards(w, p);
  col.awards = ids;
  facts.push(...af);
  const s = school(col.ab);
  const rank = col.ranks[col.ranks.length - 1];
  const cid = confOf(col);
  const confName = CONFERENCES[cid].name;
  const place = confTable(cid, col.table, col.strength, col.run.year).indexOf(col.ab) + 1;
  const finish = col.champion === col.ab ? "National champions" : col.champs.includes(col.ab) ? `${confName} champions` : col.field?.includes(col.ab) ? "Playoff" : rank ? `Finished No. ${rank}` : cid === "ind" ? "Independent" : `${ord(place)} in the ${confName}`;
  w.hist.push(seasonLine("college", col.run, tagOf(s), col.redshirt ? "Redshirt year" : finish, ids.map((id) => COLLEGE_AWARDS[id] ?? id), overallNow(p)));
  const classes = ["FR", "SO", "JR", "SR", "5Y"];
  const squad = squadOf("college", col.run, tagOf(s), meId(p), (id) => {
    if (id === meId(p)) return { year: classes[col.years] ?? "SR", ovr: overallNow(p) };
    const x = col.roster.find((r) => r.id === id);
    return x ? { year: classes[Math.min(4, x.exp)] ?? "SR", ovr: x.ovr } : undefined;
  });
  if (squad) (w.squads ??= []).push(squad);
  coachMoves(w, facts, notes);
  if (!col.redshirt && col.run.gp > 0) col.played++;
  if (col.redshirt) col.usedRedshirt = true;
  col.years++;
  col.phase = "offseason";
  delete col.portal;
}

/** Coaches on the hot seat get fired; winners get hired away; position coaches move on sometimes. */
function coachMoves(w: NflWorld, facts: Fact[], notes: string[]) {
  const col = w.col as ColState;
  const rng = rngFor(w.seed, "coach-moves", col.ab, col.run.year);
  const s = school(col.ab);
  const rec = record(col.run);
  const expected = 4 + (s.p - 40) / 8;
  const seat = clamp((col.coach.seat ?? 30) + (expected - rec.w) * 9 - 8, 0, 100);
  col.coach.seat = seat;
  if (seat >= 70 && rng.next() < 0.55 + (seat - 70) / 60) {
    facts.push({ k: "coach.fired", v: col.coach.name, t: `${col.coach.name} was fired after a ${rec.s} season` });
    notes.push(`${s.name} fired ${col.coach.name}.`);
    newHeadCoach(w, rng.next(), facts, notes);
  } else if (rec.w >= 10 && rng.next() < 0.22) {
    const bigger = schoolsIn(col.run.year + 1).filter((x) => x.p > s.p + 6 && x.ab !== col.ab);
    const dest = bigger.length ? (bigger[rng.int(bigger.length)] as School) : null;
    if (dest) {
      facts.push({ k: "coach.left", v: dest.name, t: `${col.coach.name} left for ${dest.name}` });
      notes.push(`${col.coach.name} took the job at ${dest.name}.`);
      col.coachLeftFor = dest.ab;
      newHeadCoach(w, rng.next(), facts, notes);
    }
  }
  if (rng.next() < 0.12) {
    const name = castName(w.seed, "posCoach", `${col.ab}:${col.run.year}`);
    facts.push({ k: "poscoach.left", v: col.pos.name, t: `Your position coach, ${col.pos.name}, moved on` });
    col.pos = { name, trust: 45, yrs: 0 };
    facts.push({ k: "poscoach.new", v: name, t: `${name} is your new position coach` });
  }
}

function newHeadCoach(w: NflWorld, salt: number, facts: Fact[], notes: string[]) {
  const col = w.col as ColState;
  const name = castName(w.seed, "coach", `${col.ab}:${col.run.year}:${Math.round(salt * 1000)}`);
  col.coach = { name, trust: 45, yrs: 0, seat: 20 };
  facts.push({ k: "coach.new", v: name, t: `${name} is the new head coach` });
  notes.push(`New head coach: ${name}. Everyone starts over with him.`);
}

/** `short`: the draft is open after one season played. */
export function canDeclare(col: ColState, short = false) {
  return short ? col.played >= 1 : col.years >= DECLARE_AFTER;
}

export function mustLeave(col: ColState) {
  return col.played >= MAX_PLAYED || col.years >= MAX_YEARS;
}

function offseasonTodos(w: NflWorld, p: CareerPlayer): Todo[] {
  const col = w.col as ColState;
  if (col.portal) {
    return [{ id: "c:portal-pick", kind: "decision", title: "Transfer portal: pick your school", note: col.portal.length ? "These schools want you." : "Nobody called. You can stay.", options: [...col.portal.map((ab) => ({ id: ab, label: school(ab).name, c: school(ab).c, note: portalNote(w, p, ab) })), { id: "stay", label: `Stay at ${school(col.ab).name}` }] }];
  }
  if (mustLeave(col)) return [{ id: "c:declare", kind: "decision", title: "Your college career is done", note: "No eligibility left. Next stop: the draft.", options: [{ id: "declare", label: "Enter the draft" }] }];
  const opts = [{ id: "stay", label: `Stay at ${school(col.ab).name}`, note: `Year ${col.years + 1}` }, { id: "portal", label: "Enter the transfer portal", note: col.coachLeftFor ? `${school(col.coachLeftFor).name} has your old coach` : undefined }];
  if (w.short && canDeclare(col, true)) opts.unshift({ id: "declare", label: "Go to the draft", note: "The story goes on there" });
  else if (w.short) opts.push({ id: "declare", label: "Go to the draft", note: undefined, locked: "Play a season first" } as never);
  else if (canDeclare(col)) opts.push({ id: "declare", label: "Declare for the draft", note: undefined });
  else opts.push({ id: "declare", label: "Declare for the draft", note: undefined, locked: `Football players can declare ${DECLARE_AFTER} years out of high school` } as never);
  return [{ id: "c:next", kind: "decision", title: w.short && canDeclare(col, true) ? "The draft, or another year?" : "Stay, transfer or declare", note: w.short && canDeclare(col, true) ? "Staying is yours to choose, up to four seasons. Nothing is lost by it." : "Decide what next year looks like.", options: opts.map((o) => ({ id: o.id, label: o.label, ...(o.note ? { note: o.note } : {}), ...((o as { locked?: string }).locked ? { locked: (o as { locked?: string }).locked } : {}) })) }];
}

function portalNote(w: NflWorld, p: CareerPlayer, ab: string): string {
  const col = w.col as ColState;
  const bits = [school(ab).nick];
  if (ab === col.coachLeftFor) bits.push("Your old head coach");
  const strength = schoolStrengths(w.seed, col.run.year + 1);
  const room = transferRoom(w, p, ab, strength[ab] ?? 60);
  if (!portalPromiseOn()) bits.push(room ? "A clear path to start" : "You'd have to win the job");
  else {
    bits.push(room ? "The coach promises you a real shot to start" : "No promise: you'd have to win the job");
    // (What the draft does with it: a game outside the power conferences counts a little less, draft.ts.)
    bits.push(CONFERENCES[school(ab).conf].power ? "Draft: every game counts in full" : "Draft: scouts mark these games down a little");
  }
  return bits.join(" · ");
}

/** A coach in the portal says what he'll give, and each school says what it means for the draft. New look only. */
export const PORTAL_PROMISE = { on: true };
export const portalPromiseOn = () => PORTAL_PROMISE.on && arcadeOn();

/** Would he start there next year? */
export function transferRoom(w: NflWorld, p: CareerPlayer, ab: string, str: number): boolean {
  return overallNow(p) + 2 >= str + 1 - rngFor(w.seed, "room", ab).next() * 4;
}

/** Schools that want him in the portal: by how he played and how good he is. */
export function portalOffers(w: NflWorld, p: CareerPlayer): string[] {
  const col = w.col as ColState;
  const level = overallNow(p) + avgGrade(col.run) / 12 + col.awards.length * 1.5;
  const rng = rngFor(w.seed, "portal", col.run.year);
  const out = schoolsIn(col.run.year + 1).filter((s) => s.ab !== col.ab)
    .map((s) => ({ ab: s.ab, v: level - (COLLEGE_BASE + s.p * COLLEGE_PER_PULL) + rng.normal() * 3 + (s.ab === col.coachLeftFor ? 8 : 0) }))
    .filter((x) => x.v >= 2 && x.v <= 26)
    .sort((a, b) => school(b.ab).p - school(a.ab).p || a.ab.localeCompare(b.ab))
    .slice(0, 6)
    .map((x) => x.ab);
  if (col.coachLeftFor && !out.includes(col.coachLeftFor)) out.unshift(col.coachLeftFor);
  return out.slice(0, 6);
}

/** The college cast for people(). */
export function collegeCast(w: NflWorld) {
  const col = w.col as ColState;
  const s = school(col.ab);
  setPerson(w.cast, { role: "coach", name: col.coach.name, trust: col.coach.trust, note: `Head coach, ${s.name}` });
  setPerson(w.cast, { role: "posCoach", name: col.pos.name, trust: col.pos.trust, note: `Position coach, ${s.name}` });
  const rival = col.roster.find((x) => x.id === col.rival);
  if (rival) setPerson(w.cast, { role: "rival", name: rival.n, note: `${rival.p} at ${s.name}, your class` });
}
