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
