/**
 * Career · Basketball world — college. Every school plays a full season (its own league schedule, a league tournament,
 * a 64-team national tournament); his team's games run on the engine, the rest on the same margins the engine gives.
 * He has to win minutes from the men in front of him, and the coach who recruited him may not be there next year.
 */
import { factsLine, lifeOn, MADE_UP, nextSay, schoolFacts, sizeOf, TV_LINE, tvFans, tvOf } from "../../school-life";
import { EARN, earnedOf, earning, roleTonight, skipped } from "./minutes";
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import { prod } from "@/lib/rebuild/nba/awards";
import { toPlayer, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { clamp, NPOS, type NPos, type NStat, zeroStat } from "@/lib/rebuild/nba/types";
import type { CareerPlayer, GameAsk, GameMode, GameResult, Todo } from "../../contract";
import { addLine, boxOf, quickGame, zeroLine } from "./sim";
import { bellAt } from "../tale/world";
import { oldNum, type Man } from "../../numbers";
import { bestAt, fullMate, madeName, makeCoach, makeMate, needAt, schoolRoster, YEAR, type Mate } from "./people";
import { mePlayer, overall } from "./ratings";
import { CONFS, inConf, near, schoolAb, SCHOOLS } from "./schools";
import { coachAt, roleAt, starsOf } from "./hs";
import { campLift, decidedGame, door, EARNED, LINES, MOP_UP, mostEarned, WAIT, winJobNew } from "./win-job";
import { B_MINUS, A_MINUS } from "../../fair";
import { isStar, runToSummer, stars, starsAt, type Star } from "./league";
import { collegeNight, nightOver } from "./rival-nights";
import type { Bracket, CGame, CollegeState, HoopsWorld, Log, Offer } from "./state";
import { choiceTodo, doChoice, drillDone, drillTodo, fans, form, goalsFor, recap, roleOn, side, train, trust, turn, type Role } from "./week";

export const NON_WEEKS = 6;
export const WEEKS = 15;
export const NT_ROUND = ["First round", "Second round", "Regional semifinal", "Regional final", "National semifinal", "National final"];
const GROUP_WORD: Record<string, string> = { fin: "finishing", sht: "shooting", ply: "guards", def: "defense", reb: "bigs" };

// ---------------------------------------------------------------- the schedule

const rngOf = (w: HoopsWorld, key: string) => makeRng(mixSeed(w.seed, `${key}:${w.season}`));

/** One round of a league's schedule, by the circle method: everyone plays, home and away trade off. */
function confRound(w: HoopsWorld, conf: number, r: number): [number, number][] {
  const list = rngOf(w, `cf:${conf}`).shuffle(inConf(conf).map((s) => s.i));
  if (list.length % 2) list.push(-1);
  const n = list.length;
  const turn = r % (n - 1);
  const rest = list.slice(1);
  const spun = [...rest.slice(turn), ...rest.slice(0, turn)];
  const row = [list[0]!, ...spun];
  const flip = Math.floor(r / (n - 1)) % 2;
  const out: [number, number][] = [];
  for (let i = 0; i < n / 2; i++) {
    const [a, b] = [row[i]!, row[n - 1 - i]!];
    if (a < 0 || b < 0) continue;
    // The first seat trades home and away every round; the rest trade by where they sit, which moves by one each round.
    out.push((((i ? i : turn) + flip) % 2 ? [a, b] : [b, a]) as [number, number]);
  }
  return out;
}
const isRival = (a: number, b: number) => SCHOOLS[a]!.rival === SCHOOLS[b]!.ab || SCHOOLS[b]!.rival === SCHOOLS[a]!.ab;

/** Non-league games: the first of the week against somebody near your level, the second against anybody. Week four has the out-of-league rivalries. */
function openRound(w: HoopsWorld, wk: number, slot: number): [number, number][] {
  const rng = rngOf(w, `op:${wk}:${slot}`);
  const jitter = slot === 0 ? 16 : 200;
  const list = SCHOOLS.map((s) => ({ s, v: s.pr + rng.normal() * jitter })).sort((a, b) => b.v - a.v).map((x) => x.s.i);
  const out: [number, number][] = [];
  const used = new Set<number>();
  if (wk === 4 && slot === 0)
    for (const s of SCHOOLS) {
      const r = s.rival ? schoolAb(s.rival) : undefined;
      if (!r || r.conf === s.conf || used.has(s.i) || used.has(r.i)) continue;
      used.add(s.i).add(r.i);
      out.push((w.season + s.i) % 2 ? [s.i, r.i] : [r.i, s.i]);
    }
  const left = list.filter((i) => !used.has(i));
  while (left.length > 1) {
    const a = left.shift()!;
    let k = left.findIndex((b) => SCHOOLS[b]!.conf !== SCHOOLS[a]!.conf);
    if (k < 0) k = 0;
    const b = left.splice(k, 1)[0]!;
    const home = SCHOOLS[a]!.pr >= SCHOOLS[b]!.pr === rng.next() < 0.72 ? a : b;
    out.push(home === a ? [a, b] : [b, a]);
  }
  return out;
}
/**
 * A season in the new look (`col.fair`): a league plays itself twice over at most, home and then away, and the dates a small league has left
 * go to schools from other leagues. Outside the league nobody meets somebody twice. All of those rounds are drawn in order, so each one knows
 * who has already met.
 */
function openSeason(w: HoopsWorld): Map<number, [number, number][]> {
  const out = new Map<number, [number, number][]>();
  const met = new Set<number>();
  const key = (a: number, b: number) => Math.min(a, b) * 1000 + Math.max(a, b);
  const rivals: [number, number][] = [];
  const used = new Set<number>();
  for (const s of SCHOOLS) {
    const r = s.rival ? schoolAb(s.rival) : undefined;
    if (!r || r.conf === s.conf || used.has(s.i) || used.has(r.i)) continue;
    used.add(s.i).add(r.i);
    met.add(key(s.i, r.i));
    rivals.push((w.season + s.i) % 2 ? [s.i, r.i] : [r.i, s.i]);
  }
  for (let r = 0; r < WEEKS * 2; r++) {
    const wk = Math.floor(r / 2) + 1, slot = r % 2;
    // (Who has no league game this round: everybody before league play, then the leagues that have been round twice.)
    const free = wk <= NON_WEEKS ? SCHOOLS : CONFS.flatMap((_, c) => ((wk - NON_WEEKS - 1) * 2 + slot >= 2 * cycle(c) ? inConf(c) : []));
    if (!free.length) continue;
    const rng = rngOf(w, `op:${wk}:${slot}`);
    const list = free.map((s) => ({ s, v: s.pr + rng.normal() * (slot === 0 ? 16 : 200) })).sort((a, b) => b.v - a.v).map((x) => x.s.i);
    const games: [number, number][] = wk === 4 && slot === 0 ? [...rivals] : [];
    const busy = new Set(games.flat());
    const left = list.filter((i) => !busy.has(i));
    while (left.length > 1) {
      const a = left.shift()!;
      // (A school with nobody new from another league left to it sits the date out.)
      const k = left.findIndex((b) => SCHOOLS[b]!.conf !== SCHOOLS[a]!.conf && !met.has(key(a, b)));
      if (k < 0) continue;
      const b = left.splice(k, 1)[0]!;
      met.add(key(a, b));
      games.push(SCHOOLS[a]!.pr >= SCHOOLS[b]!.pr === rng.next() < 0.72 ? [a, b] : [b, a]);
    }
    out.set(r, games);
  }
  return out;
}
/** Rounds it takes a league to play itself once. */
const cycle = (conf: number) => {
  const n = inConf(conf).length;
  return n + (n % 2) - 1;
};
/** Everybody's games in a week (1 to 15), two rounds of them. */
export function weekPairs(w: HoopsWorld, wk: number, slot: number): [number, number][] {
  const fair = !!w.col?.fair;
  const r = (wk - NON_WEEKS - 1) * 2 + slot;
  if (wk <= NON_WEEKS) return fair ? (openSeason(w).get((wk - 1) * 2 + slot) ?? []) : openRound(w, wk, slot);
  if (fair) return [...CONFS.flatMap((_, c) => (r < 2 * cycle(c) ? confRound(w, c, r) : [])), ...(openSeason(w).get((wk - 1) * 2 + slot) ?? [])];
  return CONFS.flatMap((_, c) => confRound(w, c, (wk - NON_WEEKS - 1) * 2 + slot));
}

// ---------------------------------------------------------------- rosters

/** Anybody else's roster this season, with that school's draft prospects in it. */
export function rosterAt(w: HoopsWorld, s: number): PPlayer[] {
  const base = schoolRoster(w.seed, s, w.season, w.col?.pr[s] ?? SCHOOLS[s]!.pr).map((m) => fullMate(w.seed, m));
  for (const st of starsAt(w.lg, SCHOOLS[s]!.name)) {
    const k = base.findIndex((x) => x.p === st.p && !isStar(x.id));
    base.splice(k < 0 ? base.length - 1 : k, 1, starPlayer(w, st));
  }
  const him = bellAt(w, s);
  if (him) {
    const k = base.findIndex((x) => x.p === him.p);
    base.splice(k < 0 ? 0 : k, 1, fullMate(w.seed, { ...him, j: base[Math.max(0, k)]!.j }));
  }
  return base;
}
const starPlayer = (w: HoopsWorld, st: Star): PPlayer => (st.x ? toPlayer(st.x) : fullMate(w.seed, { ...st, j: String(1 + (st.ht + st.ovr) % 34) }));
function squadPlayers(w: HoopsWorld): PPlayer[] {
  const by = new Map(w.lg.players.filter((x) => x.pr).map((x) => [x.id, x]));
  return w.col!.squad.map((m) => {
    const st = by.get(m.id);
    return st ? toPlayer({ ...st, j: m.j }) : fullMate(w.seed, m);
  });
}

/** New look: a three-star freshman at one of the best programs starts further back (win-job.ts WAIT). A promised start is kept. */
function waits(w: HoopsWorld): number {
  const c = w.col!;
  if (!winJobNew() || !w.short || c.yr > 1 || c.promise === "start" || starsIn(w) > WAIT.stars) return 0;
  return SCHOOLS.filter((s) => s.pr > SCHOOLS[c.s]!.pr).length < WAIT.top ? WAIT.points : 0;
}

export function collegeRole(w: HoopsWorld, p: CareerPlayer, earn = false): Role {
  const c = w.col!;
  const yr = new Map(c.squad.map((m) => [m.id, m.yr]));
  const edge = c.promise === "start" && c.wk <= 6 ? 3 : c.promise === "minutes" && c.wk <= 9 ? 2 : 0;
  const r = roleOn(p, squadPlayers(w), { trust: c.tr.hc * 0.75 + c.tr.ac * 0.25, edge: edge - waits(w) + (c.boost ?? 0) + (c.yr - 1) * 0.9 + (earn ? earnedOf(w) * EARN.rating : 0), years: (id) => ((yr.get(id) ?? 2) - 1) * 0.9, label: (id) => YEAR[yr.get(id) ?? c.yr] ?? "", floor: c.tr.hc < 25 ? 0.04 : 0.1 });
  const depth = r.depth.map((d) => (d.me ? { ...d, year: YEAR[c.yr] ?? "" } : d));
  // (A three-star waiting at a big program doesn't start on ratings alone: the man ahead of him has to go down or be sat first.)
  if (!r.starter || c.opened || !waits(w) || c.wk > WAIT.until) return { ...r, depth };
  const at = depth.findIndex((d) => d.me);
  if (at === 0 && depth.length > 1) [depth[0], depth[1]] = [depth[1]!, depth[0]!];
  return { starter: false, share: Math.min(r.share, WAIT.share), depth, place: Math.max(2, r.place) };
}

function newSquad(w: HoopsWorld, p: CareerPlayer, s: number, stay: boolean): Mate[] {
  const rng = rngOf(w, `squad:${s}`);
  const fresh = schoolRoster(w.seed, s, w.season);
  /** Those who were here wear what they wore. (The dice below go by the old numbers: career/numbers.ts `oldNum`.) */
  const wore = new Map(stay && w.col ? w.col.squad.map((m) => [m.id, m.j]) : []);
  let list: Mate[];
  if (stay && w.col) {
    list = w.col.squad
      .filter((m) => m.yr < 4 && !isStar(m.id) && !(m.ovr >= 73 && rng.next() < 0.6) && rng.next() > 0.13)
      .map((m) => ({ ...m, j: oldNum(m), yr: m.yr + 1, ovr: clamp(Math.round(m.ovr + 1.6 + rng.normal() * 1.6), 40, 82) }));
    const taken = new Set([p.num, ...list.map((m) => m.j)]);
    // Recruits and transfers fill the holes, at the level the program pulls in.
    const best = bestAt(SCHOOLS[s]!.pr);
    let k = 0;
    while (list.length < 12) {
      const count = (x: NPos) => list.filter((m) => m.p === x).length + (x === p.pos ? 1 : 0);
      const spot = [...NPOS].sort((a, b) => count(a) - count(b))[0]!;
      const veteran = rng.next() < 0.45;
      list.push(makeMate(rng, `s${s}-${w.season}-n${k++}`, spot, best - (veteran ? 3.5 : 7) + rng.normal() * 3.2, veteran ? 2 + rng.int(3) : 1, taken));
    }
  } else {
    // He takes one of the open spots, so somebody at the end of the bench isn't there.
    const i = fresh.map((m) => m.p).lastIndexOf(p.pos as NPos);
    list = fresh.filter((_, k) => k !== (i >= 5 ? i : fresh.length - 1));
  }
  for (const st of starsAt(w.lg, SCHOOLS[s]!.name).slice(0, 2)) {
    const at = list.findIndex((m) => m.p === st.p && !isStar(m.id));
    list.splice(at < 0 ? list.length - 1 : at, 1, { id: st.id, n: st.n, p: st.p, ovr: st.ovr, yr: st.yr, ht: st.ht, j: String(1 + rng.int(35)) });
  }
  const seen = new Set([p.num]);
  for (const m of list) {
    while (seen.has(m.j)) m.j = String((Number(m.j) + 7) % 56);
    seen.add(m.j);
  }
  for (const m of list) {
    const j = wore.get(m.id);
    delete (m as Man).j0;
    if (j !== undefined && j !== m.j) Object.assign(m, { j, j0: m.j });
  }
  return list;
}

export function startCollege(w: HoopsWorld, p: CareerPlayer, s: number, yr: number, log: Log, from?: { promise?: Offer["say"]; stay?: boolean }) {
  const was = w.col;
  const stay = !!from?.stay && !!was && was.s === s;
  const squad = newSquad(w, p, s, stay);
  const rng = rngOf(w, `staff:${s}`);
  const drift = (i: number) => clamp(Math.round((SCHOOLS[i]!.pr * 0.72 + (was?.pr[i] ?? SCHOOLS[i]!.pr) * 0.28 + makeRng(mixSeed(w.seed, `pr:${i}:${w.season}`)).normal() * 4.2) * 10) / 10, 12, 99);
  const coach = stay ? { ...was.coach, yrs: was.coach.yrs + 1 } : was?.left?.to === s ? { ...was.coach, yrs: 0, bad: 0 } : coachAt(w.seed, s, w.season);
  const follow = was?.left?.to === s;
  w.col = {
    s,
    ...(earning(w) ? { fair: 1 as const } : {}),
    yr,
    wk: 1,
    ph: "season",
    coach,
    pos: stay && !was.left ? was.pos : { n: madeName(rng), g: rng.pick(Object.keys(GROUP_WORD)), good: rng.next() },
    tr: stay && !was.left ? { hc: clamp(was.tr.hc * 0.8 + 12, 20, 95), ac: clamp(was.tr.ac * 0.85 + 9, 20, 95) } : follow ? { hc: clamp(was.tr.hc, 45, 95), ac: 50 } : { hc: w.origin === "coachkid" ? 58 : 50, ac: 52 },
    chem: stay ? was.chem * 0.6 + 22 : 48,
    acad: 82,
    squad,
    w: SCHOOLS.map(() => 0),
    l: SCHOOLS.map(() => 0),
    cw: SCHOOLS.map(() => 0),
    cl: SCHOOLS.map(() => 0),
    pr: SCHOOLS.map((_, i) => drift(i)),
    games: [],
    stats: zeroLine(),
    gp: 0,
    gs: 0,
    grades: [],
    wins: [],
    weekDone: {},
    hurt: 0,
    awards: [],
    lastRole: null,
    bench: 0,
    ...(from?.promise ? { promise: from.promise } : {}),
  };
  for (let wk = 1; wk <= WEEKS; wk++)
    for (const slot of [0, 1]) {
      const g = weekPairs(w, wk, slot).find(([h, a]) => h === s || a === s);
      if (!g) continue;
      const opp = g[0] === s ? g[1] : g[0];
      w.col.games.push({ wk, opp, home: g[0] === s, k: wk <= NON_WEEKS ? "non" : "conf", ...(isRival(s, opp) ? { rival: 1 as const } : {}) });
    }
  if (winJobNew() && w.short) summerCamp(w, p, log);
  const role = collegeRole(w, p);
  log.fact("depth", role.place, `Opens the season ${role.place === 1 ? "first" : role.place === 2 ? "second" : `number ${role.place}`} at his spot`);
  log.note(role.starter ? "You open the season as a starter." : `You open the season behind ${role.depth.find((d) => !d.me)?.name ?? "a veteran"}.`);
  w.mock.push({ when: `${YEAR[yr]} preseason`, pick: null });
  // His numbers and his coach, the first time he walks in.
  if (lifeOn(w) && !stay) {
    const sc = SCHOOLS[s]!, said = nextSay(w, sc.ab, sizeOf("nba", sc.pr), 0, `Coach ${coach.n.replace(/^Coach /, "")}`);
    log.note(`${sc.name}: ${factsLine(schoolFacts("nba", w.seed, sc.ab, sc.pr))}. ${MADE_UP}`);
    if (said) log.note(said);
  }
}

// ---------------------------------------------------------------- winning a place (win-job.ts)

const starsIn = (w: HoopsWorld) => starsOf(w.hs?.rs ?? 50);
/** Camp, where he'd sit: a lift for a big name, never straight into the starting five. */
function summerCamp(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const c = w.col!;
  if (waits(w)) log.note(LINES.wait);
  if (c.promise === "start" || collegeRole(w, p).starter) return;
  const was = collegeRole(w, p).share;
  if (waits(w)) log.note(LINES.wait);
  c.boost = campLift(w.seed, `${c.s}:${w.season}`, starsIn(w));
  while (c.boost > 0 && collegeRole(w, p).starter) c.boost -= 1;
  if (collegeRole(w, p).share > was) log.note(LINES.camp);
}
/** After a game on the bench: good mop-up minutes count, and once a season the man ahead may be out. */
function winPlace(w: HoopsWorld, p: CareerPlayer, i: number, r: GameResult, started: boolean, log: Log) {
  const c = w.col!;
  if (started) return;
  if (decidedGame(c.pr[c.s]!, c.pr[c.games[i]!.opp]!) && (r.stats["min"] ?? 0) > 0 && r.grade >= B_MINUS && (c.earnedUp ?? 0) < mostEarned(starsIn(w))) {
    const up = Math.min(mostEarned(starsIn(w)) - (c.earnedUp ?? 0), r.grade >= A_MINUS ? EARNED.great : EARNED.good);
    c.earnedUp = (c.earnedUp ?? 0) + up;
    c.boost = (c.boost ?? 0) + up;
    log.note(LINES.earned);
  }
  const open = door(w.seed, `${c.s}:${w.season}`, starsIn(w));
  if (!open || c.opened || c.wk < open.week) return;
  const role = collegeRole(w, p);
  // (Only a man close to it gets the chance: the next one up at his spot.)
  if (role.starter || role.place > 3) return;
  const man = role.depth[Math.max(0, role.place - 2)];
  c.opened = true;
  for (let n = 0; n < 8 && !collegeRole(w, p).starter; n++) c.boost = (c.boost ?? 0) + 2;
  if (man && !man.me && collegeRole(w, p).starter) log.note(open.hurt ? LINES.hurt(man.name) : LINES.benched(man.name));
}

// ---------------------------------------------------------------- the week

const myGames = (c: CollegeState) => c.games.map((g, i) => ({ g, i })).filter(({ g }) => !g.res);
/** Games on the table now: this week's, or his next tournament game. */
export function openGames(c: CollegeState): { g: CGame; i: number }[] {
  return myGames(c).filter(({ g }) => (c.ph === "season" ? g.wk === c.wk : g.k === c.ph));
}
export function roundName(c: CollegeState, g: CGame): string {
  if (g.k === "nt") return NT_ROUND[g.rd ?? 0]!;
  if (g.k !== "ct") return "";
  const left = c.br ? 2 ** Math.round(Math.log2(Math.max(2, c.br.alive.length))) : 2;
  return left <= 2 ? "Conference final" : left <= 4 ? "Conference semifinal" : left <= 8 ? "Conference quarterfinal" : "Conference tournament";
}
const recText = (c: CollegeState, s: number) => `${c.w[s]}-${c.l[s]}`;
/** The top 25 by results so far, on the strength of who they beat. */
export function poll(w: HoopsWorld): number[] {
  const c = w.col!;
  return SCHOOLS.map((s) => ({ i: s.i, v: c.pr[s.i]! * 0.75 + (c.w[s.i]! / Math.max(1, c.w[s.i]! + c.l[s.i]!)) * 34 })).sort((a, b) => b.v - a.v).map((x) => x.i);
}

const shownOn = (w: HoopsWorld, g: CGame) => tvOf("nba", w.seed, `${w.season}:${g.wk}:${g.opp}`, SCHOOLS[w.col!.s]!.pr, SCHOOLS[g.opp]!.pr, g.k === "ct" || g.k === "nt");

function gameNote(w: HoopsWorld, g: CGame): string {
  const c = w.col!;
  const him = collegeNight(w, g.opp);
  const bits: string[] = him ? [him] : [];
  const rn = roundName(c, g);
  if (rn) bits.push(g.k === "nt" && c.br?.seed ? `${rn}. A ${c.br.seed[c.s]} seed against a ${c.br.seed[g.opp]} seed.` : `${rn}.`);
  if (g.rival) bits.push("Rivalry game.");
  const at = c.wk > 2 ? poll(w).indexOf(g.opp) + 1 : 0;
  if (at && at <= 25) bits.push(`Ranked No. ${at}.`);
  if (c.w[g.opp]! + c.l[g.opp]!) bits.push(`They're ${recText(c, g.opp)}.`);
  else if (!c.gp && !c.games.some((x) => x.res)) bits.push("Opening night.");
  else bits.push(`Their first game of the season.`);
  return bits.join(" ");
}

const suspended = (c: CollegeState) => c.acad < 20;
export function collegeTodos(w: HoopsWorld, p: CareerPlayer): Todo[] {
  const c = w.col!;
  const s = SCHOOLS[c.s]!;
  if (c.ph === "review") return [{ id: "review", kind: "advance", title: "Season's over", note: c.finish ?? "Turn in your gear and talk to the coach." }];
  if (c.ph === "decide") {
    const options = [];
    const go = w.short && c.yr < 4;
    if (c.yr < 4) options.push({ id: "stay", label: `Come back to ${s.name}`, note: c.left ? `${c.left.n} is gone. You'd start over with ${c.coach.n}.` : `Another year with ${c.coach.n}.` });
    if (c.yr < 4) options.push({ id: "portal", label: "Enter the transfer portal", note: c.left?.to !== undefined ? `${c.left.n} wants you at ${SCHOOLS[c.left.to]!.name}.` : "See who calls. You can still go back." });
    const m = w.mock[w.mock.length - 1]?.pick;
    const board = m ? `Boards have you around pick ${m}.` : "Nobody has you getting picked today.";
    // (The short school: the draft is the story's way on, and comes first.)
    if (go) options.unshift({ id: "declare", label: "Go to the draft", note: `The story goes on there. ${board}` });
    else options.push({ id: "declare", label: w.short ? "Go to the draft" : "Declare for the draft", note: board });
    return [{ id: "decide", kind: "decision", title: go ? "The draft, or another year?" : c.yr < 4 ? "Stay, move or go pro?" : "Four years done", note: go ? "Staying is yours to choose, up to four seasons. Nothing is lost by it." : "This one's yours.", options }];
  }
  if (c.ph === "portal") {
    const options = (c.portal ?? []).map((o) => ({ id: String(o.s), label: SCHOOLS[o.s]!.name, c: SCHOOLS[o.s]!.c, note: `${{ start: "You'd start.", rotation: "You'd be in the rotation.", earn: "You'd have to win minutes." }[o.role]} ${CONFS[SCHOOLS[o.s]!.conf]!.short}. ${o.say ? `They ${{ start: "promised you a starting spot", minutes: "promised you minutes from day one", develop: "promised to build your game first" }[o.say]}.` : ""}`.trim() }));
    return [{ id: "portal", kind: "decision", title: "Who wants you", note: `${options.length} schools called.`, options: [...options, { id: "back", label: `Go back to ${s.name}`, note: "They kept your spot, not your place in line." }] }];
  }
  const out: Todo[] = [];
  if (c.ph === "season" && !c.weekDone.drill && !c.hurt) out.push(drillTodo(w, p, c.wk));
  if (c.ph === "season" && !c.weekDone.choice) out.push(choiceTodo(w, p, c.wk));
  const sit = c.hurt > 0 ? `You're out (${c.hurtWhat ?? "injured"}). ${c.hurt} week${c.hurt === 1 ? "" : "s"} to go.` : suspended(c) ? "Your grades slipped. The school is sitting you for this one." : null;
  for (const { g, i } of openGames(c)) out.push({ id: `${sit ? "sit" : "game"}:${i}`, kind: sit ? "advance" : "game", title: `${g.k === "ct" || g.k === "nt" ? "vs" : g.home ? "vs" : "at"} ${SCHOOLS[g.opp]!.name}`, note: sit ?? [gameNote(w, g), lifeOn(w) ? `${TV_LINE[shownOn(w, g)]}.` : ""].filter(Boolean).join(" ") });
  if (c.ph === "season")
    out.push({
      id: "skip",
      kind: "choice",
      title: "Skip ahead",
      note: "Games are simmed from your ratings.",
      options: [
        { id: "week", label: "This week" },
        ...(c.wk <= NON_WEEKS ? [{ id: "conf", label: "To conference play" }] : []),
        { id: "month", label: "Four weeks" },
        { id: "post", label: "To the conference tournament" },
      ],
    });
  return out;
}

export function collegeAsk(w: HoopsWorld, p: CareerPlayer, i: number, mode: GameMode, earn = false): GameAsk {
  const c = w.col!;
  const g = c.games[i]!;
  const [a, b] = [SCHOOLS[c.s]!, SCHOOLS[g.opp]!];
  const base = collegeRole(w, p, earn);
  const tonight = earn ? roleTonight(w, p, "college", base, base.depth, 0.1) : { starter: base.starter, share: base.share };
  // (A game that will be over early puts the bench in.)
  const open = winJobNew() && !!w.short && !base.starter && decidedGame(c.pr[c.s]!, c.pr[g.opp]!);
  const role = open ? { ...tonight, share: Math.max(MOP_UP, tonight.share) } : tonight;
  const us = side(a.name, a.ab, a.c, a.c2, [mePlayer(p), ...squadPlayers(w)]);
  const them = side(b.name, b.ab, b.c, b.c2, rosterAt(w, g.opp));
  const seed = mixSeed(w.seed, `cg:${w.season}:${i}`);
  return { sport: "nba", mode, level: "college", ...(earn ? { five: true as const } : {}), seed, player: p, us, them, home: g.home, role, trust: Math.round(c.tr.hc), chem: Math.round(c.chem), stakes: open ? LINES.snaps : gameNote(w, g), ...(g.rival || g.k === "ct" || g.k === "nt" ? { big: true } : {}), goals: goalsFor(p, role.share, 40, seed) };
}

function record(c: CollegeState, home: number, away: number, res: [number, number], conf: boolean) {
  const [win, lose] = res[0] > res[1] ? [home, away] : [away, home];
  c.w[win]!++;
  c.l[lose]!++;
  if (conf) {
    c.cw[win]!++;
    c.cl[lose]!++;
  }
  // Standing follows results: beating the margin you should have moves you up.
  const miss = clamp((res[0] - res[1] - (c.pr[home]! - c.pr[away]!) * 0.31 - 2.8) * 0.055, -1.6, 1.6);
  c.pr[home] = clamp(c.pr[home]! + miss, 8, 100);
  c.pr[away] = clamp(c.pr[away]! - miss, 8, 100);
}

/** The rest of the country plays its week. */
function restOfWeek(w: HoopsWorld, wk: number) {
  const c = w.col!;
  const rng = rngOf(w, `wk:${wk}`);
  for (const slot of [0, 1]) for (const [h, a] of weekPairs(w, wk, slot)) if (h !== c.s && a !== c.s) record(c, h, a, quickGame(rng, c.pr[h]!, c.pr[a]!), wk > NON_WEEKS);
}

function nextWeek(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const c = w.col!;
  restOfWeek(w, c.wk);
  c.wk++;
  c.weekDone = {};
  c.acad = clamp(c.acad - 6.4, 0, 100);
  if (c.hurt > 0 && --c.hurt === 0) {
    log.fact("return", undefined, "Back from injury");
    log.note("The trainer cleared you.");
    delete c.hurtWhat;
  }
  c.tr.hc += (50 - c.tr.hc) * 0.02;
  log.wear = clamp(Math.round(((log.wear ?? p.wear) - 6) * 10) / 10, 0, 100);
  if (c.acad >= 20 && c.acad < 32) log.note(turn(w, "behind", ["You're falling behind in class. Two more weeks like this and you sit.", "Your adviser emailed. The grades are slipping toward a seat on the bench.", "A paper is late and a test went badly. Catch up, or you sit.", "The academic office has your name on a list. Get to class."]));
  if (c.wk > WEEKS) startConfTournament(w, log);
}

// ---------------------------------------------------------------- after a game

export function collegePlayed(w: HoopsWorld, p: CareerPlayer, i: number, r: GameResult, log: Log, o: { sat?: boolean } = {}) {
  const c = w.col!;
  const g = c.games[i]!;
  const role = o.sat ? null : (r.role ?? collegeRole(w, p));
  g.res = r.score;
  const [us, them] = r.score;
  record(c, g.home ? c.s : g.opp, g.home ? g.opp : c.s, g.home ? [us, them] : [them, us], g.k === "conf");
  if (r.won && c.pr[g.opp]! > 62) c.wins.push({ v: Math.round(c.pr[g.opp]!), opp: g.opp });
  if (role) {
    const s = r.stats;
    if ((s["min"] ?? 0) > 0) {
      addLine(c.stats, s);
      c.gp++;
      if (role.starter) c.gs++;
      c.grades.push(r.grade);
      if (c.grades.length > 45) c.grades.shift();
    }
    bests(w, s, log);
    if (collegeNight(w, g.opp)) nightOver(w, r.won, s["min"] ?? 0, s["pts"] ?? 0, undefined, log);
    // Minutes are how a coach says what he thinks: short nights move him less either way.
    const seen = clamp((s["min"] ?? 0) / 22, 0.25, 1.2);
    trust(w, ((r.grade - 60) * 0.075 + (r.won ? 0.5 : -0.3)) * seen, (r.grade - 57) * 0.09 * seen);
    c.chem = clamp(c.chem + (r.won ? 0.7 : -0.5) + ((s["ast"] ?? 0) - 2) * 0.12, 0, 100);
    const tv = lifeOn(w) ? shownOn(w, g) : null;
    fans(w, log, (1 + clamp((r.grade - 52) / 300, 0, 0.16) * (g.k === "nt" ? 2.5 : 1) * (0.5 + c.pr[c.s]! / 120)) * (tv ? tvFans(10_000, tv, r.grade) / 10_000 : 1));
    train(w, log, 0.05);
    const now = role.starter ? "starter" : "bench";
    c.swap = c.lastRole === now ? 0 : (c.swap ?? 0) + 1;
    const moved = !!c.lastRole && c.lastRole !== now && (!w.lines || c.swap >= 5);
    if (moved) {
      log.fact(role.starter ? "starter" : "benched", undefined, role.starter ? "Won a starting spot" : "Lost his starting spot");
      log.note(w.lines ? turn(w, role.starter ? "c-started" : "c-sat", role.starter ? ["You're in the starting five now.", "Your name went up with the starters, and stayed."] : ["You're coming off the bench now.", "The coach moved you to the second group."]) : role.starter ? "Your name was on the board with the starters tonight." : "You came off the bench tonight.");
    } else if (!c.lastRole && role.starter) log.fact("starter", undefined, `Started his first game of the season for ${SCHOOLS[c.s]!.name}`);
    if (!w.lines || !c.lastRole || moved) c.lastRole = now;
    if (c.promise && c.promise !== "develop" && c.wk >= 7 && g.k === "conf") {
      const kept = c.promise === "start" ? c.gs / Math.max(1, c.gp) > 0.5 : (c.stats["min"] ?? 0) / Math.max(1, c.gp) >= 14;
      if (!kept) {
        log.fact("promise.broken", c.promise === "start" ? "start" : "minutes", `${c.coach.n} promised ${c.promise === "start" ? "a starting spot" : "real minutes"} and it hasn't happened`);
        trust(w, -2, 0);
      }
      delete c.promise;
    }
    if (g.rival) log.fact("game.rival", r.won ? "win" : "loss", `${r.won ? "Beat" : "Lost to"} ${SCHOOLS[g.opp]!.name}, ${us}-${them}`);
    log.game(r, SCHOOLS[g.opp]!);
    if (tv) {
      if (tv === "national" && r.grade >= 70) log.note("That one was on national TV. People saw it.");
      const sc = SCHOOLS[c.s]!, said = nextSay(w, sc.ab, sizeOf("nba", sc.pr), c.gp, `Coach ${c.coach.n.replace(/^Coach /, "")}`);
      if (said) log.note(said);
    }
    c.form = form(log, c.form, r, { every: 11, bench: 7, mins: 11 });
    if (r.injury && !c.hurt) {
      // (The week he got hurt in ends before he can miss anything: one more, so that "out" means he misses games.)
      c.hurt = r.injury.weeks + (earning(w) && g.k !== "ct" && g.k !== "nt" ? 1 : 0);
      c.hurtWhat = r.injury.what;
      w.missed += r.injury.weeks;
      log.fact("injury", r.injury.what, `${r.injury.what}, out about ${r.injury.weeks} week${r.injury.weeks === 1 ? "" : "s"}`);
      log.note(`${r.injury.what}. About ${r.injury.weeks} week${r.injury.weeks === 1 ? "" : "s"}.`);
    }
    if (winJobNew() && w.short) winPlace(w, p, i, r, role.starter, log);
  } else if (suspended(c)) c.acad = 46;
  if (g.k === "ct" || g.k === "nt") {
    advanceBracket(w, p, r.won, log);
    return;
  }
  if (!openGames(c).length) nextWeek(w, p, log);
}
export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const BESTS: [string, string, number][] = [["pts", "points", 20], ["reb", "rebounds", 10], ["ast", "assists", 7], ["tpm", "threes", 5], ["blk", "blocks", 4], ["stl", "steals", 4]];
export function bests(w: HoopsWorld, s: Record<string, number>, log: Log) {
  for (const [k, word, min] of BESTS) {
    const v = s[k] ?? 0;
    if (v <= (w.best[k] ?? 0)) continue;
    w.best[k] = v;
    if (v >= min) log.fact("best", `${v} ${word}`, `A career-high ${v} ${word}`);
  }
}

/** His team plays without him (hurt, or held out). */
export function sitOut(w: HoopsWorld, p: CareerPlayer, i: number, log: Log) {
  const ask = collegeAsk(w, p, i, "sim");
  const { box, at } = boxOf({ ...ask, role: { starter: false, share: 0 }, us: { ...ask.us, roster: (ask.us.roster as PPlayer[]).filter((x) => x.id !== mePlayer(p).id) } });
  const score: [number, number] = at === 0 ? [box.hs, box.as] : [box.as, box.hs];
  const line = `${score[0]}-${score[1]}`;
  log.note(
    score[0] > score[1]
      ? turn(w, "sat-won", [`They won without you, ${line}.`, `A ${line} win, and you watched it.`, `The team got it done, ${line}. You weren't in it.`, `${line}, a win. Your jersey stayed dry.`])
      : turn(w, "sat-lost", [`They lost without you, ${line}.`, `A ${line} loss, and nothing you could do from there.`, `The team came up short, ${line}. You watched all of it.`, `${line}, a loss. They could have used you.`]),
  );
  collegePlayed(w, p, i, { mode: "sim", won: score[0] > score[1], score, stats: {}, grade: 50, plays: 0, growth: [], badgeXp: {}, fired: {}, wear: 0, moments: [] }, log, { sat: true });
}

// ---------------------------------------------------------------- tournaments

const SEED16 = [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15];
const confTable = (c: CollegeState, conf: number) => inConf(conf).map((s) => s.i).sort((a, b) => c.cw[b]! - c.cl[b]! - (c.cw[a]! - c.cl[a]!) || c.pr[b]! - c.pr[a]!);
export const confStandings = confTable;

function field(c: CollegeState, conf: number): number[] {
  const t = confTable(c, conf);
  const size = t.length > 8 ? 16 : 8;
  const order = size === 16 ? SEED16 : [1, 8, 4, 5, 3, 6, 2, 7];
  return order.map((s) => t[s - 1] ?? -1);
}
function playRound(c: CollegeState, rng: Rng, alive: number[], mine?: { won: boolean }): number[] {
  const out: number[] = [];
  for (let i = 0; i < alive.length; i += 2) {
    const [a, b] = [alive[i]!, alive[i + 1]!];
    if (a < 0 || b < 0) out.push(a < 0 ? b : a);
    else if (mine && (a === c.s || b === c.s)) out.push(mine.won ? c.s : a === c.s ? b : a);
    else {
      const [x, y] = quickGame(rng, c.pr[a]!, c.pr[b]!, { neutral: true });
      out.push(x > y ? a : b);
    }
  }
  return out;
}

function startConfTournament(w: HoopsWorld, log: Log) {
  const c = w.col!;
  const conf = SCHOOLS[c.s]!.conf;
  const top = confTable(c, conf)[0]!;
  if (top === c.s) {
    log.fact("title", "conf.season", `Won the ${CONFS[conf]!.short} regular season`);
    log.note(`${CONFS[conf]!.short} regular-season champions.`);
  }
  c.ph = "ct";
  c.br = { alive: field(c, conf), rd: 0 };
  lineUp(w, log);
}
/** Put his next tournament game on the schedule; play on past byes, and to the end if he's out. */
function lineUp(w: HoopsWorld, log: Log) {
  const c = w.col!;
  const br = c.br!;
  const rng = rngOf(w, `br:${c.ph}:${br.rd}`);
  for (let guard = 0; guard < 8; guard++) {
    if (br.alive.length === 1) return finishBracket(w, log);
    const at = br.alive.indexOf(c.s);
    if (at >= 0) {
      const opp = br.alive[at % 2 ? at - 1 : at + 1]!;
      if (opp >= 0) {
        c.games.push({ wk: c.wk, opp, home: at % 2 === 0, k: c.ph as "ct" | "nt", rd: br.rd, ...(isRival(c.s, opp) ? { rival: 1 as const } : {}) });
        return;
      }
    }
    br.alive = playRound(c, rng, br.alive);
    br.rd++;
  }
}
function advanceBracket(w: HoopsWorld, p: CareerPlayer, won: boolean, log: Log) {
  const c = w.col!;
  const br = c.br!;
  const rn = roundName(c, c.games[c.games.length - 1]!);
  br.alive = playRound(c, rngOf(w, `ply:${c.ph}:${br.rd}`), br.alive, { won });
  br.rd++;
  log.wear = clamp(Math.round(((log.wear ?? p.wear) - 1.5) * 10) / 10, 0, 100);
  // The national tournament takes three weeks; the league one takes a few days.
  if (c.hurt > 0 && c.ph === "nt" && br.rd % 2 === 0) c.hurt--;
  if (!won && c.ph === "nt") c.finish = `Lost in the ${rn.toLowerCase()} of the national tournament`;
  if (won && c.ph === "nt" && br.rd === 4) log.fact("title", "regional", "Won the region");
  lineUp(w, log);
}
function finishBracket(w: HoopsWorld, log: Log): void {
  const c = w.col!;
  const br = c.br!;
  const champ = br.alive[0]!;
  const mine = champ === c.s;
  if (c.ph === "ct") {
    const conf = SCHOOLS[c.s]!.conf;
    if (mine) {
      log.fact("title", "conf", `Won the ${CONFS[conf]!.short} tournament`);
      log.note("You cut down the net.");
    }
    return selection(w, champ, log);
  }
  br.champ = champ;
  if (mine) {
    c.finish = "National champions";
    log.fact("title", "national", `Won the national championship with ${SCHOOLS[c.s]!.name}`);
    log.note("National champions.");
    log.breaks++;
  } else log.note(`${SCHOOLS[champ]!.name} won the national title.`);
  c.ph = "review";
}

/** Selection night: 31 league champions and the best 33 of everyone else, seeded one through sixteen in four regions. */
function selection(w: HoopsWorld, champ: number, log: Log): void {
  const c = w.col!;
  const rng = rngOf(w, "select");
  const mine = SCHOOLS[c.s]!.conf;
  const auto = CONFS.map((_, k) => {
    if (k === mine) return champ;
    let a = field(c, k);
    while (a.length > 1) a = playRound({ ...c, s: -9 }, rng, a);
    return a[0]!;
  });
  const value = (i: number) => c.pr[i]! + (c.w[i]! / Math.max(1, c.w[i]! + c.l[i]!)) * 32 - (CONFS[SCHOOLS[i]!.conf]!.tier - 1) * 4;
  const large = SCHOOLS.map((s) => s.i).filter((i) => !auto.includes(i)).sort((a, b) => value(b) - value(a)).slice(0, 33);
  const all = [...auto, ...large].sort((a, b) => value(b) - value(a));
  const inIt = all.indexOf(c.s);
  const seed: Record<number, number> = {};
  const region: number[][] = [[], [], [], []];
  all.forEach((s, i) => {
    const line = Math.floor(i / 4);
    seed[s] = line + 1;
    region[line % 2 ? 3 - (i % 4) : i % 4]![line] = s;
  });
  c.br = { alive: [0, 3, 1, 2].flatMap((r) => SEED16.map((x) => region[r]![x - 1]!)), rd: 0, seed } satisfies Bracket;
  c.ph = "nt";
  if (c.hurt > 0) c.hurt--;
  if (inIt < 0) {
    c.finish = "Missed the national tournament";
    log.note("Your name wasn't called on selection night.");
    c.br.rd = 0;
    while (c.br.alive.length > 1) c.br.alive = playRound(c, rng, c.br.alive);
    return finishBracket(w, log);
  }
  c.ntSeed = seed[c.s]!;
  log.fact("nt.bid", `${c.ntSeed} seed`, `Made the national tournament as a ${c.ntSeed} seed`);
  log.note(`You're in. A ${c.ntSeed} seed.`);
  lineUp(w, log);
}

// ---------------------------------------------------------------- awards and the spring

export const statOf = (s: Record<string, number>, gp: number, gs = 0): NStat => {
  const v = (k: string) => s[k] ?? 0;
  return { ...zeroStat(), gp, gs, min: v("min"), pts: v("pts"), fgm: v("fgm"), fga: v("fga"), tpm: v("tpm"), tpa: v("tpa"), ftm: v("ftm"), fta: v("fta"), orb: v("orb"), drb: v("reb") - v("orb"), ast: v("ast"), stl: v("stl"), blk: v("blk"), tov: v("tov"), pf: v("pf"), pm: v("pm") };
};
interface Vote { n: string; me?: boolean; v: number; fr: boolean; conf: number; def: number }
/** Everyone voters are looking at: the draft prospects, the best player on each team in his league, and him. */
export function ballot(w: HoopsWorld, p: CareerPlayer): Vote[] {
  const c = w.col!;
  const out: Vote[] = [];
  const nameTo = new Map(SCHOOLS.map((s) => [s.name, s]));
  const games = Math.max(...c.w.map((x, i) => x + c.l[i]!));
  const lift = (s: number) => 0.8 + (c.w[s]! / Math.max(1, c.w[s]! + c.l[s]!)) * 0.3 + (c.pr[s]! - 60) * 0.0025;
  for (const st of stars(w.lg)) {
    const s = nameTo.get(st.school);
    if (!s || games < 6) continue;
    const x = st.x;
    if (!x || x.pr!.line.gp < 6) {
      const r = makeRng(mixSeed(w.seed, `sv:${st.id}`));
      out.push({ n: st.n, v: (13 + (st.ovr - 60) * 0.88 + r.normal() * 2.4) * lift(s.i), fr: st.yr === 1, conf: s.conf, def: (10.5 + (st.ovr - 60) * 0.3 + r.normal() * 2.2) * lift(s.i) });
      continue;
    }
    const l = x.pr!.line;
    out.push({ n: x.n, v: prod(l) * lift(s.i), fr: st.yr === 1, conf: s.conf, def: ((l.stl * 5 + l.blk * 4.4 + l.drb * 0.5) / l.gp + (x.a.idf + x.a.pdf) * 0.05) * lift(s.i) });
  }
  const mine = SCHOOLS[c.s]!.conf;
  for (const s of inConf(mine)) {
    const r = makeRng(mixSeed(w.seed, `ac:${s.i}:${w.season}`));
    for (const m of schoolRoster(w.seed, s.i, w.season, c.pr[s.i]!).slice(0, 3)) out.push({ n: m.n, v: (10.5 + (m.ovr - 60) * 0.72 + r.normal() * 1.8) * lift(s.i), fr: m.yr === 1, conf: mine, def: (9 + (m.ovr - 60) * 0.22 + r.normal() * 1.6) * lift(s.i) });
  }
  if (c.gp >= 8) {
    const l = statOf(c.stats, c.gp);
    out.push({ n: `${p.first} ${p.last}`, me: true, v: prod(l) * lift(c.s), fr: c.yr === 1, conf: mine, def: ((l.stl * 5 + l.blk * 4.4 + l.drb * 0.5) / l.gp + ((p.now["idf"] ?? 50) + (p.now["pdf"] ?? 50)) * 0.05) * lift(c.s) });
  }
  return out;
}
const placeOf = (list: Vote[], k: "v" | "def" = "v") => [...list].sort((a, b) => b[k] - a[k]).findIndex((x) => x.me) + 1;

function honors(w: HoopsWorld, p: CareerPlayer, log: Log): string[] {
  const c = w.col!;
  const all = ballot(w, p);
  const won: string[] = [];
  const conf = CONFS[SCHOOLS[c.s]!.conf]!.short;
  const give = (id: string, name: string, big = false, k = "award") => {
    won.push(name);
    log.fact(k, id, name);
    log.note(name);
    if (big) log.breaks++;
  };
  const at = placeOf(all);
  if (at) {
    if (at === 1) give("npoy", "National Player of the Year", true);
    else if (at <= 4) log.fact("award.finalist", "npoy", "Finalist for National Player of the Year");
    if (at <= 5) give("aa1", "First-team All-American", at !== 1, "allamerican");
    else if (at <= 10) give("aa2", "Second-team All-American", false, "allamerican");
    else if (at <= 15) give("aa3", "Third-team All-American", false, "allamerican");
    if (placeOf(all, "def") === 1) give("ndpoy", "National Defensive Player of the Year", true);
    const league = all.filter((x) => x.conf === SCHOOLS[c.s]!.conf);
    const la = placeOf(league);
    if (la === 1) give("cpoy", `${conf} Player of the Year`);
    if (la <= 5) give("ac1", `First-team all-${conf}`, false, "allconf");
    else if (la <= 10) give("ac2", `Second-team all-${conf}`, false, "allconf");
    if (placeOf(league, "def") === 1) give("cdpoy", `${conf} Defensive Player of the Year`);
    if (c.yr === 1) {
      const fr = all.filter((x) => x.fr);
      if (placeOf(fr) === 1) give("nfoy", "National Freshman of the Year", true);
      if (placeOf(fr.filter((x) => x.conf === SCHOOLS[c.s]!.conf)) === 1) give("cfoy", `${conf} Freshman of the Year`);
    }
  }
  if (c.finish === "National champions") {
    const nt = c.grades.slice(-6);
    if (nt.reduce((a, b) => a + b, 0) / nt.length >= 72 && (c.stats["min"] ?? 0) / Math.max(1, c.gp) >= 22) give("mop", "Most Outstanding Player of the national tournament", true);
  }
  return won;
}

/** The season is done: awards, the history line, and what happens to the coach. */
export function reviewCollege(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const c = w.col!;
  const s = SCHOOLS[c.s]!;
  c.awards = honors(w, p, log);
  const place = confTable(c, s.conf).indexOf(c.s) + 1;
  const n = inConf(s.conf).length;
  w.hist.push({ season: w.season, stage: "college", team: s.name, ab: s.ab, gp: c.gp, gs: c.gs, stats: { ...c.stats }, record: recText(c, c.s), finish: c.finish ?? "Missed the national tournament", awards: c.awards, ovr: Math.round(overall(p)) });
  log.fact("season.over", c.finish ?? "Missed the national tournament");
  // Judged against what a program like this expects.
  const rng = rngOf(w, "fate");
  const expect = n * (1 - clamp((s.pr - Math.min(...inConf(s.conf).map((x) => x.pr))) / Math.max(1, Math.max(...inConf(s.conf).map((x) => x.pr)) - Math.min(...inConf(s.conf).map((x) => x.pr))), 0.08, 0.95)) + 1.5;
  const deep = c.br?.champ === c.s ? 6 : c.games.filter((g) => g.k === "nt" && g.res && g.res[0] > g.res[1]).length;
  const over = (expect - place) / n + deep * 0.12;
  c.coach.bad = over < -0.16 ? c.coach.bad + 1 : over > 0.05 ? 0 : c.coach.bad;
  const old = c.coach;
  if (c.coach.bad >= 2 && c.coach.yrs >= 2 && rng.next() < 0.45 + c.coach.bad * 0.12) {
    c.left = { n: old.n, fired: 1 };
    log.fact("coach.fired", old.n, `${s.name} fired ${old.n}`);
    log.note(`${s.name} fired ${old.n}.`);
  } else if (over > 0.3 && s.pr < 82 && rng.next() < 0.36) {
    const to = rng.pick(SCHOOLS.filter((x) => x.pr > s.pr + 8 && x.pr < s.pr + 34));
    c.left = { n: old.n, ...(to ? { to: to.i } : {}) };
    log.fact("coach.left", to?.name ?? "", `${old.n} left for ${to?.name ?? "another job"}`);
    log.note(`${old.n} took the job at ${to?.name ?? "another school"}.`);
  }
  if (c.left) {
    c.coach = { ...makeCoach(rng), yrs: 0, bad: 0 };
    log.fact("coach.new", c.coach.n, `${s.name} hired ${c.coach.n}`);
    if (c.left.to !== undefined) c.coach = { ...c.coach };
  }
  runToSummer(w.lg);
  c.ph = "decide";
}

function portalOffers(w: HoopsWorld, p: CareerPlayer) {
  const c = w.col!;
  const rng = rngOf(w, "portal");
  const o = overall(p);
  const level = (o - 54.5 + 2.5) / 0.19 + (c.gp ? ((c.stats["min"] ?? 0) / c.gp - 14) * 0.9 : -10);
  const list = SCHOOLS.filter((s) => s.i !== c.s && s.pr <= level + 6 && s.pr >= Math.min(level - 26, 60))
    .map((s) => ({ s, need: needAt(schoolRoster(w.seed, s.i, w.season), p.pos as NPos) }))
    .map((x) => ({ ...x, v: x.need * 0.55 + near(w.home, x.s.st) * 0.2 + x.s.pr * 0.004 + rng.next() * 0.5 }))
    .sort((a, b) => b.v - a.v)
    .slice(0, 5);
  const offer = (s: number, need: number): Offer => {
    const gap = o - bestAt(SCHOOLS[s]!.pr);
    const role = gap > -14 ? roleAt(w, p, s) : "earn";
    const r = rng.next();
    return { s, hot: 0.6, need, role, say: role === "start" ? "start" : r < 0.6 ? "minutes" : "develop" };
  };
  c.portal = list.map((x) => offer(x.s.i, x.need));
  if (c.left?.to !== undefined && !c.portal.some((x) => x.s === c.left!.to)) c.portal.unshift({ ...offer(c.left.to, 0.6), say: "minutes" });
}

/** Choices that aren't games. Returns "declare" when he goes pro, "next" when a new school year should start. */
export function collegeAct(w: HoopsWorld, p: CareerPlayer, todo: string, input: { option?: string; score?: number }, log: Log): "ok" | "no" | "declare" | { s: number; stay?: boolean; promise?: Offer["say"] } {
  const c = w.col!;
  if (todo.startsWith("drill:")) {
    c.weekDone.drill = 1;
    const d = drillDone(w, log, input.score ?? 60);
    trust(w, d * 0.7, d * 1.5);
    return "ok";
  }
  if (todo === "choice:week") {
    c.weekDone.choice = 1;
    doChoice(w, p, input.option, log);
    return "ok";
  }
  if (todo.startsWith("sit:")) {
    sitOut(w, p, Number(todo.slice(4)), log);
    return "ok";
  }
  if (todo === "skip") {
    const to = input.option === "conf" ? NON_WEEKS + 1 : input.option === "month" ? c.wk + 4 : input.option === "post" ? 99 : c.wk + 1;
    let man = p;
    for (let guard = 0; guard < 60 && c.ph === "season" && c.wk < to; guard++) {
      const next = openGames(c)[0];
      if (!next) {
        nextWeek(w, man, log);
        continue;
      }
      if (c.hurt > 0 || suspended(c)) {
        sitOut(w, man, next.i, log);
        continue;
      }
      // Someone keeps him in class and on the training table while the weeks go by.
      if (!c.weekDone.choice) {
        c.weekDone.choice = 1;
        if (c.acad < 55) c.acad = clamp(c.acad + 26, 0, 100);
        else if (man.wear > 50) log.wear = clamp((log.wear ?? man.wear) - 14, 0, 100);
      }
      const r = skipped(w, collegeAsk(w, man, next.i, "sim", earning(w)));
      log.results.push(r);
      log.wear = clamp(Math.round(((log.wear ?? man.wear) + r.wear) * 10) / 10, 0, 100);
      collegePlayed(w, man, next.i, r, log);
      man = { ...man, wear: log.wear ?? man.wear };
    }
    log.notes = log.notes.filter((n) => !/ tonight\.$/.test(n));
    recap(log);
    return "ok";
  }
  if (todo === "review") {
    reviewCollege(w, p, log);
    return "ok";
  }
  if (todo === "decide") {
    if (input.option === "declare") {
      log.fact("declare", undefined, c.yr < 4 ? `Declared for the draft after his ${["", "freshman", "sophomore", "junior"][c.yr]} season` : "Four years of college, now the draft");
      return "declare";
    }
    if (input.option === "portal" && c.yr < 4) {
      log.fact("portal.in", undefined, "Entered the transfer portal");
      portalOffers(w, p);
      c.ph = "portal";
      return "ok";
    }
    if (input.option === "stay" && c.yr < 4) {
      log.fact("stay", undefined, `Came back to ${SCHOOLS[c.s]!.name}`);
      if (w.short) log.note("The whole town knows your name now. The story goes on at the draft.");
      return { s: c.s, stay: true };
    }
    return "no";
  }
  if (todo === "portal") {
    if (input.option === "back") {
      trust(w, -8, -3);
      log.fact("stay", undefined, `Tested the portal and came back to ${SCHOOLS[c.s]!.name}`);
      return { s: c.s, stay: true };
    }
    const o = c.portal?.find((x) => String(x.s) === input.option);
    if (!o) return "no";
    log.fact("transfer", SCHOOLS[o.s]!.name, `Transferred to ${SCHOOLS[o.s]!.name}`);
    return { s: o.s, ...(o.say ? { promise: o.say } : {}) };
  }
  return "no";
}
export const posCoachWord = (g: string) => GROUP_WORD[g] ?? "player development";
