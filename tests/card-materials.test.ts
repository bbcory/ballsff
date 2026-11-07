import { describe, expect, it } from "vitest";
import { FLASH_SPOTS, FOILS, LEVEL_UP, MATERIALS, SKY, flashSpotAt, levelUpFrame, nextMaterial } from "../src/lib/card-materials";
import { CARD_TIERS, TIER_LABEL } from "../src/lib/cards";
import { FINISHES, FINISH_ODDS, SET_DESIGNS } from "../src/lib/packs";
import { CITIES, TEAM_CITY, skylineBuildings, skylineFor } from "../src/lib/skylines";

describe("materials", () => {
  it("names every tier after its material, climbing metal → gem → diamond → eclipse", () => {
    for (const t of CARD_TIERS) expect(MATERIALS[t].name).toBe(TIER_LABEL[t]);
    expect(CARD_TIERS.map((t) => MATERIALS[t].kind)).toEqual(["metal", "metal", "metal", "gem", "gem", "gem", "diamond", "opal"]);
    expect(nextMaterial("legend")?.name).toBe("Eclipse");
    expect(nextMaterial("goat")).toBeNull();
  });

  it("flash odds and idle motion climb with the tier", () => {
    const flash = CARD_TIERS.map((t) => MATERIALS[t].flash);
    for (let i = 1; i < flash.length; i += 1) expect(flash[i]!).toBeGreaterThanOrEqual(flash[i - 1]!);
    expect(MATERIALS.base.flash).toBe(0);
    expect(CARD_TIERS.filter((t) => MATERIALS[t].idle)).toEqual(["legend", "goat"]);
  });

  it("has a foil for every finish, numbered ones last", () => {
    const idx = FINISHES.map((f) => FOILS[f].index);
    expect(new Set(idx).size).toBe(FINISHES.length);
    expect(FINISHES.filter((f) => FOILS[f].numbered)).toEqual(["ice", "glass", "nebula", "goldfoil", "molten", "super", "moment", "black"]);
    expect(Object.values(FINISH_ODDS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it("paints every set design as a different hour over the same city", () => {
    for (const d of SET_DESIGNS) expect(SKY[d].sky).toHaveLength(4);
    expect(new Set(SET_DESIGNS.map((d) => SKY[d].sky.join())).size).toBe(SET_DESIGNS.length);
  });
});

describe("level-up timeline", () => {
  it("charges, cracks, shatters, turns away, grows back and lands", () => {
    expect(levelUpFrame(0.3).charge).toBeGreaterThan(0);
    expect(levelUpFrame(1.0).crack).toBeGreaterThan(0);
    const mid = levelUpFrame((LEVEL_UP.crack + LEVEL_UP.burst) / 2);
    expect(mid.shatter).toBeGreaterThan(0);
    expect(mid.nextMaterial).toBe(false);
    const turned = levelUpFrame(LEVEL_UP.spin - 0.05);
    expect(turned.nextMaterial).toBe(true);
    const growing = levelUpFrame((LEVEL_UP.spin + LEVEL_UP.grow) / 2);
    expect(growing.grow).toBeGreaterThan(0);
    expect(growing.grow).toBeLessThan(1.15);
    expect(levelUpFrame(LEVEL_UP.land + 0.1).done).toBe(true);
  });

  it("finds a sweet spot only when the tilt is on one", () => {
    const [x, y] = FLASH_SPOTS[2]!;
    expect(flashSpotAt(x + 0.01, y - 0.01)).toBe(2);
    expect(flashSpotAt(0.9, 0.9)).toBe(-1);
  });
});

describe("skylines", () => {
  const nba = ["ATL", "BOS", "BKN", "CHA", "CHI", "CLE", "DAL", "DEN", "DET", "GS", "HOU", "IND", "LAC", "LAL", "MEM", "MIA", "MIL", "MIN", "NO", "NY", "OKC", "ORL", "PHI", "PHX", "POR", "SAC", "SA", "TOR", "UTAH", "WSH"];
  const nfl = ["ARI", "ATL", "BAL", "BUF", "CAR", "CHI", "CIN", "CLE", "DAL", "DEN", "DET", "GB", "HOU", "IND", "JAX", "KC", "LV", "LAC", "LAR", "MIA", "MIN", "NE", "NO", "NYG", "NYJ", "PHI", "PIT", "SF", "SEA", "TB", "TEN", "WSH"];

  it("maps every NBA and NFL team to a drawn city", () => {
    for (const t of nba) expect(CITIES[TEAM_CITY.nba[t]!], t).toBeDefined();
    for (const t of nfl) expect(CITIES[TEAM_CITY.nfl[t]!], t).toBeDefined();
    expect(skylineFor("nba", "okc").city).toBe("Oklahoma City");
    expect(skylineFor("nfl", "TEN").landmarks.some((b) => b.kind === "twin")).toBe(true);
  });

  it("keeps the tallest landmark under the card's ceiling and sorts the horizon", () => {
    for (const sk of Object.values(CITIES)) {
      const bs = skylineBuildings(sk);
      expect(Math.max(...bs.map((b) => b.h))).toBeLessThanOrEqual(300);
      for (let i = 1; i < bs.length; i += 1) expect(bs[i]!.x).toBeGreaterThanOrEqual(bs[i - 1]!.x);
      for (const b of bs) { expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x).toBeLessThanOrEqual(1000); }
    }
  });

  it("draws the same horizon twice", () => {
    expect(skylineBuildings(CITIES.chicago!)).toEqual(skylineBuildings(CITIES.chicago!));
  });
});

describe("set card game line", () => {
  it("reads the game a card is from", async () => {
    const { gameParts, statPairs } = await import("../src/lib/card-print");
    expect(gameParts("W 118-116 vs LAL", "LAL")).toEqual({ result: "W", score: "118–116", where: "VS LAL" });
    expect(gameParts("L 99-104 @ BOS", "")).toEqual({ result: "L", score: "99–104", where: "AT BOS" });
    expect(gameParts("118-116", "LAL")).toEqual({ result: "", score: "118–116", where: "VS LAL" });
    expect(statPairs("nba", { pts: 45, reb: 5, ast: 9, stl: 0 }, 4)).toEqual([{ value: "45", label: "PTS" }, { value: "5", label: "REB" }, { value: "9", label: "AST" }]);
  });
});
