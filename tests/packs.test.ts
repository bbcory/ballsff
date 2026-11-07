import { describe, expect, it } from "vitest";
import {
  FINISHES,
  FINISH_ODDS,
  GOLD_PITY,
  MULTIPLIER_ODDS,
  PACK_PRICES,
  positionInPack,
  multiplierStatsFor,
  activeSet,
  buildPools,
  collectionMultiplier,
  collectionXp,
  daysLeft,
  multiplierBonus,
  multiplierSlots,
  nextPity,
  nextSet,
  pickPackCards,
  pityStatus,
  rollFinish,
  rollMultiplier,
  rollPackFinishes,
  setCardXp,
  setCode,
  stampsFor,
  tierChange,
} from "@/lib/packs";

/** Deterministic RNG for tests. */
function seq(values: number[]) {
  let i = 0;
  return () => values[i++ % values.length]!;
}

function lcg(seed = 7) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

describe("published odds", () => {
  it("add up to 100%", () => {
    expect(FINISHES.reduce((a, f) => a + FINISH_ODDS[f], 0)).toBeCloseTo(1, 10);
    expect(Object.values(MULTIPLIER_ODDS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it("rolls each finish at its published rate", () => {
    const rng = lcg(42);
    const n = 200_000;
    const counts: Record<string, number> = { base: 0, holo: 0, refractor: 0, ice: 0, glass: 0, nebula: 0, goldfoil: 0, molten: 0, super: 0, moment: 0, black: 0 };
    for (let i = 0; i < n; i += 1) counts[rollFinish(rng)] += 1;
    expect(counts.base! / n).toBeCloseTo(0.6701, 2);
    expect(counts.holo / n).toBeCloseTo(0.18, 2);
    expect(counts.refractor / n).toBeCloseTo(0.07, 2);
    expect(counts.ice / n).toBeCloseTo(0.035, 2);
    expect(counts.goldfoil / n).toBeCloseTo(0.013, 2);
    expect(counts.super / n).toBeLessThan(0.004);
    expect(counts.moment / n).toBeLessThan(0.004);
  });

  it("maps the top of the range to the rarest finish", () => {
    expect(rollFinish(() => 0.0001)).toBe("black");
    expect(rollFinish(() => 0.003)).toBe("super");
    expect(rollFinish(() => 0.01)).toBe("goldfoil");
    expect(rollFinish(() => 0.001)).toBe("moment");
    expect(rollFinish(() => 0.005)).toBe("molten");
    expect(rollFinish(() => 0.02)).toBe("nebula");
    expect(rollFinish(() => 0.04)).toBe("glass");
    expect(rollFinish(() => 0.06)).toBe("ice");
    expect(rollFinish(() => 0.1)).toBe("refractor");
    expect(rollFinish(() => 0.2)).toBe("holo");
    expect(rollFinish(() => 0.9)).toBe("base");
  });
});

describe("bad-luck protection", () => {
  it("guarantees a Holo after two empty packs and a Gold Foil on the 20th", () => {
    const allStandard = seq([0.99]);
    expect(rollPackFinishes(allStandard, { sinceFoil: 0, sinceGold: 0 })).toEqual(["base", "base", "base"]);
    expect(rollPackFinishes(allStandard, { sinceFoil: 2, sinceGold: 2 })).toEqual(["base", "base", "holo"]);
    expect(rollPackFinishes(allStandard, { sinceFoil: 2, sinceGold: GOLD_PITY - 1 })).toEqual(["base", "base", "goldfoil"]);
    expect(pityStatus({ sinceFoil: 0, sinceGold: 14 }).goldIn).toBe(6);
  });

  it("resets the counters when the pack had one", () => {
    expect(nextPity({ sinceFoil: 1, sinceGold: 5 }, ["base", "holo", "base"])).toEqual({ sinceFoil: 0, sinceGold: 6 });
    expect(nextPity({ sinceFoil: 1, sinceGold: 5 }, ["goldfoil", "base", "base"])).toEqual({ sinceFoil: 0, sinceGold: 0 });
    expect(nextPity({ sinceFoil: 1, sinceGold: 5 }, ["ice", "base", "base"])).toEqual({ sinceFoil: 0, sinceGold: 6 });
    expect(nextPity({ sinceFoil: 1, sinceGold: 5 }, ["base", "base", "base"])).toEqual({ sinceFoil: 2, sinceGold: 6 });
  });
});

describe("picking cards", () => {
  const games = [
    { athleteId: "a", gameId: "g1", bbScore: 95 },
    { athleteId: "b", gameId: "g1", bbScore: 75 },
    { athleteId: "c", gameId: "g2", bbScore: 40 },
    { athleteId: "d", gameId: "g2", bbScore: 20 },
  ];

  it("puts games in the right pools", () => {
    const pools = buildPools(games, []);
    expect(pools.base.map((g) => g.athleteId)).toEqual(["a", "b", "c"]);
    expect(pools.holo.map((g) => g.athleteId)).toEqual(["a", "b"]);
    expect(pools.goldfoil.map((g) => g.athleteId)).toEqual(["a"]);
    expect(pools.super.map((g) => g.athleteId)).toEqual(["a"]);
  });

  it("drops a finish when its pool is empty and never repeats a player", () => {
    const pools = buildPools(games, []);
    const cards = pickPackCards(lcg(3), ["moment", "goldfoil", "base"], pools);
    expect(cards).toHaveLength(3);
    // No Moments in the pool: the slot falls to Superfractor (a scored 95).
    expect(cards[0]!.finish).toBe("super");
    expect(new Set(cards.map((c) => c.game.athleteId)).size).toBe(3);
    // The second numbered slot had nobody left at 82+, so it fell to Cracked Ice (b scores 75).
    expect(cards[1]!.finish).toBe("ice");
  });

  it("skips sold-out prints", () => {
    const pools = buildPools(games, []);
    const cards = pickPackCards(lcg(5), ["goldfoil"], pools, (f, g) => f === "goldfoil" && g.athleteId === "a");
    // Gold Foil of a is sold out and nobody else scores 82+, so it steps down to Nebula (a's Nebula print is fine).
    expect(cards[0]!.finish).toBe("nebula");
  });
});

describe("multipliers", () => {
  it("rolls a stat from the sport's list", () => {
    const m = rollMultiplier(seq([0.7, 0.99]), "nba");
    expect(m.stat).toBe("blk");
    expect(m.finish).toBe("base");
    expect(m.strength).toBe(1.25);
    expect(rollMultiplier(seq([0, 0.01]), "nba").finish).toBe("goldfoil");
  });

  it("pays bonus XP per unit of the stat", () => {
    // 6 blocks × 8 × 1.5, scaled for an 82-game season.
    expect(multiplierBonus("nba", "blk", 1.5, { blk: 6 })).toBeCloseTo(72 * (17 / 82), 0);
    expect(multiplierBonus("nfl", "td", 2, { rush_td: 1, rec_td: 1 })).toBe(40);
    expect(multiplierBonus("nfl", "sacks", 2, {})).toBe(0);
  });

  it("adds slots at Gold and Diamond", () => {
    expect(multiplierSlots("base")).toBe(1);
    expect(multiplierSlots("gold")).toBe(2);
    expect(multiplierSlots("goat")).toBe(3);
  });
});

describe("pack kinds", () => {
  it("splits NFL into offense and defense, with offensive linemen in neither", () => {
    expect(positionInPack("nfl_off", "QB")).toBe(true);
    expect(positionInPack("nfl_off", "K")).toBe(true);
    expect(positionInPack("nfl_off", "DEF")).toBe(false);
    expect(positionInPack("nfl_def", "DEF")).toBe(true);
    expect(positionInPack("nfl_def", "WR")).toBe(false);
    for (const k of ["nfl_off", "nfl_def"] as const) for (const ol of ["OT", "OG", "C", "OL", ""]) expect(positionInPack(k, ol)).toBe(false);
    expect(PACK_PRICES.nfl_def).toBe(PACK_PRICES.nfl_off - 100);
  });

  it("gives each side its own Multiplier stats", () => {
    expect(multiplierStatsFor("nfl_def").map((s) => s.key).sort()).toEqual(["pass_def", "sacks", "tackles", "takeaways"]);
    expect(multiplierStatsFor("nfl_off").some((s) => s.key === "sacks")).toBe(false);
    expect(rollMultiplier(() => 0.99, "nfl_def").stat).toBe("pass_def");
  });
});

describe("stamps", () => {
  it("come only from the box score and game facts", () => {
    expect(stampsFor("nba", { pts: 52, reb: 10, ast: 11 })).toEqual(["pts50", "tripledouble"]);
    expect(stampsFor("nba", { pts: 41 }, { playoff: true })).toEqual(["playoffs", "pts40"]);
    expect(stampsFor("nfl", { rush_yd: 160, rush_td: 3 }, { primetime: true })).toEqual(["rush150", "td3", "primetime"]);
    expect(stampsFor("nfl", { pass_yd: 250 })).toEqual([]);
  });
});

describe("collection XP", () => {
  it("scales with finish and stamps", () => {
    expect(setCardXp(80, "base", 0)).toBe(40);
    expect(setCardXp(80, "goldfoil", 0)).toBe(100);
    expect(setCardXp(80, "moment", 2)).toBe(240);
  });

  it("rewards more cards and more sets, with caps", () => {
    expect(collectionMultiplier(1, 1)).toBe(1);
    expect(collectionMultiplier(3, 2)).toBe(1.18);
    expect(collectionMultiplier(50, 10)).toBe(1.7);
    const c = collectionXp([
      { setId: "s1", finish: "base", bbScore: 60, stamps: 0 },
      { setId: "s2", finish: "holo", bbScore: 80, stamps: 1 },
    ]);
    expect(c.base).toBe(96);
    expect(c.multiplier).toBe(1.14);
    expect(c.xp).toBeCloseTo(109.4, 1);
  });

  it("detects a tier change", () => {
    expect(tierChange(1000, 1200)).toEqual({ from: "silver", to: "gold" });
    expect(tierChange(1200, 1300)).toBeNull();
  });
});

describe("sets", () => {
  const sets = [
    { id: "a", startsOn: "2026-11-06", endsOn: "2026-11-19", approved: true, legacy: false },
    { id: "b", startsOn: "2026-11-20", endsOn: "2026-12-03", approved: true, legacy: false },
    { id: "c", startsOn: "2026-12-04", endsOn: "2026-12-17", approved: false, legacy: false },
    { id: "f", startsOn: "2026-01-01", endsOn: "2026-12-31", approved: true, legacy: true },
  ];

  it("finds the live and next set, skipping unapproved and legacy sets", () => {
    expect(activeSet(sets, "2026-11-10")?.id).toBe("a");
    expect(activeSet(sets, "2026-12-05")).toBeNull();
    expect(nextSet(sets, "2026-11-10")?.id).toBe("b");
    expect(nextSet(sets, "2026-11-25")).toBeNull();
  });

  it("counts days left and prints a card code", () => {
    expect(daysLeft("2026-11-19", "2026-11-19")).toBe(1);
    expect(daysLeft("2026-11-19", "2026-11-10")).toBe(10);
    expect(setCode("Circuit", 3)).toBe("CIR-03");
  });
});

describe("player names", () => {
  it("spots box-score short names and swaps in the full name only for the same player", async () => {
    const { isShortName, bestName } = await import("../src/lib/packs");
    expect(isShortName("S. Gilgeous-Alexander")).toBe(true);
    expect(isShortName("S.Gilgeous-Alexander")).toBe(true);
    expect(isShortName("Shai Gilgeous-Alexander")).toBe(false);
    expect(isShortName("CJ McCollum")).toBe(false);
    expect(isShortName("AJ Brown")).toBe(false);
    expect(bestName("S. Gilgeous-Alexander", "Shai Gilgeous-Alexander")).toBe("Shai Gilgeous-Alexander");
    expect(bestName("J. Jackson Jr.", "Jaren Jackson Jr.")).toBe("Jaren Jackson Jr.");
    expect(bestName("S. Gilgeous-Alexander", "Someone Else")).toBe("S. Gilgeous-Alexander");
    expect(bestName("Shai Gilgeous-Alexander", "Shai G.")).toBe("Shai Gilgeous-Alexander");
    expect(bestName("", "Shai Gilgeous-Alexander")).toBe("Shai Gilgeous-Alexander");
  });
});

import { finishRarity, FINISHES as ALL_FINISHES } from "../src/lib/packs";
import { seasonFloor } from "../src/lib/packs.server";

describe("rarity guide", () => {
  it("gets rarer down the list", () => {
    const n = ALL_FINISHES.filter((f) => f !== "moment").map((f) => finishRarity(f).oneInCards);
    for (let i = 1; i < n.length; i++) expect(n[i]!).toBeGreaterThanOrEqual(n[i - 1]!);
  });
  it("per-pack is 3 cards' worth", () => {
    expect(finishRarity("super").oneInCards).toBe(667);
    expect(finishRarity("super").oneInPacks).toBe(223);
    expect(finishRarity("goldfoil").printRun).toBe(50);
    expect(finishRarity("holo").printRun).toBeNull();
  });
});

describe("season pool", () => {
  it("starts the season in August for NFL and October for NBA", () => {
    expect(seasonFloor("nfl", "2026-11-06")).toBe("2026-08-01");
    expect(seasonFloor("nba", "2026-11-06")).toBe("2026-10-01");
    expect(seasonFloor("nba", "2027-03-02")).toBe("2026-10-01");
    expect(seasonFloor("nfl", "2027-01-20")).toBe("2026-08-01");
  });
});
