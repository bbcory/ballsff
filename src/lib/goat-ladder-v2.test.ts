import { describe, expect, it } from "vitest";

import { goatLadder } from "./goat-ladder";
import { goatCompare, goatLadder2, goat2Tier, seasonResult } from "./goat-ladder-v2";
import type { LoreGame } from "./league-lore";

const g = (season: number, week: number, h: string, a: string, hp: number, ap: number, playoff = false, app = false): LoreGame =>
  ({ id: `${app ? "n-" : ""}${season}-${week}-${h}-${a}`, season, week, homeId: h, awayId: a, homePts: hp, awayPts: ap, playoff, box: false });

/** A 4-team season: A best, D worst; semis A-D, B-C; final A-B; consolation C-D in the final week. */
function season(y: number, opts: { consolation?: boolean; app?: boolean; finalPlayed?: boolean } = {}) {
  const app = Boolean(opts.app);
  const out: LoreGame[] = [
    g(y, 1, "A", "B", 130, 100, false, app), g(y, 1, "C", "D", 110, 90, false, app),
    g(y, 2, "A", "C", 125, 100, false, app), g(y, 2, "B", "D", 120, 95, false, app),
    g(y, 3, "A", "D", 140, 80, false, app), g(y, 3, "B", "C", 105, 100, false, app),
    g(y, 14, "A", "D", 120, 90, true, app), g(y, 14, "B", "C", 110, 100, true, app),
  ];
  if (opts.finalPlayed !== false) {
    out.push(g(y, 15, "A", "B", 125, 115, true, app));
    if (opts.consolation) out.push(g(y, 15, "C", "D", 100, 99, true, app));
  }
  return out;
}

describe("season result (winners' bracket)", () => {
  it("finds the champion even with a consolation game in the final week", () => {
    const r = seasonResult(season(2024, { consolation: true }), 2024, false);
    expect(r.champion).toBe("A");
    expect(r.runnerUp).toBe("B");
    expect(r.finished).toBe(true);
    // C and D lost their semis; the consolation game isn't a bracket win.
    expect(r.bracketWins.get("C") ?? 0).toBe(0);
  });
  it("an app season still in its semifinal week isn't finished", () => {
    const r = seasonResult(season(2026, { app: true, finalPlayed: false }), 2026, true);
    expect(r.finished).toBe(false);
    expect(r.champion).toBeNull();
  });
});

describe("new GOAT formula", () => {
  it("the season in progress gives no Sacko and no longevity", () => {
    const games = [...season(2024), ...season(2026, { app: true, finalPlayed: false })];
    const now = goatLadder2({ games, rows: [], trades: [], picks: [] });
    const d = now.find((r) => r.team === "D")!;
    expect(d.sackos).toBe(1); // 2024 only
    expect(d.finished).toBe(1);
    expect(d.seasons).toBe(2);
    // The current formula counts the unfinished season's last place too.
    const old = goatLadder(games, [], [], []).find((r) => r.team === "D")!;
    expect(old.sackos).toBe(2);
  });
  it("the title-game win isn't also a playoff win", () => {
    const a = goatLadder2({ games: season(2024), rows: [], trades: [], picks: [] }).find((r) => r.team === "A")!;
    const hw = a.categories.find((c) => c.key === "hardware")!;
    expect(hw.lines.find((l) => l.label === "Playoff wins")!.detail.startsWith("1 ×")).toBe(true);
  });
  it("missing IQ data stays empty instead of a made-up average", () => {
    const a = goatLadder2({ games: season(2024), rows: [], trades: [], picks: [] })[0]!;
    expect(a.draft).toBeNull();
    expect(a.coaching).toBeNull();
    expect(a.categories.find((c) => c.key === "iq")!.pts).toBe(0);
  });
  it("tiers follow place in the league", () => {
    expect(goat2Tier(1, 12)).toBe("Pantheon");
    expect(goat2Tier(3, 12)).toBe("Immortal");
    expect(goat2Tier(12, 12)).toBe("Cellar Dweller");
  });
  it("the comparison explains the removed Sacko", () => {
    const games = [...season(2024), ...season(2026, { app: true, finalPlayed: false })];
    const cmp = goatCompare(goatLadder(games, [], [], []), goatLadder2({ games, rows: [], trades: [], picks: [] }));
    expect(cmp.find((r) => r.team === "D")!.notes.join(" ")).toMatch(/Sacko penalty removed/);
  });
});
