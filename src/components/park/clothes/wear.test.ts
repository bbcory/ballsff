import { existsSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ARCADE_LEVELS } from "@/components/rebuild/athlete/arcade-data";
import { street } from "@/components/rebuild/athlete/arcade";
import { STREET_FILES, STREET_LEVELS } from "./street-data";
import { gearForGame, gearOfOutfit, loadStreet, type Outfit, PATTERNS } from "./wear";

const fit: Outfit = { top: "hoodie", topA: "#111111", topB: "#222222", topP: "block", low: "joggers", lowA: "#111111", lowB: "#222222", hat: "cap", hatA: "#111111", hatB: "#222222", shoe: "#111111", shoeB: "#222222", sole: "#333333" };

describe("everyday clothes", () => {
  it("never loads anything, or touches a player, with the arcade look off", async () => {
    const get = vi.spyOn(globalThis, "fetch");
    await loadStreet(1);
    expect(get).not.toHaveBeenCalled();
    expect(street.wear).toBeUndefined();
    get.mockRestore();
  });
  it("has a file for every size of player, small enough for a phone", () => {
    STREET_FILES.forEach((f, i) => {
      const at = `public/rebuild-data/arcade/${f}`;
      expect(existsSync(at)).toBe(true);
      expect(statSync(at).size).toBeLessThan([900_000, 350_000, 120_000][i]!);
    });
  });
  it("weighs less than the uniform and the skin it covers", () => {
    STREET_LEVELS.forEach((l, i) => {
      const him = ARCADE_LEVELS[i]!;
      const uniform = ["jersey", "shorts", "band", "sock"].reduce((n, k) => n + him[k]!.t, 0);
      const on = l["hoodie"]!.t + l["joggers"]!.t;
      // (His arms and legs under it, about a third of his skin, are left out.)
      expect(on).toBeLessThan(uniform + him["skin"]!.t * 0.33);
    });
  });
  it("plays in a plain uniform when the clothes haven't come", () => {
    expect(gearForGame(fit)).toEqual({});
    expect(gearForGame(undefined)).toEqual({});
  });
  it("travels as gear", () => {
    const g = gearOfOutfit(fit);
    expect(g["clTop"]).toBe("hoodie");
    expect(PATTERNS).toContain(g["clTopP"]);
    for (const v of Object.values(g)) expect(typeof v).toBe("string");
  });
});
