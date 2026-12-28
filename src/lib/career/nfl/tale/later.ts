/**
 * Career · Football, the league years: what chapters 3 to 5 (somebody.ts, name.ts, turn.ts) share: what the league itself knows, the man drafted at his position, and how a
 * scene is put together. Everything is read off the real roster and the story's facts; what the game doesn't have keeps its scene waiting, it is never made up. Pure.
 */
import { archetypeFor, ovrFrom } from "@/lib/rebuild/positions";
import { buildAttrs } from "@/lib/rebuild/ratings";
import type { Player } from "@/lib/rebuild/types";
import type { CareerSave } from "../../contract";
import type { Chapter, Tag } from "../../tale/season";
import type { Moment, TaleChoice, TaleLine, TaleNow, Test } from "../../tale/types";
import { leagueMe } from "../world/pro";
import type { NflWorld } from "../world/state";
import { rngFor } from "../world/util";
import { friendIn } from "./friend";
import { all, pros, says, W } from "./read";

export const crandall = says("crandall"), sut = says("sut"), tull = says("tull"), friend = says("friend"), parent = says("parent"), mari = says("mari"), harold = says("harold");
export const mulgrew = says("mulgrew"), hollings = says("hollings"), lou = says("lou"), barber = says("barber"), two = says("chair"), you = says("you"), see = says("narrator");
export const agent = says("Your agent"), gm = says("The GM"), painter = says("The painter"), junie = says("Junie"), dooley = says("Dooley"), vickery = says("Vickery");

// ---------------------------------------------------------------- the league

export const VICKERY = "g-story-vickery";
const lg = (n: TaleNow) => W(n).pro?.league;
export const mine = (n: TaleNow) => (lg(n) ? leagueMe(lg(n)!, n.save.player) : undefined);
const man = (id: string) => (n: TaleNow) => lg(n)?.players.find((x) => x.id === id);
const cr = man("g-tape-crandall"), su = man("g-tape-sut"), tu = man("guy-tull"), vi = man(VICKERY);
const onTeam = (n: TaleNow, p: Player | undefined) => { const me = mine(n); return !!p && !!me && me.t >= 0 && p.t === me.t; };
export const crandallHere: Test = (n) => onTeam(n, cr(n));
export const crandallGone: Test = (n) => !onTeam(n, cr(n));
export const sutOn: Test = (n) => (su(n)?.t ?? -1) >= 0;
export const sutCut: Test = (n) => !!su(n) && (su(n)!.t ?? -1) < 0;
export const tullOn: Test = (n) => (tu(n)?.t ?? -1) >= 0;
/** The best man at his spot on his club. */
const first = (n: TaleNow, p: Player | undefined) => !!p && p.t >= 0 && !lg(n)!.players.some((x) => x.id !== p.id && x.t === p.t && x.p === p.p && x.ovr > p.ovr);
export const iStart: Test = (n) => !cut(n) && first(n, mine(n));
export const tullStarts: Test = (n) => first(n, tu(n));
export const playsTull: Test = (n) => {
  const l = lg(n), me = mine(n), him = tu(n);
  if (!l?.schedule || !me || me.t < 0 || !him || him.t < 0 || him.t === me.t) return false;
  return l.schedule.some((g) => g.week === l.week && ((g.h === me.t && g.a === him.t) || (g.a === me.t && g.h === him.t)));
};
export const vickeryHere: Test = (n) => onTeam(n, vi(n));
export const vickeryStarts: Test = (n) => onTeam(n, vi(n)) && !!mine(n) && vi(n)!.ovr >= mine(n)!.ovr;
export const cut: Test = (n) => (mine(n)?.t ?? -1) < 0;
/** He will be on the field: a scene before a game is only for a game he plays in. */
export const fit: Test = (n) => !cut(n) && !(mine(n)?.inj?.w ?? 0) && week(n) <= 22;
export const weeksOut = (n: TaleNow) => mine(n)?.inj?.w ?? 0;
export const hurtFor = (w: number): Test => (n) => weeksOut(n) >= w;
export const week = (n: TaleNow) => lg(n)?.week ?? 0;
export const playoffs: Test = (n) => week(n) >= 19 && week(n) <= 22 && !cut(n);
export const season = (n: TaleNow) => W(n).year;
export const thisYear = (...k: string[]): Test => (n) => n.save.facts.some((f) => k.includes(f.k) && f.s === season(n));
export const ever = (...k: string[]): Test => (n) => n.save.facts.some((f) => k.includes(f.k));
export const justNow = (steps: number, ...k: string[]): Test => (n) => n.save.facts.some((f) => k.includes(f.k) && n.step - f.at <= steps);
export const lostRow = (k: number): Test => (n) => { const g = n.save.facts.filter((f) => f.k === "game.win" || f.k === "game.loss").slice(-k); return g.length === k && g.every((f) => f.k === "game.loss"); };
export const won: Test = (n) => !!n.last?.won;
export const stat = (n: TaleNow, k: string) => n.last?.stats[k] ?? 0;
export const played: Test = (n) => !!n.last && ["att", "car", "tgt", "rec", "tkl", "sack", "pd", "snaps"].some((k) => stat(n, k) > 0);
/** The friend has stopped playing, and still answers. */
export const friendTires: Test = (n) => { const f = friendIn(W(n)); return !n.tale.people["friend"]?.silent && (!f || !!f.done || !man(f.id)(n)); };
export const friendOk: Test = (n) => !n.tale.people["friend"]?.silent;

/** Quarterback, back, catcher, defensive back, front. */
export type Job = "qb" | "rb" | "wr" | "db" | "front";
export const job = (n: TaleNow): Job => ({ QB: "qb", RB: "rb", WR: "wr", TE: "wr", CB: "db", S: "db" } as Record<string, Job>)[n.save.player.pos] ?? "front";
export const byJob = (who: ReturnType<typeof says>, words: Record<Job, string>, x: Parameters<typeof who>[1] = {}): TaleLine => who((n) => words[job(n)], x);
/** The one thing the box score counts for his job went right. */
export const didIt: Test = (n) => ({ qb: n.last?.stats["int"] !== undefined && stat(n, "int") === 0 && stat(n, "att") > 0, rb: stat(n, "car") > 0 && !stat(n, "fum"), wr: stat(n, "rec") > 0, db: stat(n, "pd") > 0 || stat(n, "dint") > 0, front: stat(n, "sack") > 0 } as Record<Job, boolean>)[job(n)];
export const scored: Test = (n) => ["ptd", "rtd", "rectd", "dtd"].some((k) => stat(n, k) > 0);

/** The man drafted at his position: rated under everybody there, so nobody's place moves the day he arrives. */
export function seatVickery(s: CareerSave): CareerSave {
  const w = s.world as NflWorld, l = w.pro?.league, me = l ? leagueMe(l, s.player) : undefined;
  if (!l || !me || me.t < 0 || l.players.some((x) => x.id === VICKERY)) return s;
  const there = l.players.filter((x) => x.t === me.t && x.p === me.p), low = Math.min(...there.map((x) => x.ovr), me.ovr);
  const rng = rngFor(s.seed, "tape-room", VICKERY), at = rng.int(2 ** 31);
  let want = low - 1, a = buildAttrs(me.p, want, {}, at);
  while (ovrFrom(me.p, a) >= low && want > 20) a = buildAttrs(me.p, --want, {}, at);
  const worn = new Set(l.players.filter((x) => x.t === me.t).map((x) => x.j));
  let num = 1 + rng.int(98);
  while (worn.has(String(num))) num = 1 + (num % 98);
  const ovr = ovrFrom(me.p, a);
  const him: Player = { id: VICKERY, n: "Cole Vickery", p: me.p, t: me.t, j: String(num), age: 22, ht: me.ht, wt: me.wt, col: "", exp: 0, dy: w.year, dr: 3, dp: 80, h: "", e: "", ovr, pot: me.ovr + 3, dev: 1, arch: archetypeFor(me.p, a), a, st: "act" };
  const league = { ...l, players: [...l.players, him] };
  return { ...s, world: { ...w, pro: { ...w.pro!, league } } };
}

// ---------------------------------------------------------------- putting a scene together

export const seen = (id: string): Test => (n) => !!n.tale.seen[id];
export const chose = (id: string, ...p: string[]): Test => (n) => p.includes(n.tale.seen[id]?.pick ?? "");
/** That scene was the last thing, or all but. */
export const just = (id: string): Test => (n) => !!n.tale.seen[id] && n.step - n.tale.seen[id]!.at <= 1;
export const since = (id: string, k: number): Test => (n) => !!n.tale.seen[id] && n.step - n.tale.seen[id]!.at >= k;
export const firstOf = (group: string, ...l: TaleLine[]) => l.map((x) => ({ ...x, group }));
export const iff = (t: Test, l: TaleLine): TaleLine => ({ ...l, if: l.if ? all(t, l.if) : t });
export const a = (id: string, t: string, lines: TaleLine[], o: Partial<TaleChoice> = {}): TaleChoice => ({ id, t, lines, ...o });

const league: Test = (n) => W(n).stage === "pro" && !!W(n).tale?.arcade && pros(n) >= 1;
type Rest = Omit<Moment, "id" | "thread" | "stage" | "if" | "kind" | "when" | "tag"> & { if?: Test; kind?: Moment["kind"]; when?: Moment["when"] };
/** One chapter's scenes and tags. `id` is "thread.name" after "nfl."; a thread's last scene says how it ends. */
export function chapter(ch: Chapter) {
  return {
    scene: (id: string, tag: Tag, cond: Test, s: Rest): Moment => ({ kind: "talk", when: "between", ...s, id: `nfl.${id}`, thread: `nfl.${id.slice(0, id.indexOf("."))}`, stage: ["pro"], tag, if: all(league, cond, ...(s.if ? [s.if] : [])) }),
    ch: (at?: Tag["at"], o: Partial<Tag> = {}): Tag => ({ for: "chapter", chapter: ch, ...(at ? { at } : {}), ...o }),
    who: (who: string, at?: Tag["at"], o: Partial<Tag> = {}): Tag => ({ for: "person", who, chapter: ch, ...(at ? { at } : {}), ...o }),
    town: (town: NonNullable<Tag["town"]>, at?: Tag["at"], o: Partial<Tag> = {}): Tag => ({ for: "town", town, chapter: ch, ...(at ? { at } : {}), ...o }),
    then: { for: "chapter", then: true } as Tag,
  };
}
