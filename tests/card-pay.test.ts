import { describe, expect, it } from "vitest";
import {
  CARD_PAY_MULT,
  DEFAULT_CARD_PAY,
  PLAYER_PACK_LUCK,
  cardGamePay,
  dayBefore,
  etDay,
  etHour,
  nextMult,
  normalizeCardPay,
  payTable,
  tierPerks,
  underCap,
} from "../src/lib/card-pay";
import { CARD_TIERS } from "../src/lib/cards";

describe("card pay", () => {
  it("pays a star NFL game about 22 at Bronze and about 110 at Eclipse", () => {
    expect(cardGamePay("nfl", 65, "base").total).toBe(22);
    expect(cardGamePay("nfl", 65, "goat").total).toBe(108);
  });

  it("pays NBA games about a quarter as much (3–4 games a week)", () => {
    expect(cardGamePay("nba", 65, "base").total).toBe(5);
    expect(cardGamePay("nba", 65, "legend").total).toBe(22);
  });

  it("pays nothing under BB Score 30 or when switched off", () => {
    expect(cardGamePay("nfl", 29.9, "goat").total).toBe(0);
    expect(cardGamePay("nfl", 80, "goat", { ...DEFAULT_CARD_PAY, on: false }).total).toBe(0);
    expect(cardGamePay("nfl", Number.NaN, "goat").total).toBe(0);
  });

  it("adds the big-game bonus before the multiplier", () => {
    const p = cardGamePay("nfl", 95, "gold");
    expect(p.bonus).toBe(30);
    expect(p.total).toBe(Math.round((95 / 3 + 30) * 2));
  });

  it("multipliers only go up with the tier, Bronze 1x to Eclipse 5x", () => {
    const m = CARD_TIERS.map((t) => CARD_PAY_MULT[t]);
    expect(m[0]).toBe(1);
    expect(m[m.length - 1]).toBe(5);
    for (let i = 1; i < m.length; i += 1) expect(m[i]!).toBeGreaterThan(m[i - 1]!);
    const table = payTable("nfl");
    for (let i = 1; i < table.length; i += 1) expect(table[i]!.pay).toBeGreaterThanOrEqual(table[i - 1]!.pay);
  });

  it("scales every pay with the admin scale", () => {
    expect(cardGamePay("nfl", 66, "base", { ...DEFAULT_CARD_PAY, scale: 2 }).total).toBe(44);
  });

  it("keeps a day under the cap", () => {
    expect(underCap(300, 0, 1000)).toBe(300);
    expect(underCap(300, 900, 1000)).toBe(100);
    expect(underCap(300, 1200, 1000)).toBe(0);
  });

  it("cleans settings", () => {
    expect(normalizeCardPay(null)).toEqual(DEFAULT_CARD_PAY);
    expect(normalizeCardPay({ on: false, scale: 99, cap: 5 })).toEqual({ on: false, scale: 4, cap: 100 });
    expect(normalizeCardPay({ scale: "x", cap: -3 })).toEqual(DEFAULT_CARD_PAY);
  });
});

describe("tier perks", () => {
  it("only Emerald and up get Player-pack luck, rising to 2x", () => {
    expect(PLAYER_PACK_LUCK.silver).toBe(1);
    expect(PLAYER_PACK_LUCK.gold).toBeGreaterThan(1);
    expect(PLAYER_PACK_LUCK.goat).toBe(2);
  });

  it("lists what each tier gives", () => {
    expect(tierPerks("base").lines).toEqual(["Earns 1x BB Points every game"]);
    expect(tierPerks("platinum").lines[1]).toContain("30%");
    expect(tierPerks("goat").lines.at(-1)).toContain("Eclipse");
    expect(nextMult("goat")).toBeNull();
    expect(nextMult("base")).toEqual({ tier: "bronze", mult: 1.25 });
  });
});

describe("eastern days", () => {
  it("rolls over at midnight Eastern, not UTC", () => {
    expect(etDay(new Date("2026-11-17T04:30:00Z"))).toBe("2026-11-16");
    expect(etDay(new Date("2026-11-17T05:30:00Z"))).toBe("2026-11-17");
    expect(etHour(new Date("2026-11-17T12:00:00Z"))).toBe(7);
    expect(dayBefore("2026-03-01")).toBe("2026-02-28");
  });
});

describe("tier items", () => {
  it("unlocks Diamond items at Diamond and both sets at Eclipse", async () => {
    const { itemsForTiers } = await import("../src/lib/card-pay");
    expect(itemsForTiers(["base", "gold"])).toEqual([]);
    expect(itemsForTiers(["legend"])).toEqual(["frame_card_diamond", "title_card_diamond"]);
    expect(itemsForTiers(["silver", "goat"])).toEqual(["frame_card_diamond", "title_card_diamond", "frame_card_eclipse", "title_card_eclipse"]);
  });
});
