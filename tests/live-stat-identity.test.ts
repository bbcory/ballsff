import { expect, it } from "vitest";
import { buildStatLineIndex, playStatLine } from "../src/lib/live-stat-lines";

it("reads the exact athlete's game stats when names collide", () => {
  const index = buildStatLineIndex("nfl", [{ team: "SEA", title: "passing", columns: ["C/ATT", "YDS"], rows: [{ athleteId: "one", name: "S. Smith", values: ["9/18", "111"] }, { athleteId: "two", name: "S. Smith", values: ["2/4", "20"] }] }]);
  expect(playStatLine(index, { athleteId: "two", athleteName: "S. Smith", team: "SEA", athleteRole: "passer" })).toBe("2/4 · 20 YDS");
  expect(playStatLine(index, { athleteId: "absent", athleteName: "S. Smith", team: "SEA" })).toBe("");
});