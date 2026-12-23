import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkPost } from "../src/lib/post-agent";
import { SPOT_WEEK, SPOTS, build, onScreen } from "../src/lib/post-agent-videos/app-spotlight";
import { writeWithoutAi } from "../src/lib/post-agent-writer";
import { input } from "./post-agent-videos/fixture";

describe("app spotlight", () => {
  const recorder = readFileSync("scripts/post-render/capture.mjs", "utf8");
  it("shows every feature in a week, each one the render job can record", () => {
    expect(new Set(SPOT_WEEK.map((x) => x[0]))).toEqual(new Set(Object.keys(SPOTS)));
    for (const f of Object.keys(SPOTS)) expect(recorder, f).toMatch(new RegExp(`async ${f}\\(page`));
  });
  it("never shows a feature that isn't public yet", () => {
    expect(JSON.stringify(SPOTS)).not.toMatch(/rebuild|gameday/i);
    expect(recorder).not.toMatch(/\/rebuild/);
  });
  it("has clean words on screen and in every caption, all week", () => {
    for (let d = 0; d < 7; d++) for (let seed = 1; seed <= 20; seed++) {
      const r = build({ ...input(seed), day: `2026-12-${20 + d}` });
      if ("fail" in r) throw new Error(r.fail);
      // The hook has two lines of about 20 letters over the screen.
      expect(String(r.data["hook"]).length).toBeLessThanOrEqual(42);
      for (const caption of [String(writeWithoutAi("app-spotlight", r.facts, seed)["caption"]), ...onScreen(r.data)])
        expect(checkPost("app-spotlight", { caption }, r.facts, 3), caption).toEqual([]);
    }
  });
});
