import { describe, expect, it } from "vitest";
import { CAREER_SPORTS } from "../contract";
import { mockWorld } from "../mock";
import { loadScenes } from "./index";
import { checkScenes } from "./check";

describe("every scene follows the guide", () => {
  for (const sport of CAREER_SPORTS)
    it(sport, async () => {
      const { world } = sport === "nfl" ? await import("../nfl/world") : await import("../nba/world");
      const scenes = await loadScenes(sport, (world ?? mockWorld(sport)).scenes);
      expect(checkScenes(scenes)).toEqual([]);
      expect(scenes.length).toBeGreaterThan(20);
    });
});
