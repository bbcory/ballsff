import { describe, expect, it } from "vitest";
import { draftReplacementIndex, rankDraftPool } from "../src/lib/draft-ranking";
import { DEFAULT_SETTINGS, isSuperflexSlots, normalizeSettings, settingsToRow } from "../src/lib/league-settings";
import { dynastyAgeMultiplier } from "../src/lib/dynasty-rank";
import { sanitizeSettings } from "../src/lib/engine.server";

describe("draft format and league settings", () => {
  it("keeps dynasty format and rookie/taxi/pick settings through creation sanitization", () => {
    const input = { ...DEFAULT_SETTINGS, format: "dynasty" as const,
      dynasty: { ...DEFAULT_SETTINGS.dynasty, rookieRounds: 5, taxiSize: 6, pickYears: 4 } };
    const saved = normalizeSettings(settingsToRow(sanitizeSettings(input)));
    expect(saved.format).toBe("dynasty");
    expect(saved.dynasty.rookieRounds).toBe(5);
    expect(saved.dynasty.taxiSize).toBe(6);
    expect(saved.dynasty.pickYears).toBe(4);
  });
  it("keeps TE premium and feed source without changing WR/RB scoring", () => {
    const safe = sanitizeSettings({ ...DEFAULT_SETTINGS, projectionSource: "feed",
      scoring: { ...DEFAULT_SETTINGS.scoring, rec_te_bonus: 0.25, rec: 1 } });
    expect(safe.projectionSource).toBe("feed");
    expect(safe.scoring.rec_te_bonus).toBe(0.25);
    expect(safe.scoring.rec).toBe(1);
  });
});

describe("current draft board", () => {
  const players = [
    { id: "preseason", position: "WR", rank: 1 },
    { id: "breakout", position: "WR", rank: 300 },
    { id: "young", position: "WR", rank: 0 },
  ];
  const ros = new Map([["preseason", 50], ["breakout", 180], ["young", 90]]);
  it("moves current producers ahead of preseason rank, including previously unranked players", () => {
    expect(rankDraftPool(players, ros, {}, DEFAULT_SETTINGS).map((p) => p.id)).toEqual(["breakout", "young", "preseason"]);
  });
  it("dynasty uses long-term standing instead of the redraft order", () => {
    const order = new Map([["young", 1], ["breakout", 2], ["preseason", 3]]);
    expect(rankDraftPool(players, ros, {}, DEFAULT_SETTINGS, order)[0]?.id).toBe("young");
  });
  it("ranks full pool before filtering taken players and limiting", () => {
    const board = rankDraftPool(players, ros, {}, DEFAULT_SETTINGS);
    expect(board.filter((p) => p.id !== "breakout").slice(0, 1)).toEqual([{ id: "young", position: "WR", rank: 2 }]);
  });
  it("replacement reflects 10 teams with two WR starters and a third of flex", () => {
    expect(draftReplacementIndex(DEFAULT_SETTINGS, "WR")).toBe(23);
  });
  it("superflex increases QB demand instead of using the single-QB baseline", () => {
    // 10 teams × (1 QB + 0.9 of the superflex spot) = 19 QBs started → replacement is the 19th (index 18)
    expect(draftReplacementIndex({ ...DEFAULT_SETTINGS, slots: [...DEFAULT_SETTINGS.slots, { slot: "SUPERFLEX", count: 1 }] }, "QB")).toBe(18);
  });
  it("a superflex spot isn't also counted as a full flex spot", () => {
    const sf = { ...DEFAULT_SETTINGS, slots: [...DEFAULT_SETTINGS.slots, { slot: "SUPERFLEX", count: 1 }] };
    expect(draftReplacementIndex(sf, "WR")).toBe(draftReplacementIndex(DEFAULT_SETTINGS, "WR"));
  });
  it("superflex, OP and 2QB lineups all count as two-QB leagues", () => {
    expect(isSuperflexSlots([{ slot: "QB", count: 1 }, { slot: "SUPERFLEX", count: 1 }])).toBe(true);
    expect(isSuperflexSlots([{ slot: "QB", count: 2 }])).toBe(true);
    expect(isSuperflexSlots([{ slot: "QB", count: 1 }, { slot: "OP", count: 1 }])).toBe(true);
    expect(isSuperflexSlots([{ slot: "QB", count: 1 }, { slot: "SUPERFLEX", count: 0 }, { slot: "FLEX", count: 2 }])).toBe(false);
  });
  it("superflex pushes a starting QB above a similar WR on the redraft board, 1QB doesn't", () => {
    const players = [{ id: "qb", position: "QB", rank: 2 }, { id: "wr", position: "WR", rank: 1 }];
    const ros = new Map([["qb", 200], ["wr", 150]]);
    const qbs = Array.from({ length: 30 }, (_, i) => 260 - i * 6); // QB1 260 … QB30 86
    const wrs = Array.from({ length: 40 }, (_, i) => 220 - i * 3);
    const pool = { QB: qbs, WR: wrs };
    const sf = { ...DEFAULT_SETTINGS, slots: [...DEFAULT_SETTINGS.slots, { slot: "SUPERFLEX", count: 1 }] };
    expect(rankDraftPool(players, ros, pool, DEFAULT_SETTINGS)[0]!.id).toBe("wr");
    expect(rankDraftPool(players, ros, pool, sf)[0]!.id).toBe("qb");
  });
  it("age matters more in dynasty: young RB has a longer value horizon than an older RB", () => {
    expect(dynastyAgeMultiplier("RB", 22)).toBeGreaterThan(dynastyAgeMultiplier("RB", 32));
  });
});