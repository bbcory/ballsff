import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { CareerSave } from "../contract";
import { fakeCareer } from "./check";
import { answerTale, isTale, startTale, taleStep, type TaleKit, type TaleShow } from "./engine";
import { AT_ONCE, barAt, barOf, CHAPTERS, KEY, LED, seasonOf, truth, type Chapter, type Season, type Tag, type Town } from "./season";
import type { Moment, TalePack } from "./types";

/** A league with nothing in it but games: the test says what happens. */
type Fake = { stage: "pro" | "college"; season: number };
const k: TaleKit = { world: { now: (w) => ({ stage: (w as Fake).stage, season: (w as Fake).season, when: "now", team: null, todos: [] }) as never, history: (w) => [{ season: (w as Fake).season - 1, stage: "pro", team: "Harbor", ab: "HAR", gp: 70, gs: 60, stats: {}, record: "41-41", finish: "Lost in the first round", awards: [], ovr: 80 }] } };
let n9 = 0;
const scene = (tag: Tag, o: Partial<Moment> = {}): Moment => ({ id: `t.${n9++}`, thread: `th.${n9}`, kind: "talk", when: "between", stage: ["pro"], if: () => true, lines: [{ who: "narrator", t: "He looks up." }], tag, ...o }) as Moment;
const LEAGUE = ["chair", "somebody", "name", "turn", "again", "last"] as Chapter[], TOWNS = ["wall", "stand", "barber", "grounds"] as Town[], WHO = ["bell", "tay", "nickel", "dez"];
/** Enough of everything for a long career. */
const full = (): Moment[] => [
  ...LEAGUE.flatMap((chapter) => Array.from({ length: 16 }, () => scene({ for: "chapter", chapter }))),
  ...WHO.flatMap((who) => Array.from({ length: 14 }, () => scene({ for: "person", who }))),
  ...TOWNS.flatMap((town) => Array.from({ length: 20 }, () => scene({ for: "town", town, at: ["any", "summer"] }))),
];
const packOf = (moments: Moment[]): TalePack => ({ people: () => WHO.map((id) => ({ id, name: id, close: 0, respect: 0, where: "team" as const, memory: [] })), moments, quiet: [] });
const begin = (p: TalePack, sport: "nba" | "nfl" = "nba", seed = 3): CareerSave => ({ ...startTale([p], fakeCareer(seed, sport)), world: { stage: "pro", season: 2030 } as never, storyMode: "full" });
interface Seen { id: string; y: number; g: number }
/** Seasons of it, game by game. `facts`: filed in that season, after that game. */
function play(p: TalePack, s: CareerSave, years: number, o: { facts?: Record<string, string>; ahead?: number; ovr?: (y: number) => number; start?: boolean; each?: (s: CareerSave) => void } = {}) {
  const seen: Seen[] = [], rng = makeRng(7), games = s.sport === "nba" ? 82 : 17, seasons: Season[] = [];
  const step = (y: number, g: number, by: number) => {
    const won = rng.next() < 0.5;
    s = taleStep([p], k, s, { games: by, ...(by ? { last: { won, margin: won ? 5 : -5, stats: {}, started: o.start ?? true } } : {}), ovr: o.ovr?.(y) ?? 80 }).save;
    s = { ...s, story: { ...s.story, step: s.story.step + 1 } };
    for (let i = 0; s.story.queue.length && i < 20; i++) (seen.push({ id: s.story.queue[0]!.id, y, g }), (s = answerTale([p], k, s, s.story.queue[0]!.id, (s.story.queue[0] as TaleShow).choices?.[0]?.id)));
    o.each?.(s);
  };
  for (let y = 0; y < years; y++) {
    s = { ...s, world: { stage: "pro", season: 2030 + y } as never, player: { ...s.player, age: 21 + y } };
    step(y, 0, 0);
    for (let g = o.ahead ?? 1; g <= games; g += o.ahead ?? 1) {
      const f = o.facts?.[`${y}:${g}`];
      if (f) s = { ...s, facts: [...s.facts, { k: f, s: 2030 + y, at: s.story.step } as never] };
      step(y, g, o.ahead ?? 1);
      step(y, g, 0);
    }
    s = { ...s, facts: [...s.facts, { k: "season.over", s: 2030 + y, at: s.story.step } as never] };
    step(y, games, 0);
    seasons.push(seasonOf(s.tale)!);
  }
  return { s, seen, seasons };
}

describe("the season decides what is told in it", () => {
  it("with scenes to tell: at least four a season, at most ten, spread over it, and nothing twice", () => {
    for (const sport of ["nba", "nfl"] as const) {
      const p = packOf(full()), { seen } = play(p, begin(p, sport), 12), len = sport === "nba" ? 82 : 17;
      expect(new Set(seen.map((x) => x.id)).size).toBe(seen.length);
      for (let y = 0; y < 12; y++) {
        const mine = seen.filter((x) => x.y === y);
        expect(mine.length, `${sport} season ${y + 1}`).toBeGreaterThanOrEqual(4);
        expect(mine.length).toBeLessThanOrEqual(10);
        // Something in each third of it, and never two at one time.
        for (const [a, b] of [[0, 0.34], [0.34, 0.67], [0.67, 1.01]] as const) expect(mine.some((x) => x.g / len >= a && x.g / len < b), `${sport} season ${y + 1} from ${a}`).toBe(true);
        expect(Math.max(...mine.map((x) => mine.filter((z) => z.g === x.g).length))).toBeLessThanOrEqual(2);
      }
    }
  });
  it("one person's story and one of the town's in a season, and not the same ones the year after", () => {
    const p = packOf(full()), { seen, seasons } = play(p, begin(p), 8), tag = (id: string) => p.moments.find((m) => m.id === id)!.tag!;
    seasons.forEach((d, y) => {
      for (const x of seen.filter((z) => z.y === y)) {
        if (tag(x.id).for === "person") expect(tag(x.id).who).toBe(d.who);
        if (tag(x.id).for === "town") expect(tag(x.id).town).toBe(d.town);
      }
      if (y) expect([d.who, d.town]).not.toEqual([seasons[y - 1]!.who, seasons[y - 1]!.town]);
    });
    expect(new Set(seasons.map((d) => d.who)).size).toBe(WHO.length);
  });
  it("chapters open by what he did: a job, a star's year, a trade; and never go back", () => {
    const p = packOf(full()), slow = play(p, begin(p), 14, { start: false }), quick = play(p, begin(p), 14, { ovr: () => 91, facts: { "3:20": "trade" } });
    const at = (r: typeof slow, ch: Chapter) => r.seasons.findIndex((d) => d.ch === ch);
    expect([at(quick, "somebody"), at(slow, "somebody")]).toEqual([1, 1]);
    expect(at(quick, "name")).toBeLessThan(at(slow, "name"));
    expect(quick.seasons[4]!.ch).toBe("turn");
    for (const r of [slow, quick]) {
      const l = r.seasons.map((d) => LEAGUE.indexOf(d.ch));
      expect(l.every((x, i) => !i || (x >= l[i - 1]! && x <= l[i - 1]! + 1))).toBe(true);
    }
    for (const x of quick.seen) {
      const t = p.moments.find((m) => m.id === x.id)!.tag!;
      if (t.for === "chapter") expect(t.chapter).toBe(quick.seasons[x.y]!.ch);
    }
  });
  it("a scene for the bench, a losing team or a traded man comes only then", () => {
    const bench = scene({ for: "chapter", chapter: "chair", role: ["bench"] }), star = scene({ for: "chapter", chapter: "chair", role: ["star"] }), gone = scene({ for: "chapter", chapter: "chair", is: ["traded"] });
    const ids = (r: ReturnType<typeof play>) => r.seen.map((x) => x.id), p = packOf([bench, star, gone]);
    expect(ids(play(p, begin(p), 1, { start: false }))).toEqual([bench.id]);
    expect(ids(play(p, begin(p), 1, { ovr: () => 92 }))).toEqual([star.id]);
    expect(ids(play(p, begin(p), 1, { facts: { "0:10": "trade" } }))).toEqual([gone.id]);
  });
  it("what goes on with a story comes at once, the echo years later, and three stories are open at most", () => {
    const one = scene({ for: "chapter", chapter: "chair", at: "open" }, { thread: "night" }), after = scene({ for: "chapter", then: true }, { thread: "night", when: "after-game" }), echo = scene({ for: "chapter", then: true, years: 3 }, { thread: "night", end: "told" });
    const p = packOf([one, after, echo]), { seen } = play(p, begin(p), 6);
    expect(seen.map((x) => x.id)).toEqual([one.id, after.id, echo.id]);
    expect(seen[1]!.g - seen[0]!.g).toBeLessThanOrEqual(1);
    expect(seen[2]!.y - seen[0]!.y).toBe(3);
    // Stories that are going on hold up the fourth. One that only waits, for something that may never come, doesn't.
    const never = Array.from({ length: 6 }, (_, i) => [scene({ for: "person", who: WHO[i % 4]! }, { thread: `w${i}` }), scene({ for: "person", who: WHO[i % 4]!, then: true }, { thread: `w${i}`, if: () => false })]).flat(), q = packOf(never);
    const all = play(q, begin(q), 9).seen;
    expect(all.length).toBe(6);
    for (const x of all) expect(all.filter((y) => y.y === x.y && y.g >= x.g && y.g - x.g < 20).length).toBeLessThanOrEqual(AT_ONCE);
  });
  it("draft night comes before the first game, also when the calendar turns in between, and is no season of its own", () => {
    const kitchen = scene({ for: "chapter", chapter: "chair", at: "summer", is: ["rookie"] }), p = packOf([scene({ for: "town", town: "stand", at: "summer" }), kitchen, ...full()]);
    let s = begin(p);
    const step = (season: number) => ((s = { ...s, world: { stage: "pro", season } as never }), (s = taleStep([p], k, s, { ovr: 78 }).save), (s = { ...s, story: { ...s.story, step: s.story.step + 1 } }));
    step(2029);
    expect(s.story.queue[0]!.id).toBe(kitchen.id);
    const n = s.story.queue.length;
    step(2030);
    expect(seasonOf(s.tale)).toMatchObject({ y: 2030, n: 1, ch: "chair" });
    expect(s.story.queue.length).toBe(n);
  });
  it("a season he skipped is told short, once", () => {
    const p = packOf(full()), { seen } = play(p, begin(p), 3, { ahead: 41 });
    expect(seen.filter((x) => x.id.startsWith("season.")).map((x) => x.id)).toEqual(["season.2030", "season.2031"]);
    const q = packOf([]);
    expect(play(q, begin(q), 3).seen).toEqual([]);
  });
  it("says what it had no scene for", () => {
    const p = packOf([scene({ for: "town", town: "stand" })]), { seasons } = play(p, begin(p), 3, { start: false }), h = seasons[2]!.was!.holes;
    expect(h.length).toBeGreaterThanOrEqual(6);
    expect(h[0]).toMatchObject({ season: 2, role: "bench", kind: "chapter", beat: "open" });
  });
  it("a career from before it has none of this, and what it keeps stays small", () => {
    const p = packOf(full()), s = begin(p), old = { ...s, tale: { ...s.tale!, notes: Object.fromEntries(Object.entries(s.tale!.notes).filter(([x]) => x !== LED)) } };
    const was = play(p, old, 2);
    expect(was.seen).toEqual([]);
    expect(was.s.tale!.notes[KEY]).toBeUndefined();
    expect(String(play(p, s, 15).s.tale!.notes[KEY]).length).toBeLessThan(6000);
  });
});

describe("the bar", () => {
  it("adds up to a hundred and only goes up, by story and not by games", () => {
    expect(CHAPTERS.reduce((a, c) => a + c.share, 0)).toBe(100);
    expect([barAt("before", 0).pct, barAt("before", 1).pct, barAt("call", 0).pct, barAt("last", 1).pct]).toEqual([0, 10, 10, 100]);
    const p = packOf(full()), pcts: number[] = [];
    play(p, begin(p), 14, { ovr: (y) => (y < 9 ? 90 : 84), each: (s) => pcts.push(barOf(s)!.pct) });
    expect(pcts.every((x, i) => !i || x >= pcts[i - 1]!)).toBe(true);
    expect(pcts.at(-1)!).toBeGreaterThan(80);
    const none = packOf([]), still: number[] = [];
    play(none, begin(none), 1, { each: (s) => still.push(barOf(s)!.pct) });
    expect(new Set(still).size).toBe(1);
    expect(barOf({ ...begin(p), tale: undefined } as never)).toBeNull();
  });
  it("reads the truth of a season", () => {
    const p = packOf([]), { s, seasons } = play(p, begin(p), 1, { ovr: () => 92, facts: { "0:5": "injury" } });
    expect(truth(s, seasons[0]!)).toMatchObject({ role: "star", is: ["rookie", "hurt"] });
    expect(isTale(undefined)).toBe(false);
  });
});
