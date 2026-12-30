/**
 * Career · Football, the league years: what chapters 3 to 5 (somebody.ts, name.ts, turn.ts) share: what the league itself knows, the man drafted at his position, and how a
 * scene is put together. Everything is read off the real roster and the story's facts; what the game doesn't have keeps its scene waiting, it is never made up. Pure.
 */
import { autoDepth } from "@/lib/rebuild/depth";
import { archetypeFor, ovrFrom, STARTERS } from "@/lib/rebuild/positions";
import { buildAttrs } from "@/lib/rebuild/ratings";
import { rosterOf } from "@/lib/rebuild/season";
import { needAt } from "@/lib/rebuild/trade";
import type { Player } from "@/lib/rebuild/types";
import type { CareerSave } from "../../contract";
import type { Chapter, Tag } from "../../tale/season";
import type { Moment, TaleChoice, TaleLine, TaleNow, Test } from "../../tale/types";
import { leagueMe, signMe } from "../world/pro";
import type { NflWorld } from "../world/state";
import { castName } from "../world/run";
import { joinsAs } from "../world/nums";
import { rngFor } from "../world/util";
import { boothAgent } from "./call";
import { friendIn } from "./friend";
import { all, pros, says, W } from "./read";

export const crandall = says("crandall"), sut = says("sut"), tull = says("tull"), friend = says("friend"), parent = says("parent"), mari = says("mari"), harold = says("harold");
export const mulgrew = says("mulgrew"), hollings = says("hollings"), lou = says("lou"), barber = says("barber"), two = says("chair"), you = says("you"), see = says("narrator");
/** One agent all career: the one he signed with (the person goes by that name from the day he signs, call.ts). */
export const agent = says("agent"), agentName = (n: TaleNow) => n.tale.people["agent"]?.name ?? "Your agent";
/** He signed with the one from the booth. Only that one has the napkin, and says the bad news first. */
export const boothOne: Test = (n) => { const id = W(n).pre?.agent; return !id || id === boothAgent(W(n).seed); };
export const bad = (t: string): TaleLine => agent((n) => (boothOne(n) ? `Okay, bad news first. ${t}` : t));
export const gm = says("The GM"), painter = says("The painter"), junie = says("Junie"), dooley = says("Dooley"), vickery = says("Vickery");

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
export const iStart: Test = (n) => { const at = spot(n); return !cut(n) && (at ? at.me >= 0 && at.me < at.start : first(n, mine(n))); };
export const tullStarts: Test = (n) => first(n, tu(n));
export const playsTull: Test = (n) => {
  const l = lg(n), me = mine(n), him = tu(n);
  if (!l?.schedule || !me || me.t < 0 || !him || him.t < 0 || him.t === me.t) return false;
  return l.schedule.some((g) => g.week === l.week && ((g.h === me.t && g.a === him.t) || (g.a === me.t && g.h === him.t)));
};
export const vickeryHere: Test = (n) => onTeam(n, vi(n));
/** He really sits: down on the chart, told so for two weeks running, and not only for an injury somewhere. */
export const sits: Test = (n) => {
  const at = spot(n);
  return !!at && W(n).pro?.role?.now === "backup" && (at.me < 0 || at.me >= at.start);
};
/** Where he and Vickery stand on the club's own chart, from 0; -1 = not on it. */
const spot = (n: TaleNow) => {
  const l = lg(n), me = mine(n), list = me && me.t >= 0 ? l?.depth?.[me.t]?.[me.p] : undefined;
  return me && list ? { me: list.indexOf(me.id), him: list.indexOf(VICKERY), start: STARTERS[me.p] ?? 1 } : undefined;
};
/** Vickery has the job, and he sits behind him. */
export const vickeryStarts: Test = (n) => {
  const at = spot(n);
  return sits(n) && onTeam(n, vi(n)) && at!.him >= 0 && at!.him < at!.start;
};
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
  const num = joinsAs(VICKERY, me.p, "pro", worn, s.seed);
  const ovr = ovrFrom(me.p, a);
  const him: Player = { id: VICKERY, n: "Cole Vickery", p: me.p, t: me.t, j: num, age: 22, ht: me.ht, wt: me.wt, col: "", exp: 0, dy: w.year, dr: 3, dp: 80, h: "", e: "", ovr, pot: me.ovr + 3, dev: 1, arch: archetypeFor(me.p, a), a, st: "act" };
  const league = { ...l, players: [...l.players, him] };
  return { ...s, world: { ...w, pro: { ...w.pro!, league } } };
}

/** One man too many is ahead of him as a season begins, about as good as he is, and Vickery is right behind: the place where Vickery can be the one who has the job. */
const between = (l: NonNullable<ReturnType<typeof lg>>, me: Player | undefined) => {
  const list = me && me.t >= 0 ? (l.depth?.[me.t]?.[me.p] ?? []) : [], start = me ? (STARTERS[me.p] ?? 1) : 1;
  if (!me || list.indexOf(me.id) !== start) return undefined;
  const ahead = l.players.find((x) => x.id === list[start - 1]), him = l.players.find((x) => x.id === VICKERY);
  return ahead && him && ahead.id !== VICKERY && him.t === me.t && him.st === "act" && !him.inj && ahead.ovr - me.ovr <= 6 ? { ahead, him } : undefined;
};
export const vickeryCould: Test = (n) => !!lg(n) && week(n) <= 1 && !!between(lg(n)!, mine(n));
/**
 * He sits anyway: then it is Vickery he sits behind. Vickery comes back from the summer that good, and the man who had the job goes where he is needed most. The
 * player's own place on the chart stays what it was.
 */
export function vickeryUp(s: CareerSave): CareerSave {
  const w0 = s.world as NflWorld;
  if (!w0.pro?.league) return s;
  const w = { ...w0, pro: { ...w0.pro, league: { ...w0.pro.league, players: w0.pro.league.players.map((x) => ({ ...x })), depth: [...w0.pro.league.depth] } } };
  const l = w.pro.league, me = leagueMe(l, s.player), b = between(l, me);
  if (!b || !me) return s;
  const from = me.t, want = Math.min(97, Math.max(me.ovr + 1, Math.min(b.ahead.ovr, me.ovr + 2)));
  let a = buildAttrs(me.p, want, {}, rngFor(s.seed, "vickery-up").int(2 ** 31));
  for (let i = want; ovrFrom(me.p, a) <= me.ovr && i < 99; ) a = buildAttrs(me.p, ++i, {}, rngFor(s.seed, "vickery-up").int(2 ** 31));
  b.him.a = a;
  b.him.ovr = ovrFrom(me.p, a);
  b.him.pot = Math.max(b.him.pot, b.him.ovr);
  if (b.him.ovr <= me.ovr) return s;
  const to = l.teams.map((_, t) => t).filter((t) => t !== from).sort((x, y) => needAt(l, y, me.p) - needAt(l, x, me.p) || x - y)[0];
  if (to === undefined) return s;
  b.ahead.t = to;
  for (const t of [from, to]) l.depth[t] = autoDepth(rosterOf(l, t));
  return { ...s, world: w };
}
/** Let go since, and nobody has the job but the player: the man drafted at his position is brought back in the summer, a step behind him, as he was. */
export const vickeryGone: Test = (n) => !cut(n) && week(n) <= 1 && !!vi(n) && !vickeryHere(n) && vi(n)!.ovr < mine(n)!.ovr;
export function vickeryBack(s: CareerSave): CareerSave {
  const w = s.world as NflWorld, l = w.pro?.league, me = l ? leagueMe(l, s.player) : undefined, him = l?.players.find((x) => x.id === VICKERY);
  if (!l || !me || me.t < 0 || !him || him.t === me.t || him.ovr >= me.ovr) return s;
  const from = him.t, league = { ...l, depth: [...l.depth], players: l.players.map((x) => (x.id === VICKERY ? { ...x } : x)) };
  signMe(league, league.players.find((x) => x.id === VICKERY)!, me.t, 2, 1200);
  if (from >= 0) league.depth[from] = autoDepth(rosterOf(league, from));
  return { ...s, world: { ...w, pro: { ...w.pro!, league } } };
}
/** At a new club nobody from college is waiting: the man the story calls his teammate is somebody else from here on. */
export function newMate(s: CareerSave): CareerSave {
  const last = (x: string) => x.slice(x.lastIndexOf(" ") + 1), all = [...Object.values(s.story.cast), ...Object.values(s.tale?.people ?? {}).map((p) => p.name), s.player.last].filter((x): x is string => !!x);
  const taken = new Set(all.flatMap((x) => [x.split(" ")[0]!, last(x)]));
  const name = Array.from({ length: 40 }, (_, i) => castName(s.seed, "teammate", `pro:${i}`)).find((x) => !taken.has(x.split(" ")[0]!) && !taken.has(last(x)));
  return name ? { ...s, story: { ...s.story, cast: { ...s.story.cast, teammate: name } } } : s;
}

// ---------------------------------------------------------------- the last season

/** He has said it: this season is his last. (The world holds him to it: TaleWorld.bye.) */
export const told: Test = (n) => !!W(n).tale?.bye;
/** The one year more. */
export const oneMore: Test = (n) => !!W(n).tale?.bye?.more;
/** The season is played, and in the books. */
export const over: Test = (n) => W(n).pro?.phase === "decide";
const nextGame = (n: TaleNow) => { const l = lg(n), me = mine(n); return l && me && me.t >= 0 && !over(n) ? l.schedule?.find((g) => g.week === l.week && (g.h === me.t || g.a === me.t)) : undefined; };
/** The next game (or that week's) is the last one of the season at home. (Before the playoffs: nobody knows of those yet.) */
export const lastHome = (n: TaleNow, inWeek?: number): boolean => {
  const me = mine(n), g = inWeek === undefined ? nextGame(n) : lg(n)?.schedule.find((x) => x.week === inWeek && !!me && (x.h === me.t || x.a === me.t));
  return !!g && !g.po && g.h === me!.t && !lg(n)!.schedule.some((x) => !x.po && x.week > g.week && x.h === me!.t);
};
/** The club he was with last season, too: whoever works there knows him. */
export const sameClub: Test = (n) => { const h = W(n).hist.filter((x) => x.stage === "pro").at(-1), t = mine(n)?.t ?? -1; return !!h && t >= 0 && lg(n)?.teams?.[t]?.ab === h.ab; };
/** Who speaks in a scene, or is seen in it, of these. */
const with_ = (m: Moment, ids: readonly string[], names: RegExp) => [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])].some((l) => ids.includes(l.who) || (l.who === "narrator" && typeof l.t === "string" && names.test(l.t)));
/** Is he where he was when the first of these scenes came: that season's club? (Not met yet: then he meets them here. Let go: by that club.) */
const where = (met: readonly string[]): Test => (n) => {
  const first = Math.min(...met.map((id) => n.tale.seen[id]?.at ?? Infinity)), own = W(n).hist.filter((x) => x.stage === "pro");
  const club = Number.isFinite(first) ? own.slice(Math.max(0, own.length - n.save.facts.filter((f) => f.k === "season.over" && f.at > first).length)).find((x) => x.ab !== "FA")?.ab : undefined;
  if (!club) return true;
  const teams = lg(n)?.teams ?? [], t = mine(n)?.t ?? -1;
  if (t >= 0) return teams[t]?.ab === club;
  const by = n.save.facts.filter((f) => f.k === "cut" && f.t).at(-1)?.t, name = teams.find((x) => x.ab === club)?.n;
  return !by || !name || by.endsWith(` ${name}`);
};
/**
 * Coaches and the man who does the helmets work for a club: when he goes to another one, they stay. So does his lineman, except away from the job (a call, home, the Lot).
 * `all`: every scene there is, for the day each of them was met.
 */
export function clubFolk(list: Moment[], all_: readonly Moment[] = list): Moment[] {
  const [staff, line] = [["mulgrew", "hollings", "harold"], ["Dooley", "dooley"]], [STAFF, LINE] = [/\b(Mulgrew|Hollings|Harold)\b/, /\bDooley\b/];
  const [theirs, his] = [where(all_.filter((m) => with_(m, staff, STAFF)).map((m) => m.id)), where(all_.filter((m) => with_(m, line, LINE)).map((m) => m.id))];
  return list.map((m) => {
    const at = [...(with_(m, staff, STAFF) ? [theirs] : []), ...(with_(m, line, LINE) && m.place !== "home" && m.kind !== "phone" ? [his] : [])];
    return at.length ? { ...m, if: all(m.if, ...at) } : m;
  });
}
export const onRoster = (n: TaleNow, id: string) => onTeam(n, man(id)(n));
/** So many seasons have ended since that scene. */
export const summers = (id: string, k: number): Test => (n) => { const x = n.tale.seen[id]; return !!x && n.save.facts.filter((f) => f.k === "season.over" && f.at > x.at).length >= k; };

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
