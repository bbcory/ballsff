import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { CareerSave } from "../contract";
import { gathered, IN_SEASON, NO_GAMES, spread } from "./gap";
import type { TalePack } from "./types";

const packs = [{ chapter: true, moments: [{ id: "x.game", when: "after-game" }, { id: "x.talk", when: "between" }] }] as unknown as TalePack[];
type Q = { id: string; at: number };

describe.each(["nba", "nfl"])("never a pile of scenes (%s)", (sport) => {
  it("twenty careers: two between games, three where there are none, the big ones first, nothing lost but a late word about one game", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const rng = makeRng(seed * (sport === "nba" ? 7 : 13));
      let s = { story: { step: 0, queue: [] as Q[] } } as unknown as CareerSave, between = 0, cap = NO_GAMES, n = 0;
      const made = new Set<string>(), seen = new Set<string>(), tied = new Set<string>();
      for (let step = 0; step < 400; step++) {
        const inSeason = step % 100 < 70, games = inSeason && rng.next() < 0.6 ? 1 : 0, before = s;
        const all = gathered(before), come: Q[] = [];
        for (let i = step < 340 ? rng.int(5) : 0; i > 0; i--) {
          const id = `${rng.next() < 0.1 ? "nba.call.night" : "x.talk"}:${n++}`;
          come.push({ id, at: step });
          made.add(id);
        }
        const after = { ...all, story: { ...all.story, step: step + 1, queue: [...all.story.queue, ...come] } } as unknown as CareerSave;
        s = spread(packs, before, after, { games, inSeason });
        const fresh = s.story.queue.filter((q) => !before.story.queue.some((x) => x.id === q.id));
        if (games || !inSeason) (between = 0), (cap = inSeason ? IN_SEASON : NO_GAMES);
        between += fresh.length;
        expect(between).toBeLessThanOrEqual(cap);
        const big = (s.story.held ?? []).some((q) => q.id.includes("night"));
        if (big) expect(fresh.every((q) => q.id.includes("night"))).toBe(true);
        for (const q of s.story.queue) seen.add(q.id);
        // (He reads everything on offer.)
        s = { ...s, story: { ...s.story, queue: [] } };
      }
      const lost = [...made].filter((id) => !seen.has(id) && !(s.story.held ?? []).some((q) => q.id === id) && !tied.has(id));
      // (What can go: only what waited longer than it should.)
      expect(lost.filter((id) => id.includes("night"))).toEqual([]);
      expect(lost.length).toBeLessThan(made.size / 2);
    }
  });
});

describe("what has its own place in the story", () => {
  const packs = [{ chapter: true, moments: [{ id: "nba.chair.young-man", when: "between" }, { id: "nba.chair.knee", when: "between", drops: ["nba.chair.young-man"] }, { id: "nfl.call.night-none", when: "event" }, { id: "nfl.tape.cheap-tape", when: "event" }] }] as unknown as TalePack[];
  const q = (id: string, thread: string) => ({ id, at: 1, tale: { thread } });
  const save = (story: object, notes: object = {}, seen: object = {}) => ({ story: { step: 1, queue: [], ...story }, tale: { notes, seen } }) as unknown as CareerSave;
  const ids = (s: CareerSave) => [s.story.queue.map((x) => x.id), (s.story.held ?? []).map((x) => x.id)];
  const next = (before: CareerSave, come: unknown[], o: { games: number; inSeason: boolean }) => {
    const all = gathered(before);
    return spread(packs, before, { ...all, story: { ...all.story, step: all.story.step + 1, queue: [...all.story.queue, ...come] } } as unknown as CareerSave, o);
  };
  const rookie = { "base.stage": "pro", "base.games": 0 };

  it("draft night is not held back by what draft week left waiting", () => {
    const before = save({ held: [q("a", "x"), q("b", "y")], gap: 2 }, rookie);
    expect(ids(next(before, [q("nfl.call.night-none", "nfl.call")], { games: 0, inSeason: true }))[0]).toContain("nfl.call.night-none");
  });
  it("an old career past its first game does not get camp afterwards", () => {
    const before = save({ held: [q("nfl.tape.cheap-tape", "nfl.tape")] }, { "base.stage": "pro", "base.games": 3 });
    expect(ids(next(before, [], { games: 1, inSeason: true }))).toEqual([[], []]);
  });
  it("Dez is met before he is hurt, and never after", () => {
    const met = q("nba.chair.young-man", "chair"), knee = q("nba.chair.knee", "chair");
    const both = next(save({ held: [q("a", "x"), q("b", "y"), met] }, {}, { "nba.chair.knee": {} }), [knee], { games: 1, inSeason: true });
    expect(ids(both)[0]).toEqual(["nba.chair.young-man", "nba.chair.knee"]);
    const old = next(save({ held: [met] }, {}, { "nba.chair.knee": {} }), [], { games: 1, inSeason: true });
    expect(ids(old)).toEqual([[], []]);
  });
});
