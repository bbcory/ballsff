import { CHAPTER_AGENT } from "./state";
/**
 * Career · Basketball world — the draft. A grade built the way front offices talk: what he did and against whom, how
 * he tested, what they think he becomes, his body for the spot, age, health and how he came across. It lands on the
 * same scale the league uses for everyone else in the class, then thirty teams each see it a little differently and
 * pick for what their own roster needs.
 */
import { setRole } from "./minutes";
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import { aiChoice, draftSlots, makePick, needs, prospects, slotNow, teamView } from "@/lib/rebuild/nba/draft";
import { advanceOffseason } from "@/lib/rebuild/nba/offseason";
import { byId, rosterOf, twoWaysOf, type NbaSave } from "@/lib/rebuild/nba/save";
import { clamp, heightText, NPOS, type NPlayer, type NPos, zeroStat } from "@/lib/rebuild/nba/types";
import { projectedPick } from "@/lib/rebuild/nba/value";
import type { CareerPlayer, DraftPick, DraftView, GameAsk, GameMode, GameResult, Todo } from "../../contract";
import { statOf } from "./college";
import { runToSummer, syncMe } from "./league";
import { ceiling, fullNameOf, meId, mePlayer, overall, tendOf, toN } from "./ratings";
import { SCHOOLS } from "./schools";
import type { HoopsWorld, Log } from "./state";
import { toPlayer } from "@/lib/rebuild/nba/play/sim";
import { fans, goalsFor, side } from "./week";
import { boardPlace, worthAt } from "../../climb";
import { heardOf } from "../../prospect";
import { starsOf } from "./hs";

// ---------------------------------------------------------------- the grade

/** The age teams go by: how old he turns in the draft's year. */
const draftAge = (p: CareerPlayer) => p.age + 1;
/** What a pro body looks like at each spot: height and wingspan, in inches. */
const BODY: Record<NPos, [number, number]> = { PG: [74.5, 79], SG: [77, 81.5], SF: [79.5, 83.5], PF: [81, 85.5], C: [83.5, 88.5] };
interface Part { k: string; v: number; good: string; bad: string }

/** Each part on a scale where 50 is a fringe second-rounder and 90 is a top pick. */
export function parts(w: HoopsWorld, p: CareerPlayer): Part[] {
  const pos = p.pos as NPos;
  const o = overall(p);
  const c = w.col;
  const out: Part[] = [];
  let prod = 34;
  if (c && c.gp >= 4) {
    const s = statOf(c.stats, c.gp);
    const gs = s.pts + 0.4 * s.fgm - 0.7 * s.fga - 0.4 * (s.fta - s.ftm) + 0.7 * s.orb + 0.3 * s.drb + s.stl + 0.7 * s.ast + 0.7 * s.blk - 0.4 * s.pf - s.tov;
    const per = (gs / Math.max(1, s.min)) * 36;
    const mpg = s.min / s.gp;
    const faced = c.games.filter((g) => g.res).reduce((a, g) => a + c.pr[g.opp]!, 0) / Math.max(1, c.gp);
    const raw = 46 + (per - 12.6) * 3.6 + (mpg - 24) * 1.1 + (faced - 68) * 0.42;
    const sure = s.min / (s.min + 220);
    prod = clamp(34 + (raw - 34) * sure, 5, 100);
  } else if (w.hs && !c) prod = 20 + w.hs.rs * 0.5;
  out.push({ k: "prod", v: prod, good: "He produced against good teams", bad: c && (c.stats["min"] ?? 0) / Math.max(1, c.gp) < 18 ? "He hasn't played enough to judge" : "The numbers don't jump out" });
  out.push({ k: "now", v: clamp(50 + (o - 63) * 3.1, 5, 100), good: "Ready to help a team today", bad: "A long way from helping a team" });
  // Scouts see part of the ceiling, and each year's crowd misreads it one way or the other.
  const miss = makeRng(mixSeed(w.seed, `ceil:${w.season}`)).normal() * 2.4;
  // And they only believe in a ceiling they've watched him play toward.
  const watched = c ? clamp(0.3 + (c.stats["min"] ?? 0) / 900, 0.3, 1) : 0.3;
  const seen = o + Math.max(0, ceiling(p) - o) * 0.62 * (0.55 + watched * 0.45) + miss + (21 - draftAge(p)) * 0.9;
  out.push({ k: "ceil", v: clamp(50 + (seen - 76) * 3.4, 5, 100), good: "Scouts see a lot of room to grow", bad: "Scouts think he's close to what he'll be" });
  const [h, a] = BODY[pos];
  out.push({ k: "body", v: clamp(58 + (p.body.ht - h) * 5.5 + (p.body.arm - a) * 4, 10, 100), good: `${heightText(p.body.ht)} with a ${heightText(p.body.arm)} wingspan at his spot`, bad: "Undersized for his spot" });
  if (w.pre && Object.keys(w.pre.ev).length) {
    const ev = Object.values(w.pre.ev);
    out.push({ k: "combine", v: clamp(50 + (ev.reduce((x, y) => x + y, 0) / ev.length - 58) * 1.3, 5, 100), good: "He tested well", bad: "The combine didn't help him" });
  }
  const hurt = w.missed * 3.2 + Math.max(0, p.wear - 45) * 0.7;
  out.push({ k: "health", v: clamp(74 - hurt, 5, 80), good: "Clean medical", bad: w.missed >= 5 ? `Missed ${w.missed} weeks with injuries` : "A lot of miles on his legs" });
  const talk = (w.pre?.says ?? 0) * 7 + (c ? (c.tr.hc - 50) * 0.35 : 0) + (c && c.acad < 30 ? -8 : 0);
  out.push({ k: "talk", v: clamp(60 + talk, 5, 95), good: "Coaches speak up for him", bad: "Teams have questions about him" });
  return out;
}
const WEIGHT: Record<string, number> = { prod: 0.31, now: 0.25, ceil: 0.24, body: 0.08, combine: 0.06, health: 0.03, talk: 0.03 };
export function gradeNow(w: HoopsWorld, p: CareerPlayer): number {
  let sum = 0;
  let of = 0;
  for (const x of parts(w, p)) {
    sum += x.v * WEIGHT[x.k]!;
    of += WEIGHT[x.k]!;
  }
  return clamp(Math.round((sum / of) * 10) / 10, 1, 99);
}
/** What is not his game, in points of overall: how he tested, his health, how he came across. It moves him a few places, no more. */
const besides = (l: Part[]) => clamp(l.filter((x) => /^(combine|health|talk)$/.test(x.k)).reduce((n, x) => n + (x.v - 60) / 90, 0), -0.7, 0.7);
/** A career that climbs (climb.ts): where his overall has him in this class, on its own scale. */
function climbValue(w: HoopsWorld, p: CareerPlayer, more = 0): number {
  const id = meId(p), by = boardPlace("nba", overall(p) + (p.climb?.f ?? 0) + besides(parts(w, p)) + more);
  // (Four years of school cost him nothing: what the years take off is put back.)
  return worthAt(prospects(w.lg).filter((x) => x.id !== id).map(viewOf), by) + Math.max(0, draftAge(p) - 21) * 0.5;
}
const valueOf = (w: HoopsWorld, p: CareerPlayer) => (p.climb ? climbValue(w, p) : boardValue(gradeNow(w, p)));
/** The grade on the league's own scale for the class (about 83 for a first pick, 71 at thirty, 67 at sixty). */
export const boardValue = (grade: number) => 53.6 + grade * 0.305;
const viewOf = (x: NPlayer) => x.ovr * 0.45 + x.pot * 0.55 - Math.max(0, x.age - 21) * 0.5;

/** Where a value lands in this year's class: his place on a board nobody has argued about yet. */
function rankAt(save: NbaSave, v: number, skip: string): number {
  return prospects(save).filter((x) => x.id !== skip && viewOf(x) > v).length + 1;
}
const SPOTS = 60;
/** This week's published mock: near the truth, sometimes well off it. */
export function mockPick(w: HoopsWorld, p: CareerPlayer, key: string): number | null {
  const rng = makeRng(mixSeed(w.seed, `mock:${w.season}:${key}`));
  // A crowd changes its mind slowly: most of the error lasts about a month.
  const slow = makeRng(mixSeed(w.seed, `mood:${w.season}:${Math.floor(w.mock.length / 5)}`));
  // (The first boards of a freshman season go by what he was in high school, until there are games to go by: prospect.ts.)
  const heard = w.prospect?.id && w.hs && w.col?.yr === 1 && w.stage === "college" ? heardOf(starsOf(w.hs.rs), w.col.gp) : 0;
  const v = (heard ? climbValue(w, p, heard) : valueOf(w, p)) - Math.max(0, draftAge(p) - 21) * 0.5 + slow.normal() * 0.8 + rng.normal() * 0.45 + (rng.next() < 0.06 ? rng.normal() * 2.4 : 0);
  const r = rankAt(w.lg, v, meId(p));
  return r > SPOTS ? null : r;
}
export function logMock(w: HoopsWorld, p: CareerPlayer, when: string, log?: Log) {
  const pick = mockPick(w, p, `${when}:${w.mock.length}`);
  const last = w.mock[w.mock.length - 1];
  if (last && last.when.endsWith("preseason") && last.pick === null) last.pick = pick;
  w.mock.push({ when, pick });
  if (w.mock.length > 60) w.mock.shift();
  if (log && pick !== null && last && (last.pick ? last.pick - pick >= 10 : pick <= 48)) log.fact("mock", pick, `Up to No. ${pick} in the latest mock draft`);
  else if (log && last?.pick && (pick ?? 75) - last.pick >= 10) log.fact("mock", pick ?? 0, pick ? `Down to No. ${pick} in the latest mock draft` : "Out of the latest mock draft");
  // Between declaring and draft night everybody reads every one of them, moved or not.
  else if (log && w.stage === "predraft") log.fact("mock", pick ?? 0, pick ? `No. ${pick} in the latest mock draft` : "Not in the latest mock draft");
}

/** How well his game fits what a coach runs, −1…1. */
function fit(save: NbaSave, t: number, p: CareerPlayer): number {
  const fo = save.fo[t]!;
  const a = toN(p.now);
  const o = overall(p);
  return clamp(((a.tp - o) / 14) * (fo.three > 0 ? 1 : fo.three < 0 ? -0.6 : 0.2) + ((a.ath - o) / 16) * (fo.pace > 0 ? 0.8 : 0) + ((Math.max(a.idf, a.pdf) - o) / 14) * (fo.coach.def >= 78 ? 0.8 : 0.2), -1, 1);
}
const starterAt = (save: NbaSave, t: number, pos: NPos) => rosterOf(save, t).filter((x) => x.p === pos && x.r !== "tw").sort((a, b) => b.ovr - a.ovr)[0];

/** Teams showing interest: a hole at his spot, a pick in his range, a system he fits, a good workout. */
export function suitors(w: HoopsWorld, p: CareerPlayer, n = 6): { t: number; why: string; v: number; at: number }[] {
  const save = w.lg;
  const me = rankAt(save, valueOf(w, p), meId(p));
  const pos = p.pos as NPos;
  const slots = draftSlots(save);
  return save.teams
    .map((_, t) => {
      const picks = slots.length ? slots.filter((s) => s.t === t).map((s) => s.n) : save.picks.filter((k) => k.t === t && k.y === save.season && !k.sw).map((k) => (k.r === 1 ? projectedPick(save, k.o, save.season) : 30 + projectedPick(save, k.o, save.season)));
      const at = picks.sort((a, b) => Math.abs(a - me) - Math.abs(b - me))[0] ?? 99;
      const need = needs(save, t)[pos];
      const f = fit(save, t, p);
      const st = starterAt(save, t, pos);
      const old = st && st.age >= 32;
      const why = (w.pre?.tv[t] ?? 0) > 1.2 ? "Loved his workout" : need > 0.55 ? `Nobody they trust at ${pos}` : old ? `${st.n} is ${st.age}` : f > 0.45 ? "Fits how they play" : need > 0.3 ? `Thin at ${pos} behind ${st?.n ?? "the starter"}` : "Like the talent";
      return { t, why: `${why}${at < 90 ? `, pick ${at}` : ""}`, v: need * 1.6 + f + (old ? 0.5 : 0) + (w.pre?.tv[t] ?? 0) * 0.5 - Math.abs(at - me) * 0.07, at };
    })
    .sort((a, b) => b.v - a.v)
    .slice(0, n);
}

export function draftView(w: HoopsWorld, p: CareerPlayer): DraftView | null {
  if (w.stage === "pro" || w.stage === "retired" || w.stage === "hs") return null;
  const grade = p.climb ? clamp((climbValue(w, p) - 53.6) / 0.305, 1, 99) : gradeNow(w, p);
  const v = valueOf(w, p) - Math.max(0, draftAge(p) - 21) * 0.5;
  const lo = rankAt(w.lg, v + 1.3, meId(p));
  const hi = rankAt(w.lg, v - 1.3, meId(p));
  const list = parts(w, p).sort((a, b) => b.v - a.v);
  return {
    grade: Math.round(grade),
    proj: lo > SPOTS ? null : [lo, Math.min(SPOTS, Math.max(lo, hi))],
    line: w.mock.slice(-40),
    up: list.filter((x) => x.v >= 62).slice(0, 3).map((x) => x.good),
    down: list.filter((x) => x.v < 52).slice(-3).reverse().map((x) => x.bad),
    teams: suitors(w, p).map((x) => ({ name: `${w.lg.teams[x.t]!.city} ${w.lg.teams[x.t]!.n}`, ab: w.lg.teams[x.t]!.ab, c: w.lg.teams[x.t]!.c, why: x.why })),
  };
}

// ---------------------------------------------------------------- the weeks before it

/** Combine events: real pro ranges for his size, how much of the result is the body he has, and how the number reads. */
export const EVENTS: Record<string, { name: string; note: string; unit: (z: number, big: number) => string; from: (r: Record<string, number>) => number }> = {
  lane: { name: "Lane agility", note: "Around the paint and back", unit: (z, b) => `${(11.35 + b * 0.55 - z * 0.42).toFixed(2)} seconds`, from: (r) => ((r["acc"] ?? 50) + (r["pdf"] ?? 50)) / 2 },
  sprint: { name: "Three-quarter sprint", note: "Baseline to the far free-throw line", unit: (z, b) => `${(3.27 + b * 0.14 - z * 0.1).toFixed(2)} seconds`, from: (r) => r["spd"] ?? 50 },
  vert: { name: "Vertical leap", note: "One running jump", unit: (z, b) => `${(35.6 - b * 2.4 + z * 3.1).toFixed(1)} inches`, from: (r) => r["vrt"] ?? 50 },
  shoot: { name: "Shooting drill", note: "Twenty-five threes, five spots", unit: (z) => `${clamp(Math.round(13.5 + z * 3.4), 3, 24)} of 25`, from: (r) => ((r["tp"] ?? 50) * 2 + (r["mid"] ?? 50)) / 3 },
};
export const EVENT_IDS = Object.keys(EVENTS);
/** A result in real units: half the body he has, half how he did it. */
export function eventText(p: CareerPlayer, id: string, score: number): string {
  const e = EVENTS[id]!;
  const big = p.pos === "C" ? 1 : p.pos === "PF" ? 0.6 : 0;
  return e.unit(clamp((e.from(p.now) - 64) / 13, -2.2, 2.4) * 0.62 + clamp((score - 58) / 18, -2, 2) * 0.62, big);
}

export const AGENTS = [
  { id: "shark", name: "Vic Sorrentino", label: "The dealmaker", note: "Gets top dollar and says so. Teams pick up the phone, then complain about him." },
  { id: "family", name: "Denise Oakley", label: "The family friend", note: "Twelve clients, answers at midnight. Cares where you live and who you play for." },
  { id: "brand", name: "Rafe Lindqvist", label: "The brand builder", note: "Knows every company with a camera. Your name gets around before your game does." },
];

/** Her three ways: what each does is what today's three agents do. */
const WAYS = [
  { id: "shark", label: "Hard for the money", note: "She gets top dollar and says so. Teams pick up the phone, then complain about her." },
  { id: "family", label: "For the right team", note: "Answers at midnight. Cares where you live and who you play for." },
  { id: "brand", label: "For the deals", note: "Knows every company with a camera. Your name gets around before your game does." },
];

const QUESTIONS: { q: string; a: { id: string; label: string; v: number; note: string }[] }[] = [
  { q: "Say your coach is mad at you and sits you for a whole half. What do you do the next day?", a: [{ id: "own", label: "I'd ask why, and then I'd fix it", v: 1, note: "They wrote something down." }, { id: "coach", label: "I'd say, \"You're wrong about this one\"", v: -0.4, note: "Nobody said anything for a second. Then they went on." }, { id: "joke", label: "At least I'd have a great seat", v: 0.2, note: "Two of them laughed. One didn't." }] },
  { q: "We've already got somebody at your spot. He's been here ten years. How's that going to go?", a: [{ id: "learn", label: "I'd sit next to him on every flight", v: 1, note: "The coach nodded at the general manager." }, { id: "take", label: "I'd try to take his minutes", v: 0.5, note: "\"He said the same thing about you,\" the coach said." }, { id: "wait", label: "I'd wait my turn", v: -0.3, note: "They looked a little disappointed." }] },
  { q: "If we called one of your teammates right now, what would he complain about?", a: [{ id: "true", label: "I'm hard on people when we lose", v: 0.8, note: "Honest, and they could tell." }, { id: "none", label: "Nothing, I hope", v: -0.7, note: "\"Nothing at all?\" Somebody crossed something out." }, { id: "snore", label: "I snore", v: 0.3, note: "It got a laugh, and then they asked again." }] },
  { q: "Okay, you're down one with nine seconds left, and you've got two timeouts. What do we run?", a: [{ id: "self", label: "Everybody clear out, I've got it", v: 0.3, note: "\"And if they send two at you?\" You had to think about it for a second." }, { id: "read", label: "A high screen, and I watch their big man", v: 1, note: "The assistant pulled his chair closer." }, { id: "coach", label: "Whatever Coach wants", v: -0.5, note: "\"We know that. We want to hear yours.\"" }] },
  { q: "Where do you want to be in five years?", a: [{ id: "here", label: "Right here, still playing in June", v: 0.7, note: "The owner smiled at that one." }, { id: "best", label: "The best player in the league", v: 0.6, note: "Nobody told you to calm down." }, { id: "know", label: "I just want to still be in the league", v: -0.2, note: "\"That's all?\" somebody asked." }] },
  { q: "When was the last time somebody on your own team was better than you?", a: [{ id: "name", label: "Tell them who, and what he taught you", v: 1, note: "They asked how to spell his name." }, { id: "week", label: "It lasted about a week", v: 0.4, note: "The scout in the corner laughed. The coach wanted to hear about that week." }, { id: "never", label: "It hasn't happened", v: -0.5, note: "They had the film. They didn't bring it up." }] },
  { q: "It's March, we're not making the playoffs, and you're tired. What are you like at practice?", a: [{ id: "same", label: "The same as I was in November", v: 0.8, note: "\"We're going to check, you know,\" the assistant said, and smiled." }, { id: "young", label: "I'd want the ball more, so I can learn", v: 0.6, note: "The general manager underlined something." }, { id: "honest", label: "It'd be hard. Somebody should push me", v: 0.7, note: "The room liked that more than you expected." }] },
  { q: "You just had a terrible game. Who do you call?", a: [{ id: "home", label: "Home", v: 0.6, note: "\"Everybody says that, but I think you really do.\"" }, { id: "coach", label: "My old coach. It's always two words", v: 0.9, note: "They wanted to know the two words." }, { id: "nobody", label: "Nobody, I watch it again", v: 0.4, note: "\"How many times?\" You told them. They looked at each other." }] },
  { q: "How many hours a day are you on your phone? Be honest.", a: [{ id: "lot", label: "Too many. I'm working on it", v: 0.6, note: "\"Us, too,\" somebody said." }, { id: "off", label: "It's off on game days", v: 0.8, note: "\"Really? The whole day?\"" }, { id: "why", label: "Why does that matter?", v: -0.6, note: "\"We're just asking,\" somebody said." }] },
];

export function startPre(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const c = w.col!;
  if (w.lg.phase !== "off") runToSummer(w.lg);
  const rng = makeRng(mixSeed(w.seed, `pre:${w.season}`));
  const me = meId(p);
  const pos = p.pos as NPos;
  // Into the class, as one more name in it.
  w.lg.hold = me;
  w.lg.players = w.lg.players.filter((x) => x.id !== me);
  w.lg.players.push({ id: me, n: fullNameOf(p), p: pos, t: -2, j: p.num, bd: (w.season - draftAge(p)) * 10_000 + 615, age: draftAge(p), ht: p.body.ht, wt: p.body.wt, exp: 0, col: SCHOOLS[c.s]!.name, from: p.town, ovr: overall(p), pot: ceiling(p), a: toN(p.now), td: tendOf(p.now, pos), s: zeroStat(), cs: zeroStat(), dev: 1, bird: 0, mo: 65, gen: 1, pr: { rk: 0, cl: ["", "Fr.", "So.", "Jr.", "Sr."][c.yr] ?? "Sr.", kn: 60, line: statOf(c.stats, c.gp, c.gs), y: w.season } });
  w.pre = {
    step: "agent",
    ev: {},
    meas: { ht: p.body.ht, arm: p.body.arm, wt: p.body.wt, reach: Math.round(p.body.ht * 1.03 + p.body.arm * 0.32) },
    asked: rng.shuffle(QUESTIONS.map((_, i) => i)).sort((a, b) => Number(w.heard?.includes(a) ?? false) - Number(w.heard?.includes(b) ?? false)).slice(0, 3),
    says: 0,
    work: [],
    worked: 0,
    tv: {},
  };
  w.stage = "predraft";
  logMock(w, p, "Declared", log);
}

/** Who he sits down with next: the most interested team that hasn't had him in yet. */
const askingTeam = (w: HoopsWorld, p: CareerPlayer) => suitors(w, p, 8).find((x) => !w.pre!.met?.includes(x.t))?.t ?? 0;

export function preTodos(w: HoopsWorld, p: CareerPlayer): Todo[] {
  const e = w.pre!;
  const name = (t: number) => `${w.lg.teams[t]!.city} ${w.lg.teams[t]!.n}`;
  switch (e.step) {
    case "agent":
      // With the new story he has one agent, and the choice is how she works.
      if (w.tale?.chair) return [{ id: "agent", kind: "decision", title: "How should Vance work for you?", note: "Vance is your agent. She has three ways of going about it.", options: WAYS.map((a) => ({ ...a })) }];
      return [{ id: "agent", kind: "decision", title: "Pick an agent", note: "All three want you. Only one gets the call.", options: AGENTS.map((a) => ({ id: a.id, label: `${a.name}, ${a.label.toLowerCase()}`, note: a.note })) }];
    case "show":
      return [{ id: "game:show", kind: "game", title: "The showcase", note: "Ten of the best prospects in one gym. Every general manager in the league has a seat." }];
    case "combine":
      return EVENT_IDS.filter((id) => e.ev[id] === undefined).map((id) => ({ id: `combine:${id}`, kind: "combine" as const, title: EVENTS[id]!.name, note: EVENTS[id]!.note }));
    case "interview": {
      const q = QUESTIONS[e.asked[0]!]!;
      const t = askingTeam(w, p);
      return [{ id: "interview", kind: "choice", title: `Interview: ${name(t)}`, note: q.q, options: q.a.map((a) => ({ id: a.id, label: a.label })) }];
    }
    case "pick":
      return [{ id: "pickwork", kind: "decision", title: e.work.length ? `Private workouts: pick ${3 - e.work.length} more` : "Pick three private workouts", note: "A good hour in an empty gym can move a team's board. So can a bad one.", options: suitors(w, p, 10).filter((x) => !e.work.includes(x.t)).map((x) => ({ id: String(x.t), label: name(x.t), c: w.lg.teams[x.t]!.c, note: x.why })) }];
    case "workout": {
      const t = e.work[e.worked]!;
      const d = ["pull", "finish", "slide", "pnr", "post", "spot"][(t + e.worked) % 6]!;
      return [{ id: `workout:${p.pos === "C" && d === "pull" ? "post" : d}`, kind: "combine", title: `Workout: ${name(t)}`, note: `Their coach runs it. ${starterAt(w.lg, t, p.pos as NPos) ? `${starterAt(w.lg, t, p.pos as NPos)!.n} plays your spot there now.` : "They have nobody at your spot."}` }];
    }
    case "stay": {
      const m = w.mock[w.mock.length - 1]?.pick;
      return [{ id: "stayin", kind: "decision", title: "Last day to pull out", note: m ? `The latest mock has you at No. ${m}.` : "The latest mock doesn't have you in it.", options: [{ id: "in", label: "Stay in the draft", note: "No going back to school after today." }, { id: "out", label: `Go back to ${SCHOOLS[w.col!.s]!.name}`, note: "Another season, another look." }] }];
    }
    case "lottery":
      return [{ id: "lottery", kind: "advance", title: "Lottery night", note: "The order gets drawn." }];
    case "night":
      return [{ id: "draft", kind: "draft", title: "Draft night", note: "Wear something you won't hate in the pictures." }];
    case "undrafted":
      return [{ id: "udfa", kind: "contract", title: "Your phone's ringing", note: "Nobody called your name, but these teams have a spot in camp.", options: (e.chances ?? []).map((x) => ({ id: String(x.t), label: name(x.t), c: w.lg.teams[x.t]!.c, note: x.why })) }];
    default:
      return [];
  }
}

/** The showcase: the best of the class on both sides. */
export function showAsk(w: HoopsWorld, p: CareerPlayer, mode: GameMode, earn = false): GameAsk {
  const list = prospects(w.lg).filter((x) => x.id !== meId(p)).sort((a, b) => a.pr!.rk - b.pr!.rk);
  const teams: NPlayer[][] = [[], []];
  const mine = p.pos as NPos;
  for (const pos of [...NPOS, ...NPOS]) {
    const want = [0, 1].filter((k) => !(k === 0 && pos === mine && teams[0]!.every((x) => x.p !== pos)) || teams[0]!.length > 4);
    for (const k of want) {
      const i = list.findIndex((x) => x.p === pos);
      if (i >= 0) teams[k]!.push(list.splice(i, 1)[0]!);
    }
  }
  const seed = mixSeed(w.seed, `show:${w.season}`);
  return {
    sport: "nba", mode, level: "college", seed, player: p, home: false, // the visitors wear white
    us: side("Team White", "WHT", "#e5e7eb", "#111827", [mePlayer(p), ...teams[0]!.map(toPlayer)]),
    them: side("Team Black", "BLK", "#111827", "#e5e7eb", teams[1]!.map(toPlayer)),
    role: earn ? setRole("college", 0.62) : { starter: true, share: 0.62 }, trust: 50, chem: 45, stakes: "Thirty general managers in folding chairs.", goals: goalsFor(p, 0.62, 40, seed),
  };
}
export function showPlayed(w: HoopsWorld, p: CareerPlayer, r: GameResult, log: Log) {
  const e = w.pre!;
  e.show = r.grade;
  const rng = makeRng(mixSeed(w.seed, `showtv:${w.season}`));
  w.lg.teams.forEach((_, t) => (e.tv[t] = Math.round(((e.tv[t] ?? 0) + (r.grade - 58) * 0.035 + rng.normal() * 0.35) * 100) / 100));
  log.note(r.grade >= 74 ? "You were the best player in the gym for stretches. Phones came out." : r.grade >= 55 ? "A solid night. Nobody left early, nobody left angry." : "It didn't go your way, and everybody saw it.");
  log.fact(r.won ? "game.win" : "game.loss", "BLK");
  if (r.grade >= 80) log.fact("game.big", "showcase", "Took over the pre-draft showcase");
  fans(w, log, 1 + clamp((r.grade - 45) / 250, 0, 0.2));
  e.step = "combine";
}

export function preAct(w: HoopsWorld, p: CareerPlayer, todo: string, input: { option?: string; score?: number }, log: Log): "ok" | "no" | "back" | "pro" {
  const e = w.pre!;
  if (todo === "agent") {
    const a = AGENTS.find((x) => x.id === input.option);
    if (!a) return "no";
    e.agent = a.id;
    const name = w.tale?.chair ? CHAPTER_AGENT : a.name;
    log.fact("agent", name, `Signed with ${name}`);
    if (a.id === "brand") fans(w, log, 1.4);
    e.step = "show";
    return "ok";
  }
  if (todo.startsWith("combine:")) {
    const id = todo.slice(8);
    if (!EVENTS[id]) return "no";
    const score = clamp(input.score ?? 58, 0, 100);
    e.ev[id] = score;
    log.note(`${EVENTS[id]!.name}: ${eventText(p, id, score)}.`);
    if (EVENT_IDS.every((k) => e.ev[k] !== undefined)) {
      const avg = Object.values(e.ev).reduce((x, y) => x + y, 0) / EVENT_IDS.length;
      log.fact("combine", Math.round(avg), avg >= 74 ? "One of the best combines in the class" : avg >= 55 ? "Tested about where teams expected" : "The combine hurt more than it helped");
      logMock(w, p, "Combine", log);
      e.step = "interview";
    }
    return "ok";
  }
  if (todo === "interview") {
    const q = QUESTIONS[e.asked[0]!]!;
    const a = q.a.find((x) => x.id === input.option);
    if (!a) return "no";
    const t = askingTeam(w, p);
    // The same answer lands differently in different rooms.
    const room = makeRng(mixSeed(w.seed, `room:${t}:${a.id}`)).normal() * 0.35;
    e.tv[t] = Math.round(((e.tv[t] ?? 0) + (a.v + room) * 1.1) * 100) / 100;
    e.says += a.v / 3;
    log.fact("interview", w.lg.teams[t]!.ab, `Interviewed with the ${w.lg.teams[t]!.n}`);
    log.note(a.note);
    (e.met ??= []).push(t);
    (w.heard ??= []).push(e.asked.shift()!);
    if (!e.asked.length) e.step = "pick";
    return "ok";
  }
  if (todo === "pickwork") {
    const t = Number(input.option);
    if (!Number.isInteger(t) || !w.lg.teams[t] || e.work.includes(t)) return "no";
    e.work.push(t);
    if (e.work.length >= 3) e.step = "workout";
    return "ok";
  }
  if (todo.startsWith("workout:")) {
    const t = e.work[e.worked]!;
    const s = clamp(input.score ?? 58, 0, 100);
    e.lastWork = s;
    e.tv[t] = Math.round(((e.tv[t] ?? 0) + (s - 54) * 0.06) * 100) / 100;
    const n = `The ${w.lg.teams[t]!.n}`;
    log.note((s >= 78 ? [`${n} asked if you could stay another hour.`, `${n} sent somebody running for the owner halfway through.`, `${n} rebounded for you themselves by the end.`] : s >= 52 ? [`${n} thanked you and gave nothing away.`, `${n} shook your hand, wrote for a while, and shook it again.`, `${n} asked for one more trip. You couldn't tell if that was good.`] : [`${n} cut it short.`, `${n} said they'd seen what they needed. It had been twenty minutes.`, `${n} were very polite about it.`])[e.worked % 3]!);
    e.worked++;
    if (e.worked >= 3) {
      logMock(w, p, "Workouts", log);
      e.step = w.col!.yr < 4 ? "stay" : "lottery";
    }
    return "ok";
  }
  if (todo === "stayin") {
    if (input.option === "out") return "back";
    if (input.option !== "in") return "no";
    e.step = "lottery";
    return "ok";
  }
  if (todo === "lottery") {
    if (w.lg.off?.step === "recap") advanceOffseason(w.lg, { auto: true });
    const first = w.lg.off?.lottery?.find((x) => x.pick === 1);
    if (first) log.note(`The ${w.lg.teams[first.t]!.n} pick first.`);
    logMock(w, p, "Final mock", log);
    e.step = "night";
    return "ok";
  }
  if (todo === "draft") {
    runNight(w, p, log);
    return w.pre!.step === "undrafted" ? "ok" : "pro";
  }
  if (todo === "udfa") {
    const t = Number(input.option);
    if (!e.chances?.some((x) => x.t === t)) return "no";
    e.work = [t];
    log.fact("team", w.lg.teams[t]!.ab, `Signed with the ${w.lg.teams[t]!.n} after the draft`);
    return "pro";
  }
  return "no";
}

// ---------------------------------------------------------------- the night

/** Somebody further down wants a man who's still there: he gives up his own pick and a second to come and get him. */
function moveUp(save: NbaSave, rng: Rng): string | null {
  const now = slotNow(save);
  if (!now || now.n > 45 || rng.next() > 0.085) return null;
  const slots = draftSlots(save);
  const target = aiChoice(save, now.t);
  const pool = slots.filter((s) => s.n > now.n + 1 && s.n <= now.n + 10 && s.t !== now.t && s.r === now.r);
  for (const s of rng.shuffle(pool)) {
    const want = aiChoice(save, s.t);
    if (!want || want.id === target?.id || teamView(save, s.t, want, needs(save, s.t)) < teamView(save, s.t, target ?? want, needs(save, s.t)) + 0.8) continue;
    const pk = (o: number, r: number) => save.picks.find((k) => k.y === save.season && k.r === r && k.o === o && !k.sw);
    const [a, b] = [pk(now.o, now.r), pk(s.o, s.r)];
    const extra = save.picks.find((k) => k.r === 2 && k.t === s.t && k.y > save.season && k.y <= save.season + 3 && !k.sw);
    if (!a || !b || !extra) continue;
    a.t = s.t;
    b.t = now.t;
    extra.t = now.t;
    return `${save.teams[s.t]!.ab} send No. ${s.n} and a ${extra.y} second to ${save.teams[now.t]!.ab}`;
  }
  return null;
}

function sayOf(w: HoopsWorld, p: CareerPlayer | null, x: NPlayer, t: number, n: number, rank: number, rng: Rng): string {
  const save = w.lg;
  const st = starterAt(save, t, x.p);
  const need = needs(save, t)[x.p];
  const team = save.teams[t]!.n;
  const drop = n - rank;
  const list: string[] = [];
  if (p) {
    if (drop >= 9) list.push(`Everybody in the building had him gone an hour ago. The ${team} can't believe it.`);
    if (drop <= -9) list.push(`Nobody's mock had this. The ${team} saw something, and they didn't wait to find out who else did.`);
    if ((w.pre?.tv[t] ?? 0) > 1.4) list.push("They worked him out in private and never stopped talking about it.");
    if (need > 0.5) list.push(`They needed a ${x.p} and he can play tomorrow${st ? `. ${st.n} is all they have there` : ""}.`);
    list.push(`${heightText(x.ht)} from ${x.col}. ${st ? `He'll learn behind ${st.n}` : "There's a spot waiting for him"}.`);
    return list[0]!;
  }
  if (drop >= 12) list.push("A long wait, and it's over.", "Somebody's going to regret passing.");
  if (drop <= -12) list.push("A reach on most boards.", "Not a name anyone had here.");
  if (need > 0.6) list.push(`Fills a hole at ${x.p}.`, `They came in needing a ${x.p}.`);
  if (x.age >= 22) list.push("Four years of college. He'll be ready in October.");
  if (x.age <= 19) list.push("Nineteen years old. This one's about later.");
  if (x.a.tp >= x.ovr + 8) list.push("He can shoot. Start there.");
  if (x.a.idf >= x.ovr + 8 || x.a.pdf >= x.ovr + 8) list.push("They bought defense tonight.");
  if (x.a.ath >= x.ovr + 10) list.push("The best athlete left on the board.");
  list.push(`${st ? `He'll come off the bench behind ${st.n}` : `The ${team} start over at ${x.p}`}.`);
  return rng.pick(list);
}

export function runNight(w: HoopsWorld, p: CareerPlayer, log: Log) {
  const save = w.lg;
  const e = w.pre!;
  if (save.off?.step === "recap") advanceOffseason(save, { auto: true });
  if (save.off?.step === "lottery") advanceOffseason(save);
  const id = meId(p);
  syncMe(save, p);
  const me = byId(save, id)!;
  me.age = draftAge(p);
  const agentLift = e.agent === "shark" ? 0.35 : 0;
  me.pr = { ...me.pr!, v: valueOf(w, p) + (e.show !== undefined ? (e.show - 58) * 0.02 : 0) + agentLift };
  me.pr.tv = {};
  const f = save.teams.map((_, t) => fit(save, t, p));
  save.teams.forEach((_, t) => (me.pr!.tv![t] = (e.tv[t] ?? 0) + f[t]! * 0.8));
  const order = [...prospects(save)].sort((a, b) => (b.id === id ? me.pr!.v! : viewOf(b)) - (a.id === id ? me.pr!.v! : viewOf(a)));
  const rank = new Map(order.map((x, i) => [x.id, i + 1]));
  const rng = makeRng(mixSeed(w.seed, `night:${w.season}`));
  const night: DraftPick[] = [];
  const mock = w.mock[w.mock.length - 1]?.pick ?? null;
  for (let guard = 0; guard < 80; guard++) {
    const traded = moveUp(save, rng);
    const slot = slotNow(save);
    if (!slot) break;
    const x = aiChoice(save, slot.t);
    if (!x) break;
    const mine = x.id === id;
    const say = sayOf(w, mine ? p : null, x, slot.t, slot.n, rank.get(x.id) ?? slot.n, rng);
    const col = x.col;
    if (!makePick(save, x.id).ok) break;
    const tm = save.teams[slot.t]!;
    const note = traded ?? (slot.note && slot.note !== "" && !slot.note.startsWith("From") ? slot.note : undefined);
    night.push({ round: slot.r, pick: slot.n, team: `${tm.city} ${tm.n}`, ab: tm.ab, c: tm.c, name: x.n, pos: x.p, from: col, say, ...(mine ? { me: true } : {}), ...(note ? { traded: note } : {}) });
    if (mine) {
      log.fact("draft.pick", slot.n, `Picked ${ordinal(slot.n)} overall by the ${tm.city} ${tm.n}`);
      log.fact("draft.round", slot.r);
      log.fact("team", tm.ab);
      if (mock && slot.n - mock >= 8) log.fact("draft.slide", slot.n - mock, `Slid ${slot.n - mock} spots from where the last mock had him`);
      else if (mock && mock - slot.n >= 8) log.fact("draft.rise", mock - slot.n, `Went ${mock - slot.n} spots higher than the last mock`);
      fans(w, log, 1.25 + Math.max(0, 31 - slot.n) * 0.03);
    }
  }
  w.night = night;
  if (!night.some((x) => x.me)) {
    log.fact("draft.undrafted", undefined, "Went undrafted");
    log.note("Sixty names, none of them yours. The phone rang ten minutes later.");
    e.step = "undrafted";
    // Camp spots go to teams with an open two-way slot and a reason to look.
    e.chances = suitors(w, p, 12).filter((x) => twoWaysOf(save, x.t).length < 4).slice(0, 4).map((x) => ({ t: x.t, why: `A two-way deal to come to camp. ${x.why.split(",")[0]}.` }));
    if (!e.chances.length) e.chances = suitors(w, p, 3).map((x) => ({ t: x.t, why: "A look in camp." }));
  } else e.step = "done";
}
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
