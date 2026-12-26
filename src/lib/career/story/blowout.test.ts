/** Lost badly in high school (thirty in football, twenty-five in basketball): somebody says something, and his first offer waits until that has been said. */
import { describe, expect, it } from "vitest";
import type { Fact } from "../contract";
import { loadScenes } from "./index";
import { checkScenes } from "./check";
import { advance } from "./engine";
import type { StoryNow, StorySave } from "./types";
import { testPlayer } from "../nfl/world/testkit";
import { footballWorld } from "../nfl/world/world";
import { world as hoops } from "../nba/world";

type Sport = "nfl" | "nba";
const W = { nfl: footballWorld, nba: hoops! };

const cast = { parent: "Dad", hsCoach: "Landon Baxter", friend: "Moss", rival: "Rashad Ibarra", writer: "June Park", voice: "Bill Orr" };
const save = (sport: Sport, seed: number, facts: (Fact & { at: number })[], seen: StorySave["story"]["seen"] = {}): StorySave => ({
  sport, seed, facts, storyMode: "full", player: { ...testPlayer("QB", 58), sport, pos: sport === "nba" ? "PG" : "QB", origin: "bluechip" },
  story: { step: 3, cast, rel: {}, flags: {}, seen, followers: 400, log: [], queue: [] },
});
const now = (us?: number, them?: number): StoryNow => ({
  stage: "hs", when: "Week 2", season: 2026, team: { name: "Dayton Warriors", ab: "DAY", c: "#111111", c2: "#ffffff" }, people: [], ovr: 58, labels: [],
  last: us === undefined ? undefined : { won: us > them!, score: [us, them!], grade: 48, stats: {}, opp: "North Valley Pioneers" },
}) as unknown as StoryNow;
const offer = { k: "offer", v: "MD", t: "Maryland offered", at: 4 } as Fact & { at: number };
const loss = { k: "game.loss", t: "Lost", at: 4 } as Fact & { at: number };

describe.each([["nfl", 30], ["nba", 25]] as const)("after a bad loss, %s", (sport, bad) => {
  it("the coach speaks, and the letter from the first school isn't read that night", async () => {
    const all = await loadScenes(sport, W[sport].scenes);
    expect(checkScenes(all)).toEqual([]);
    for (let seed = 1; seed <= 40; seed++) {
      const ids = advance(all, save(sport, seed, [offer, loss]), now(20, 20 + bad)).queue.map((q) => q.id);
      expect(ids, String(seed)).toContain(`${sport}.hs.blowout`);
      expect(ids).not.toContain("all.hs.first-offer");
      // The week after, with no game in between, it is.
      const next = save(sport, seed, [offer, loss], { [`${sport}.hs.blowout`]: { at: 4 } });
      next.story.step = 4;
      expect(advance(all, next, now()).queue.map((q) => q.id)).toContain("all.hs.first-offer");
    }
  });
  it("an ordinary loss or a win changes nothing, and the second time it is his father", async () => {
    const all = await loadScenes(sport, W[sport].scenes);
    for (let seed = 1; seed <= 40; seed++) {
      for (const [us, them] of [[14, 14 + bad - 1], [20, 21], [31, 0]] as const) {
        const ids = advance(all, save(sport, seed, us > them ? [offer] : [offer, loss]), now(us, them)).queue.map((q) => q.id);
        expect(ids).toContain("all.hs.first-offer");
        expect(ids.some((x) => x.startsWith(`${sport}.hs.blowout`))).toBe(false);
      }
      const again = advance(all, save(sport, seed, [loss], { [`${sport}.hs.blowout`]: { at: 1 } }), now(0, 41)).queue;
      expect(again.map((q) => q.id)).toContain(`${sport}.hs.blowout-home`);
      expect(again.map((q) => q.id)).not.toContain(`${sport}.hs.blowout`);
    }
    const said = advance(all, save(sport, 3, [loss]), now(7, 54)).queue.find((q) => q.id === `${sport}.hs.blowout`)!;
    expect(said.beats.map((b) => b.t).join(" ")).toMatch(/54\D+7\b/);
  });
});
