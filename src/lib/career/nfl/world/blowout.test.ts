/** Lost by thirty or more in high school: somebody says something, and his first offer waits until that has been said. */
import { describe, expect, it } from "vitest";
import type { Fact } from "../../contract";
import { loadScenes } from "../../story";
import { checkScenes } from "../../story/check";
import { advance } from "../../story/engine";
import type { StoryNow, StorySave } from "../../story/types";
import { testPlayer } from "./testkit";
import { footballWorld as W } from "./world";

const cast = { parent: "Dad", hsCoach: "Landon Baxter", friend: "Moss", rival: "Rashad Ibarra", writer: "June Park", voice: "Bill Orr" };
const save = (seed: number, facts: (Fact & { at: number })[], seen: StorySave["story"]["seen"] = {}): StorySave => ({
  sport: "nfl", seed, facts, storyMode: "full", player: { ...testPlayer("QB", 58), origin: "bluechip" },
  story: { step: 3, cast, rel: {}, flags: {}, seen, followers: 400, log: [], queue: [] },
});
const now = (us?: number, them?: number): StoryNow => ({
  stage: "hs", when: "Week 2", season: 2026, team: { name: "Dayton Warriors", ab: "DAY", c: "#111111", c2: "#ffffff" }, people: [], ovr: 58, labels: [],
  last: us === undefined ? undefined : { won: us > them!, score: [us, them!], grade: 48, stats: {}, opp: "North Valley Pioneers" },
}) as unknown as StoryNow;
const offer = { k: "offer", v: "MD", t: "Maryland offered", at: 4 } as Fact & { at: number };
const loss = { k: "game.loss", t: "Lost", at: 4 } as Fact & { at: number };

describe("after a loss by thirty or more", () => {
  it("the coach speaks, and the letter from the first school isn't read that night", async () => {
    const all = await loadScenes("nfl", W.scenes);
    expect(checkScenes(all)).toEqual([]);
    for (let seed = 1; seed <= 40; seed++) {
      const ids = advance(all, save(seed, [offer, loss]), now(7, 54)).queue.map((q) => q.id);
      expect(ids, String(seed)).toContain("nfl.hs.blowout");
      expect(ids).not.toContain("all.hs.first-offer");
      // The week after, with no game in between, it is.
      const next = save(seed, [offer, loss], { "nfl.hs.blowout": { at: 4 } });
      next.story.step = 4;
      expect(advance(all, next, now()).queue.map((q) => q.id)).toContain("all.hs.first-offer");
    }
  });
  it("an ordinary loss or a win changes nothing, and the second time it is his father", async () => {
    const all = await loadScenes("nfl", W.scenes);
    for (let seed = 1; seed <= 40; seed++) {
      for (const [us, them] of [[14, 43], [20, 21], [31, 0]] as const) {
        const ids = advance(all, save(seed, us > them ? [offer] : [offer, loss]), now(us, them)).queue.map((q) => q.id);
        expect(ids).toContain("all.hs.first-offer");
        expect(ids.some((x) => x.startsWith("nfl.hs.blowout"))).toBe(false);
      }
      const again = advance(all, save(seed, [loss], { "nfl.hs.blowout": { at: 1 } }), now(0, 41)).queue;
      expect(again.map((q) => q.id)).toContain("nfl.hs.blowout-home");
      expect(again.map((q) => q.id)).not.toContain("nfl.hs.blowout");
    }
    const said = advance(all, save(3, [loss]), now(7, 54)).queue.find((q) => q.id === "nfl.hs.blowout")!;
    expect(said.beats.map((b) => b.t).join(" ")).toMatch(/54\D+7\b/);
  });
});
