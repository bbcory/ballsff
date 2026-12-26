import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDays, checkPost } from "../src/lib/post-agent";
import { spareSpot } from "../src/lib/post-agent-spare";
import { SPOT_BENCH, SPOT_ORDER, SPOTS, build, onScreen, spotFor } from "../src/lib/post-agent-videos/app-spotlight";
import { writeWithoutAi } from "../src/lib/post-agent-writer";
import { input } from "./post-agent-videos/fixture";

const days = Array.from({ length: 200 }, (_, i) => addDays("2026-12-27", i));

describe("app spotlight", () => {
  const recorder = readFileSync("scripts/post-render/capture.mjs", "utf8");
  it("has a recording for every feature, and each is either in the rotation or on the bench", () => {
    expect(new Set([...SPOT_ORDER, ...SPOT_BENCH])).toEqual(new Set(Object.keys(SPOTS)));
    for (const f of SPOT_BENCH) expect(SPOT_ORDER).not.toContain(f);
    for (const f of Object.keys(SPOTS)) expect(recorder, f).toMatch(new RegExp(`async ${f}\\(page|\\b${f}: \\(page`));
  });
  it("comes back no sooner than a week, and in another sport", () => {
    const season = days.slice(0, 35).map((d) => spotFor(d));
    season.forEach((x, i) => {
      const next = season.findIndex((y, k) => k > i && y.feature === x.feature);
      if (next < 0) return;
      expect(next - i, x.feature).toBeGreaterThanOrEqual(7);
      if (SPOTS[x.feature].sports.length > 1) expect(season[next]!.sport, x.feature).not.toBe(x.sport);
    });
    for (let i = 1; i < days.length; i++) expect(spotFor(days[i]!).feature, days[i]).not.toBe(spotFor(days[i - 1]!).feature);
  });
  it("never shows a feature that isn't public yet", () => {
    expect(JSON.stringify(SPOTS)).not.toMatch(/rebuild|gameday/i);
    expect(recorder).not.toMatch(/\/rebuild/);
  });
  it("has clean words on screen and in every caption", () => {
    for (const day of days) for (let seed = 1; seed <= 3; seed++) {
      const r = build({ ...input(seed), day });
      if ("fail" in r) throw new Error(r.fail);
      // The hook has two lines of about 20 letters over the screen.
      expect(String(r.data["hook"]).length).toBeLessThanOrEqual(42);
      const spare = spareSpot(r.data)!;
      expect(spare.data["feature"]).not.toBe(r.data["feature"]);
      expect(spareSpot(spare.data)).toBeNull();
      for (const caption of [String(writeWithoutAi("app-spotlight", r.facts, seed)["caption"]), ...onScreen(r.data)])
        expect(checkPost("app-spotlight", { caption }, r.facts, 3), caption).toEqual([]);
      for (const caption of [spare.caption, ...onScreen(spare.data)]) expect(checkPost("app-spotlight", { caption }, spare.facts, 3), caption).toEqual([]);
    }
  }, 20_000);
});
