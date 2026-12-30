/** The faults a tester found in two whole football careers (Dec 28, 2026), one test each. */
import { clubFolk } from "./later";
import { describe, expect, it } from "vitest";
import type { CareerSave } from "../../contract";
import { loadScenes } from "../../story";
import type { Scene } from "../../story/types";
import { fakeCareer } from "../../tale/check";
import { startTale, taleBefore, taleStep, tell, type TaleKit } from "../../tale/engine";
import { KEY, LED } from "../../tale/season";
import { SHARED } from "../../tale/shared";
import type { Moment, TaleNow } from "../../tale/types";
import { proTodos } from "../world/pro";
import { PRO_SCENES } from "../world/scenes-pro";
import type { NflWorld } from "../world/state";
import { actOn } from "../world/world";
import { AGAIN } from "./again";
import { aside } from "./aside";
import { boothAgent } from "./call";
import { door } from "./doors";
import { PACK } from "./index";
import { LAST } from "./last";
import { bad, newMate, vickeryStarts, vickeryUp } from "./later";
import { MARKED } from "./marked";
import { YEARS } from "./years";

type Any = Record<string, unknown>;
interface O { age?: number; years?: number; facts?: [string, (string | number)?, number?][]; chart?: string[]; role?: string; week?: number; phase?: string; bye?: object; seen?: string[]; stock?: string[]; ch?: string; seed?: number; agent?: string; finish?: string[]; players?: Any[]; led?: boolean; gs?: number }
const ME = "me-t", V = "g-story-vickery";
/** A quarterback in the league, as much of him as the story reads. */
function man(o: O = {}): CareerSave {
  const base = fakeCareer(o.seed ?? 3, "nfl"), years = o.years ?? 9, season = 2040;
  const world = {
    stage: "pro", seed: o.seed ?? 3, year: season, n: 0, start: 2024, cast: [], guys: [], tale: { arcade: true, mended: true, ...(o.bye ? { bye: o.bye } : {}) }, pre: { agent: o.agent ?? "none", done: [] },
    hist: Array.from({ length: years }, (_, i) => ({ stage: "pro", season: season - years + i, ab: "AAA", gp: 17, gs: 17, stats: { pyd: 4000 }, finish: o.finish?.[i] ?? "Missed the playoffs" })),
    pro: {
      phase: o.phase ?? "season", role: { now: o.role ?? "starter" }, t: 0, decided: [], filed: [], seen: [], chose: [], lines: { [season]: { gp: 5, gs: o.gs ?? 5, stats: { pyd: 1000 } } },
      league: {
        season, week: o.week ?? 6, teams: [{ ab: "AAA", n: "Aces" }, { ab: "BBB", n: "Bears" }], depth: [{ QB: o.chart ?? [ME, V] }, { QB: [] }], box: {}, plays: {}, news: [], tx: [], career: {}, retired: [], awards: [], stats: {}, cap: 300000,
        schedule: Array.from({ length: 18 }, (_, i) => ({ id: `g${i}`, week: i + 1, h: i % 2, a: 1 - (i % 2) })),
        players: [{ id: ME, n: "Sam Carver", p: "QB", t: 0, st: "act", ovr: 84, pot: 90, age: 30, exp: 9, a: {}, k: { s: season, base: [1, 1, 1], pro: [0, 0, 0], gtd: [0, 0, 0] } }, { id: V, n: "Cole Vickery", p: "QB", t: 0, st: "act", ovr: 74, pot: 80, age: 25, exp: 3, a: {} }, { id: "guy-tull", n: "Emory Tull", p: "QB", t: 1, st: "act", ovr: 80, pot: 82, age: 30, exp: 9, a: {} }, ...(o.players ?? [])],
      },
    },
  };
  const facts = (o.facts ?? []).map(([k, v, ago]) => ({ k, ...(v === undefined ? {} : { v }), s: season, at: 100 - (ago ?? 0) }));
  let s = { ...base, facts, world: world as never, player: { ...base.player, id: "me-t".slice(3), age: o.age ?? 30, pos: "QB" } } as CareerSave;
  s = { ...s, player: { ...s.player, id: ME }, story: { ...s.story, step: 100, seen: Object.fromEntries((o.stock ?? []).map((id) => [id, { at: 50 }])) } };
  s = startTale([PACK, SHARED, { ...YEARS, chapter: true }], s);
  const d = { y: season, n: years + 1, ch: o.ch ?? "again", since: years, got: 0, slots: [], g: 5, skip: 0, won: 0.5, st: 1, best: 84, ovr: 84, th: {}, had: {} };
  return { ...s, storyMode: "full", tale: { ...s.tale!, notes: { ...(o.led === false ? {} : { [LED]: true }), [KEY]: JSON.stringify(d) }, seen: Object.fromEntries((o.seen ?? []).map((id) => [id, { at: 50 }])) } };
}
const now = (s: CareerSave, started = true): TaleNow => ({ save: s, tale: s.tale!, stage: (s.world as unknown as NflWorld).stage, step: 100, games: 100, last: { won: true, margin: 3, stats: { att: 30, snaps: 60 }, started } });
const can = (list: Moment[], id: string, s: CareerSave, started = true) => list.find((m) => m.id === id)!.if(now(s, started));
const say = (l: { t: unknown }, s: CareerSave) => (typeof l.t === "function" ? (l.t as (n: TaleNow) => string)(now(s)) : (l.t as string));
const stock = (id: string) => PRO_SCENES.find((x) => x.id === id)!;
const sits: O = { role: "backup", chart: [V, ME], gs: 0 };

describe("the faults of two whole careers", () => {
  it("1: who sits is only told so when he sits, and behind Vickery", () => {
    const backup = ["level", "opener", "scoutshirt", "whonow", "smaller", "tellme", "lastfive", "turned", "benches", "hecalls"].map((x) => `nfl.${x}.a`);
    // (The best rating on the club is no job: the chart says who starts.)
    expect(vickeryStarts(now(man()))).toBe(false);
    expect(vickeryStarts(now(man({ ...sits, chart: ["x", ME, V] })))).toBe(false);
    for (const id of backup) expect([id, can(AGAIN, id, man()), can(AGAIN, id, man(sits))]).toEqual([id, false, true]);
    // One week down the chart, for somebody's knee, is nothing yet.
    expect(can(AGAIN, "nfl.tellme.a", man({ ...sits, role: "starter" }))).toBe(false);
    const first = AGAIN.find((m) => m.id === "nfl.fivethirty.a")!;
    const said = (s: CareerSave) => first.lines.filter((l) => l.group && (!l.if || l.if(now(s)))).map((l) => say(l, s))[0];
    expect([said(man()), said(man(sits))]).toEqual([expect.stringContaining("still after it"), expect.stringContaining("I've got it")]);
    const yes = AGAIN.find((m) => m.id === "nfl.twoboxes.a")!.choices!.filter((c) => !c.if || c.if(now(man()))).map((c) => c.id);
    expect(yes).toEqual(["notyet", "june"]);
  });
  it("1: the kid by the fence takes the job only of a man who has lost it, and never next to Vickery", () => {
    const kid = (o: O) => { const s = man({ ...o, seen: ["all.kid.two-stalls-down"] }); return can(SHARED.moments, "all.kid.end-strangers", { ...s, tale: { ...s.tale!, marks: { "kid.nodded": { at: 1 } } } }, false); };
    const away = { players: [] as Any[] };
    expect(kid({ ...away })).toBe(false);
    expect(kid({ ...away, ...sits })).toBe(false);
    const s = man({ ...sits, seen: ["all.kid.two-stalls-down"] }), w = structuredClone(s.world) as unknown as NflWorld;
    w.pro!.league.players.find((x) => x.id === V)!.t = 1;
    const gone = { ...s, world: w as never, tale: { ...s.tale!, marks: { "kid.nodded": { at: 1 } } } };
    expect(can(SHARED.moments, "all.kid.end-strangers", gone, false)).toBe(true);
    // A career from before the league story: as it always was.
    expect(can(SHARED.moments, "all.kid.end-strangers", { ...gone, world: { ...(man().world as object), tale: { arcade: true } } as never }, false)).toBe(true);
  });
  it("2: he says it is his last season and it is: once \"One more year?\", and then it is over", () => {
    const s = man({ phase: "decide", age: 33 }), w = s.world as unknown as NflWorld;
    const ids = (x: NflWorld) => proTodos(x, s.player).flatMap((t) => (t.id === "p:retire" ? [t.title, ...t.options!.map((o) => o.id)] : []));
    expect(ids(w)).toEqual(["Keep playing?", "play", "retire"]);
    const said = door(man({ age: 29 }), "last").world as unknown as NflWorld;
    expect(said.tale!.bye).toEqual({ y: 2040 });
    const end = structuredClone(said);
    end.pro!.phase = "decide";
    // (Also at an age nobody would ask him.)
    expect(ids(end)).toEqual(["One more year?", "retire", "play"]);
    const more = actOn(end, s.player, "p:retire", { option: "play" }).world;
    expect(more.tale!.bye).toEqual({ y: 2041, more: true });
    more.pro!.league.season = 2041;
    more.pro!.decided = [];
    expect(ids(more)).toEqual(["Time to retire", "retire"]);
    // Every answer that says so opens the door, and "one more, then we'll see" doesn't.
    const doors = LAST.flatMap((m) => (m.choices ?? []).filter((c) => c.do?.some((e) => "world" in e && e.world === "last")).map((c) => `${m.id}:${c.id}`));
    expect(doors).toEqual(["nfl.knowing.a:last", "nfl.stillknowing.a:last", "nfl.thirdsummer.a:last", "nfl.cake.a:retire", "nfl.nobody.a:done", "nfl.hinge.a:done"]);
  });
  it("2: nobody says goodbye to a man who hasn't said it, and who stops without a word gets his own", () => {
    for (const id of ["alreadyknew", "lastcoffee", "nightbefore", "sign", "tape", "youorme", "nothim", "yourbags", "emorysum"]) for (const week of [3, 12, 17, 18]) for (const phase of ["season", "decide"]) expect(can(LAST, `nfl.${id}.a`, man({ week, phase, age: 34 }))).toBe(false);
    expect(can(LAST, "nfl.cake.a", man({ bye: { y: 2040 }, age: 34 }))).toBe(false);
    const over = (o: O) => { const s = man(o); return { ...s, world: { ...(s.world as object), stage: "retired" } as never }; };
    expect([can(LAST, "nfl.untold.a", over({})), can(LAST, "nfl.lastpanel.a", over({}))]).toEqual([true, false]);
    expect([can(LAST, "nfl.untold.a", over({ bye: { y: 2040 } })), can(LAST, "nfl.lastpanel.a", over({ bye: { y: 2040 } }))]).toEqual([false, true]);
  });
  it("2: the painter's wall closes any career that stood at it, said or not, and the day still holds three", () => {
    for (const seed of [2, 3]) {
      const s = man({ seed }), seen = { "nfl.painted.year": { at: 1 } };
      const over = { ...s, tale: { ...s.tale!, seen: { ...s.tale!.seen, ...seen } }, world: { ...(s.world as object), stage: "retired" } as never };
      expect([can(LAST, "nfl.untold.a", over), can(LAST, "nfl.lastpanel.a", over), can(LAST, "nfl.later.a", over)]).toEqual([true, true, false]);
    }
  });
  it("2: the last day holds three things at most, and ends on the phone", () => {
    for (const seed of [2, 3]) {
      const s = man({ seed }), k: TaleKit = { world: { now: () => ({ stage: "retired", season: 2040, when: "Offseason", team: null, todos: [] }) as never } };
      const q = taleStep([PACK, SHARED, { ...YEARS, chapter: true }], k, { ...s, world: { ...(s.world as object), stage: "retired" } as never }).save.story.queue.map((x) => x.id);
      expect(q.length).toBeLessThanOrEqual(3);
      expect([q[0], q.at(-1)]).toEqual(["nfl.untold.a", "nfl.didyoueat.a"]);
    }
  });
  it("3: one agent: the one he signed with, under that name, and nobody else's sayings", () => {
    const booth = man({ agent: boothAgent(3) }), other = man({ agent: ["deal", "brand", "steady"].find((x) => x !== boothAgent(3))! });
    expect(say(bad("It's a tryout."), booth)).toBe("Okay, bad news first. It's a tryout.");
    expect(say(bad("It's a tryout."), other)).toBe("It's a tryout.");
    const all = YEARS.moments.flatMap((m) => [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])]);
    expect(all.filter((l) => /^your agent$/i.test(l.who))).toEqual([]);
    for (const l of all.filter((x) => x.who === "agent" || /napkin/i.test(typeof x.t === "string" ? x.t : ""))) if (!l.if || l.if(now(other))) expect(say(l, other)).not.toMatch(/bad one now|first day, gone soft/);
    const cup = LAST.find((m) => m.id === "nfl.lastcoffee.a")!.lines.filter((l) => l.group && (!l.if || l.if(now(other)))).map((l) => say(l, other))[0];
    expect(cup).toBe("Your first contract, gone soft at the folds.");
  });
  it("4: a veteran who has said goodbye doesn't come back, and nobody plays for twenty years", async () => {
    const all: Scene[] = await loadScenes("nfl", PRO_SCENES), his = all.filter((x) => x.stage.includes("pro") && x.from === "mentor");
    expect(his.length).toBeGreaterThan(8);
    const gone = man({ years: 6, stock: ["nfl.pro.mentor-retires"] });
    expect(his.filter((x) => !aside(x, gone)).map((x) => x.id)).toEqual([]);
    expect(his.filter((x) => !aside(x, man({ years: 14 }))).map((x) => x.id).filter((id) => !/mentor-(retires|leaves)/.test(id))).toEqual([]);
    expect(aside(stock("nfl.pro.benched"), man({ years: 4 }))).toBe(false);
  });
  it("5: a rookie's scenes are for his first year", () => {
    for (const id of ["nfl.pro.made-roster", "nfl.pro.rookie-room", "nfl.pro.rookie-deal", "nfl.pro.first-game"]) expect([aside(stock(id), man({ years: 0 })), aside(stock(id), man({ years: 1 })), aside(stock(id), man({ years: 10 }))]).toEqual([false, true, true]);
  });
  it("6: every title, lost final and MVP is told: a scene the first time, a line after that", () => {
    const told = (s: CareerSave) => MARKED.filter((m) => m.if(now(s)));
    const title = (o: O, before = 0) => { const s = man({ years: 12, seed: 2, ...o, facts: [["title", "pro"], ["title", "pro"]] }); return { ...s, facts: [...Array.from({ length: before }, (_, i) => ({ k: "title", v: "pro", s: 2030 + i, at: i })), ...s.facts] } as CareerSave; };
    const first = told(title({}));
    expect(first.map((m) => m.id)).toEqual(["nfl.ringfirst.a"]);
    const night = (o: O) => first[0]!.lines.filter((l) => l.group === "night" && (!l.if || l.if(now(title(o))))).map((l) => l.t)[0];
    expect(new Set([night({ age: 35 }), night({ age: 23, years: 2 }), night({ age: 28 })]).size).toBe(3);
    for (let n = 1; n < 8; n++) { const l = told(title({}, n)); expect(l.map((m) => m.lines.length)).toEqual([1]); }
    const lost = (n: number) => told(man({ phase: "decide", finish: Array.from({ length: 9 }, (_, i) => (i >= 9 - n ? "Lost the championship game" : "")) }));
    expect([lost(1)[0]!.lines.length, lost(2)[0]!.lines.length, lost(3).length]).toEqual([3, 1, 1]);
    const mvp = (n: number) => { const s = man({ seed: 1, facts: [["mvp", 2040]] }); return told({ ...s, facts: [...Array.from({ length: n }, (_, i) => ({ k: "mvp", s: 2030 + i, at: i })), ...s.facts] } as CareerSave); };
    expect([mvp(0)[0]!.lines.length, mvp(1).map((m) => m.lines.length), mvp(8).length]).toEqual([4, [1], 1]);
    // One of today's scenes tells the first one in other careers: exactly one, or ours if it hasn't come.
    const all = ["all.pro.title", "nfl.pro.title"].map((id) => ({ ...stock("nfl.pro.title"), id, from: "mentor" as const }));
    for (const seed of [0, 1, 2, 3, 4, 5]) for (const years of [2, 5, 12]) {
      const s = man({ seed, years, facts: [["title", "pro"]] });
      expect([seed, years, all.filter((x) => !aside(x, s)).length + told(s).length]).toEqual([seed, years, 1]);
    }
    expect(told(man({ seed: 0, years: 5, facts: [["title", "pro", 4]] })).map((m) => m.id)).toEqual(["nfl.ringfirst.a"]);
  });
  it("6: a season with nothing else in it has its small things, about three, and only true ones", () => {
    const small = YEARS.moments.filter((m) => m.id.endsWith(".small"));
    expect(small.length).toBeGreaterThan(24);
    const s = man({ week: 7 });
    expect(small.filter((m) => m.if(now(s))).length).toBeGreaterThan(8);
    const full = { ...s, tale: { ...s.tale!, notes: { ...s.tale!.notes, [KEY]: JSON.stringify({ ...JSON.parse(String(s.tale!.notes[KEY])), slots: [1, 2, 3, 4].map((i) => ({ at: i / 10, beat: "turn", kind: "chapter", by: "x" })) }) } } };
    expect(small.filter((m) => m.if(now(full)))).toEqual([]);
    expect(say(small.find((m) => m.id === "nfl.calendar.small")!.lines[0]!, s)).toContain(`${9 * 17 + 5} games`);
    expect(say({ t: small.find((m) => m.id === "nfl.sutcount.small")!.lines[0]!.t }, s)).toContain("37,000 passing yards");
  });
  it("7: \"They want a one-year\" is said of a one-year deal", () => {
    const x = stock("nfl.pro.last-contract");
    expect([aside(x, man({ age: 34, facts: [["contract", 2]] })), aside(x, man({ age: 32, facts: [["contract", 1]] })), aside(x, man({ age: 34, facts: [["contract", 1]] }))]).toEqual([true, true, false]);
    // And who has said it is his last year signs for one.
    const s = man({ phase: "decide", bye: { y: 2041 }, age: 31 }), w = structuredClone(s.world) as unknown as NflWorld, me = w.pro!.league.players[0]!;
    me.k = { s: 2038, base: [1], pro: [0], gtd: [0] } as never;
    w.pro!.decided = ["retire"];
    expect(proTodos(w, s.player)[0]!.options!.find((o) => o.id === "resign")?.note).toMatch(/^1 year,/);
    delete w.tale!.bye;
    expect(proTodos(w, s.player)[0]!.options!.find((o) => o.id === "resign")?.note).toMatch(/^3 years,/);
  });
  it("8: the teammate in the league is nobody he was at college with", () => {
    const s = man({ years: 0 }), was = s.story.cast.teammate, is = newMate(s).story.cast.teammate!;
    expect(is).not.toBe(was);
    for (const n of [...Object.values(s.story.cast), ...Object.values(s.tale!.people).map((p) => p.name)]) expect(is.split(" ").some((x) => n!.split(" ").includes(x))).toBe(false);
    expect([can(YEARS.moments, "nfl.newmate.day", s), can(YEARS.moments, "nfl.newmate.day", man({ years: 1 }))]).toEqual([true, false]);
  });
  it("9: nobody is drafted before his third year of college: the two the short school leaves out go by, and he is that much older", () => {
    const s = man(), college = (o: object) => ({ ...(s.world as object), stage: "college", start: 2023, year: 2024, mocks: [], short: true, col: { ab: "GASO", played: 1, years: 0, phase: "offseason", roster: [], depth: [], run: { year: 2024, games: [], mates: {}, stats: {} }, coach: {}, pos: {}, awards: [] }, pro: undefined, ...o }) as unknown as NflWorld;
    const go = (o: object) => actOn(college(o), { ...s.player, age: 18 }, "c:next", { option: "declare" });
    const out = go({});
    expect([out.player?.age, out.world.year]).toEqual([20, 2027]);
    expect([out.facts.find((f) => f.k === "declare")?.t, out.notes?.[0]]).toEqual(["Declared for the draft after his third year of college", expect.stringMatching(/^Two more seasons at .+ went by\. You're 20\.$/)]);
    // A career that was already under way: as it was.
    const old = go({ tale: { arcade: true } });
    expect([old.player?.age, old.facts.find((f) => f.k === "declare")?.t]).toEqual([undefined, "Declared for the draft"]);
  });
  it("10: the last home game is told before the last home game, on the day", () => {
    expect(aside(stock("nfl.pro.last-home-game"), man({ age: 35 }))).toBe(true);
    // (At home in the odd weeks: the last of them is the seventeenth.)
    const sign = (o: O) => can(LAST, "nfl.sign.a", man({ bye: { y: 2040 }, age: 34, ...o }));
    expect([sign({ week: 15 }), sign({ week: 16 }), sign({ week: 17 }), sign({ week: 18 }), sign({ week: 23, phase: "decide" })]).toEqual([false, false, true, false, false]);
    expect(LAST.find((m) => m.id === "nfl.sign.a")!.when).toBe("before-game");
    // (Vickery's question is for the very last game, and what comes of it for after that one.)
    const ask = (week: number) => can(LAST, "nfl.youorme.a", man({ bye: { y: 2040 }, week })), then = (week: number) => can(LAST, "nfl.secondthing.a", man({ bye: { y: 2040 }, week, seen: ["nfl.youorme.a"] }));
    expect([ask(16), ask(17), ask(18), then(18), then(19)]).toEqual([false, false, true, false, true]);
    const s = man({ bye: { y: 2040 }, week: 17, age: 34 }), k: TaleKit = { world: { now: () => ({ stage: "pro", season: 2040, when: "Week 17", team: null, todos: [] }) as never } };
    expect(taleBefore([PACK, SHARED, { ...YEARS, chapter: true }], k, s, "p:17").story.queue[0]?.id).toBe("nfl.sign.a");
  });
  it("the microphone comes out after the last home game, and only when the sign was held up", () => {
    const said = (week: number, seen: string[]) => can(LAST, "nfl.speech.a", man({ bye: { y: 2040 }, week, age: 34, seen }));
    expect([said(18, ["nfl.sign.a"]), said(18, []), said(16, ["nfl.sign.a"])]).toEqual([true, false, false]);
    const speech = LAST.find((m) => m.id === "nfl.speech.a")!;
    expect(speech.when).toBe("after-game");
    // (It names nobody who stayed behind at an old club, so a man who moved still gets it.)
    expect(clubFolk([speech])[0]).toBe(speech);
  });
  it("Vickery only ever gets the job of somebody the player sits behind anyway, and the player's place stays", () => {
    const ahead = { id: "x", n: "Al Stone", p: "QB", t: 0, st: "act", ovr: 87, pot: 87, age: 33, exp: 10, a: {} };
    const s = man({ chart: ["x", ME, V], role: "backup", week: 1, players: [ahead] }), up = vickeryUp(s), l = (up.world as unknown as NflWorld).pro!.league;
    expect(l.players.find((x) => x.id === V)!.ovr).toBeGreaterThan(84);
    expect([l.players.find((x) => x.id === "x")!.t, l.depth[0]!.QB!.indexOf(ME)]).toEqual([1, 1]);
    // Untouched: the save it came from, and one in which he starts.
    expect((s.world as unknown as NflWorld).pro!.league.players.find((x) => x.id === V)!.ovr).toBe(74);
    const mine = man({ week: 1 });
    expect(vickeryUp(mine)).toBe(mine);
  });
  it("careers without the league story hear today's scenes as before", () => {
    const s = man({ years: 10, facts: [["roster.made"]], led: false }), scene: Scene = { ...stock("nfl.pro.made-roster") };
    const k = { world: { now: () => ({ stage: "pro", season: 2040, when: "Week 1", team: null, todos: [] }) as never }, scenes: [scene] };
    const at = { stage: "pro" as const, when: "Week 1", season: 2040, team: null, people: [], ovr: 80, labels: [] };
    const ids = (x: CareerSave) => tell([{ ...YEARS, chapter: true }], k, x, at, true, {}).story.queue.map((q) => q.id);
    expect(ids(s)).toEqual(["nfl.pro.made-roster"]);
    expect(ids(man({ years: 10, facts: [["roster.made"]], week: 1 }))).not.toContain("nfl.pro.made-roster");
  });
});
