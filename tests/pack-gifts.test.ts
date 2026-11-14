import { describe, expect, it } from "vitest";
import { GIFT_FLOORS, giftPackName, giftPackPromise, higherFloor, isGiftFloor, raiseAll, rollPackFinishes } from "../src/lib/packs";

describe("gift pack floors", () => {
  it("raises every card under the floor and keeps better ones", () => {
    expect(raiseAll(["base", "holo", "super"], "goldfoil")).toEqual(["goldfoil", "goldfoil", "super"]);
    expect(raiseAll(["base", "base", "base"], "black")).toEqual(["black", "black", "black"]);
  });
  it("picks the higher of two floors", () => {
    expect(higherFloor("holo", "molten")).toBe("molten");
    expect(higherFloor(null, "ice")).toBe("ice");
    expect(higherFloor("black", undefined)).toBe("black");
    expect(higherFloor(null, null)).toBeNull();
  });
  it("a gift floor guarantees the best card through the normal roll", () => {
    const rng = () => 0.999; // every slot rolls Base
    const out = rollPackFinishes(rng, { sinceFoil: 0, sinceGold: 0 }, { luck: 1, floor: "black", inserts: 1 });
    expect(out.filter((f) => f === "black")).toHaveLength(1);
  });
  it("knows which finishes a gift can promise", () => {
    expect(GIFT_FLOORS).not.toContain("base");
    expect(isGiftFloor("molten")).toBe(true);
    expect(isGiftFloor("base")).toBe(false);
    expect(isGiftFloor(null)).toBe(false);
  });
  it("names gifts plainly", () => {
    expect(giftPackName({ floor: "black", allFloor: false, type: "regular" })).toBe("Black 1/1 pack");
    expect(giftPackName({ floor: "goldfoil", allFloor: true, type: "regular" })).toBe("All-Gold Foil pack");
    expect(giftPackName({ floor: null, allFloor: false, type: "regular" })).toBe("Gift pack");
    expect(giftPackName({ floor: "molten", allFloor: false, type: "team", targetLabel: "LAL" })).toBe("LAL Team pack · Molten+");
    expect(giftPackPromise({ floor: "molten", allFloor: false })).toBe("Best card Molten or better.");
    expect(giftPackPromise({ floor: null, allFloor: false })).toBe("Normal odds, free.");
  });
});
