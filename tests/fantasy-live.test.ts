import { describe, expect, it } from "vitest";
import { basePoints, boxToFantasyStats } from "../src/lib/fantasy-live.server";

const cat = (name: string, keys: string[], id: string, stats: string[]) => ({ name, keys, athletes: [{ athlete: { id }, stats }] });
const game = {
  boxscore: {
    players: [
      { team: { abbreviation: "PIT" }, statistics: [cat("fumbles", ["fumblesLost", "fumblesRecovered"], "p1", ["0", "2"]), cat("defensive", ["sacks", "defensiveTouchdowns"], "p2", ["3", "1"])] },
      { team: { abbreviation: "CIN" }, statistics: [cat("fumbles", ["fumblesLost", "fumblesRecovered"], "c1", ["1", "0"])] },
    ],
  },
  header: { competitions: [{ status: { type: { state: "in" } }, competitors: [
    { homeAway: "home", score: "27", team: { abbreviation: "PIT" } },
    { homeAway: "away", score: "20", team: { abbreviation: "CIN" } },
  ] }] },
  scoringPlays: [],
};

describe("live D/ST scoring", () => {
  it("credits only the opponent's lost fumbles, not own recoveries", () => {
    expect(boxToFantasyStats(game as never).teamDef.get("PIT")?.fum_rec).toBe(1);
  });
  it("removes the defense's own touchdown from the opponent's points allowed", () => {
    // CIN allowed 27, but 6 came from PIT's defensive TD.
    expect(boxToFantasyStats(game as never).teamDef.get("CIN")?.pts_allow).toBe(21);
  });
  it("gives D/ST a real baseline instead of zero", () => {
    // 3 sacks + 1 fum rec (2) + def TD (6) + 20 allowed (1) = 12
    expect(basePoints(boxToFantasyStats(game as never).teamDef.get("PIT")!).pts_std).toBe(12);
  });
});
