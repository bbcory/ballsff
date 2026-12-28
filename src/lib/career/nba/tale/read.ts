/**
 * Career story · Basketball — how a scene asks what happened, and the short hands the scenes are written with.
 * Everything here only reads. A number in a line always comes from here, never from the words.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { Moment, TaleChoice, TaleEffect, TaleLine, TaleNow, Test } from "../../tale/types";
import { madeName } from "../world/people";
import { SCHOOLS } from "../world/schools";
import { bellClub, bellIn, BELL, clubOf, collegeAvg, drawn, sameTeam, worldOf, youIn, type Night } from "./world";

/** Who can speak. The people both sports share are named here once, so a different id is one change. */
export const TAY = "tay", AMOS = "amos", JUNIE = "junie", DAD = "parent", LOU = "lou";
/** On the phone only: a name is all they are. */
export const COACH = "Your coach", PRUITT = "Dale Pruitt", UNKNOWN = "Unknown number", PAPER = "The Ledger";
export { BELL };

export const W = (n: TaleNow) => worldOf(n.save);
const T = (n: TaleNow) => W(n).tale;
const person = (n: TaleNow, id: string) => n.tale.people[id];
export const close = (n: TaleNow, id = BELL) => person(n, id)?.close ?? 0;
export const respect = (n: TaleNow, id = BELL) => person(n, id)?.respect ?? 0;
export const silent: Test = (n) => !!person(n, BELL)?.silent;
export const talking: Test = (n) => !silent(n);
export const mark = (k: string): Test => (n) => !!n.tale.marks[k];
export const has = (n: TaleNow, k: string) => !!n.tale.marks[k];
export const not = (t: Test): Test => (n) => !t(n);
export const all = (...t: Test[]): Test => (n) => t.every((x) => x(n));
export const any = (...t: Test[]): Test => (n) => t.some((x) => x(n));
export const seen = (n: TaleNow, id: string) => n.tale.seen[id];
/** Answered in any of its versions. */
const answered = (n: TaleNow, id: string) => Object.entries(n.tale.seen).some(([k, v]) => (k === id || k.startsWith(`${id}-v-`)) && (v.pick !== undefined || !n.tale.open.includes(k)));
export const after = (id: string): Test => (n) => answered(n, id);

// ---- the five games
export const played = (n: TaleNow) => (n.stage === "hs" ? (T(n)?.nights.length ?? 0) : 5);
/**
 * The short school plays the first and the last of the five: what was written for the weeks between happens in the time between
 * its two games, and what reads one of those nights reads the opener.
 */
const short = (n: TaleNow) => !!W(n).short;
/** What the lines call the night written as game three, and the fifth. */
export const third = (n: TaleNow) => (short(n) ? "the opener" : "game three");
export const fifth = (n: TaleNow) => (short(n) ? "THE FINAL" : "GAME FIVE");
export const night = (n: TaleNow, g: number): Night | undefined => T(n)?.nights[short(n) ? (g === 5 ? 1 : 0) : g - 1];
export const inWeek = (g: number): Test => (n) => n.stage === "hs" && !!T(n) && (short(n) && played(n) === 1 ? g >= 1 && g <= 4 : short(n) && played(n) === 2 ? g === 5 : played(n) === g);
export const pts = (n: TaleNow, g: number) => night(n, g)?.pts ?? 0;
export const his = (n: TaleNow, g: number): number => night(n, g)?.his?.["pts"] ?? drawn(n.save.seed, g);
export const won = (n: TaleNow, g: number) => !!night(n, g)?.won;
/** Game three went badly enough that it is you the paper writes about. Otherwise it is his ankle. */
export const yours: Test = (n) => { const x = night(n, 3); return !!x && (x.pts < 10 || (!x.won && !x.started)); };
const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)).toFixed(1);
export const myAvg = (n: TaleNow) => avg([1, 2, 3, 4].map((g) => pts(n, g)));
/** (With the bad ankle he sat out his fourth.) */
export const hisAvg = (n: TaleNow) => avg([1, 2, 3, ...(yours(n) ? [4] : [])].map((g) => his(n, g)));

// ---- names
export const full = (n: TaleNow) => person(n, BELL)?.name ?? T(n)?.bell.name ?? "";
export const last = (s: string) => s.split(" ").slice(1).join(" ") || s;
/** "Bell" / "BELL" / "bell", whatever he is called in this career. */
export const B = (n: TaleNow) => last(full(n));
export const BB = (n: TaleNow) => B(n).toUpperCase();
export const b = (n: TaleNow) => B(n).toLowerCase();
export const tay = (n: TaleNow) => person(n, TAY)?.name ?? "";
export const mySchool = (n: TaleNow) => W(n).hs?.school ?? "";
export const hisSchool = (n: TaleNow) => W(n).hs?.games[0]?.opp ?? "";
export const num = (n: TaleNow) => n.save.player.num;
/** Somebody else on the floor that spring. */
export const another = (n: TaleNow) => madeName(makeRng(mixSeed(n.save.seed, "tale:another")));

// ---- college
const col = (n: TaleNow) => W(n).col;
export const myCollege = (n: TaleNow) => (col(n) ? SCHOOLS[col(n)!.s]!.name : "");
export const hisCollege = (n: TaleNow) => { const s = T(n)?.bell.s; return s === undefined ? "" : SCHOOLS[s]!.name; };
export const year = (n: TaleNow) => col(n)?.yr ?? 0;
export const week = (n: TaleNow) => (n.stage === "college" ? (col(n)?.ph === "season" ? (col(n)?.wk ?? 0) : 20) : 0);
export const rec = (n: TaleNow, s: number | undefined) => { const c = col(n); return c && s !== undefined ? `${c.w[s]}-${c.l[s]}` : ""; };
export const myRec = (n: TaleNow) => rec(n, col(n)?.s);
export const hisRec = (n: TaleNow) => rec(n, T(n)?.bell.s);
export const better: Test = (n) => { const c = col(n), s = T(n)?.bell.s; return !!c && s !== undefined && c.w[s]! - c.l[s]! > c.w[c.s]! - c.l[c.s]!; };
export const hisCollegeAvg = (n: TaleNow) => collegeAvg(n.save.seed, W(n).season, year(n)).toFixed(1);
export const starting = (n: TaleNow) => { const c = col(n); return n.stage === "college" ? !!c && c.gs * 2 > c.gp : !!W(n).pro?.starter; };
/** Your next game is against him (college). */
export const nextIsHim: Test = (n) => {
  const c = col(n), t = T(n);
  if (n.stage !== "college" || !c || !t || t.bell.knee === W(n).season) return false;
  const g = c.games.find((x) => !x.res && (c.ph === "season" ? x.wk === c.wk : x.k === c.ph));
  return !!g && g.opp === t.bell.s;
};
/** The night just played was against him. */
export const metNow = (n: TaleNow) => (T(n)?.last?.his ? T(n)!.met[T(n)!.met.length - 1] : undefined);
export const metBefore = (n: TaleNow) => (T(n)?.met.length ?? 0) > 1;

// ---- the league
export const drafted = (n: TaleNow) => W(n).pro?.drafted;
export const hisPick = (n: TaleNow) => { const d = bellIn(W(n))?.dr; return d ? (d[1] - 1) * 30 + d[2] : 0; };
export const isIn = (n: TaleNow) => n.stage === "pro" && !!bellIn(W(n)) && bellIn(W(n))!.t >= -1;
export const onClub = (n: TaleNow) => isIn(n) && bellIn(W(n))!.t >= 0;
export const hisClub = (n: TaleNow) => bellClub(W(n));
export const myClub = (n: TaleNow) => { const x = youIn(W(n)); return x && x.t >= 0 ? clubOf(W(n), x.t) : ""; };
export const together: Test = (n) => sameTeam(W(n));
export const moved = (n: TaleNow) => T(n)?.bell.moves ?? [];
export const askedFor = (n: TaleNow) => T(n)?.bell.joined !== undefined;
export const proYears = (n: TaleNow) => W(n).hist.filter((h) => h.stage === "pro").length;
export const age = (n: TaleNow) => n.save.player.age;
export const summer: Test = (n) => n.stage === "pro" && W(n).pro?.ph !== "season";
export const kneed = (n: TaleNow) => T(n)?.bell.knee;
/** Years since the five games. */
export const since = (n: TaleNow) => W(n).season - (W(n).hist.find((h) => h.stage === "hs")?.season ?? W(n).season);
export const coachTrust = (n: TaleNow) => { const w = W(n); return w.stage === "pro" ? (w.pro?.trust ?? 0) : w.stage === "college" || w.stage === "predraft" ? (w.col?.tr.hc ?? 0) : (w.hs?.trust ?? 0); };
export const hall = (n: TaleNow) => !!W(n).hof?.in;
export const seasons = (n: TaleNow) => W(n).hist.filter((h) => h.stage === "pro").length;
export const seasonWord = (k: number) => `${k} season${k === 1 ? "" : "s"}`;
/** A drawn chance that is the same every time it is asked in one career. */
export const lucky = (n: TaleNow, k: string, of: number) => makeRng(mixSeed(n.save.seed, `tale:luck:${k}`)).next() < of;
/** In college and the pros the story takes its time: nothing else of ours in the last `gap` steps. */
export const calm = (gap = 3): Test => (n) => !Object.values(n.tale.seen).some((s) => n.step - s.at < gap);

// ---------------------------------------------------------------- writing

type Words = TaleLine["t"];
type More = Omit<TaleLine, "who" | "t">;
export const say = (who: string, t: Words, m: More | Test = {}): TaleLine => ({ who, t, ...(typeof m === "function" ? { if: m } : m) });
/** What is seen, not said. */
export const act = (t: Words, m: More | Test = {}) => say("narrator", t, m);
export const bell = (t: Words, m: More | Test = {}) => say(BELL, t, m);
export const tays = (t: Words, m: More | Test = {}) => say(TAY, t, m);
/** Only the first of these that is true is said. */
export const first = (group: string, ...xs: TaleLine[]): TaleLine[] => xs.map((x) => ({ ...x, group }));
/** Of these, in this order, no more than `k` are said: an ending looks back at two things, not at five. */
export const atMost = (k: number, ...xs: TaleLine[]): TaleLine[] =>
  xs.map((x, i) => ({ ...x, if: (n) => (x.if?.(n) ?? true) && xs.slice(0, i).filter((y) => y.if?.(n) ?? true).length < k }));
export const pick = (id: string, t: string, lines: TaleLine[], fx: TaleEffect[] = [], when?: Test): TaleChoice => ({ id, t, ...(when ? { if: when } : {}), ...(lines.length ? { lines } : {}), ...(fx.length ? { do: fx } : {}) });
export const near = (by: number, who = BELL): TaleEffect => ({ close: who, by });
export const rate = (by: number, who = BELL): TaleEffect => ({ respect: who, by });
export const note = (m: string): TaleEffect => ({ mark: m });
export const quiet = (is: boolean): TaleEffect => ({ silent: BELL, is });
export const fans = (followers: number): TaleEffect => ({ followers });
export const coach = (trust: number): TaleEffect => ({ trust });
export const door = (world: string): TaleEffect => ({ world });

/** (Only one of a scene's versions ever plays, so a line in two of them is still said once. Worked out when it is said, not listed twice.) */
const again = (xs: TaleLine[]): TaleLine[] => xs.map((x) => ({ ...x, t: typeof x.t === "string" ? () => x.t as string : x.t }));
/** One scene that does something different by what was played, without a word changing: "<id>-v-<version>". */
export const versions = (m: Moment, vs: [string, Test, TaleEffect[]][]): Moment[] =>
  vs.map(([v, t, fx], i) => ({ ...m, id: `${m.id}-v-${v}`, if: all(m.if, t, not(after(m.id))), do: [...(m.do ?? []), ...fx], ...(i ? { lines: again(m.lines), ...(m.choices ? { choices: m.choices.map((c) => ({ ...c, ...(c.lines ? { lines: again(c.lines) } : {}) })) } : {}) } : {}) }));
/** A scene with him, and the same evening when he isn't speaking to you: `silents` are the answers that belong to the second. A silent one is never a text. */
export const orSilent = (m: Moment, silents: string[]): Moment[] => {
  const some = (keep: boolean) => (m.choices ?? []).filter((c) => silents.includes(c.id) === keep);
  return [
    { ...m, id: `${m.id}-v-talking`, if: all(m.if, talking, not(after(m.id))), choices: some(false) },
    { ...m, id: `${m.id}-v-silent`, kind: m.kind === "phone" ? "moment" : m.kind, if: all(m.if, silent, not(after(m.id))), lines: again(m.lines), choices: some(true) },
  ];
};
