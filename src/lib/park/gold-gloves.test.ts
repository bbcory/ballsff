import { afterEach, describe, expect, it } from "vitest";
import { gearOfOutfit, needsOf, type Outfit, outfitText, paintFor, readOutfit } from "@/components/park/clothes/wear";
import { roundUp } from "@/components/park/clothes/wardrobes";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { KINDS, traysOf } from "@/components/park/menu/closet-items";
import { endWord } from "@/components/park/menu/one-end";
import { MOST } from "./football/one/go";
import { GOLD, goldMine, goldNow, goldOn, goldPrize } from "./gold-gloves";

const gold: Outfit = { ...SQUAD_NOW["you"]!, gloves: "gold" };
const shelf = () => traysOf(KINDS.find((k) => k.id === "arms")!, gold).find((t) => t.tab === "Gloves")!;
afterEach(() => void (GOLD.on = false));

describe("gold gloves", () => {
  it("are switched on as they ship; switched off they are nowhere", () => {
    expect(GOLD.on).toBe(true);
    GOLD.on = false;
    expect([goldMine(40), goldNow(40, 0), goldPrize()]).toEqual([false, false, undefined]);
    expect(shelf().thing!.items.map((i) => i.label)).toEqual(["No gloves", "Gloves"]);
    expect(readOutfit(outfitText(gold))!.gloves).toBe("both");
    expect(endWord(40, 0)).toBe("New best");
  });
  it("are his from the score on, and said once", () => {
    GOLD.on = true;
    expect(GOLD.at).toBeLessThanOrEqual(MOST.go);
    expect([goldMine(GOLD.at - 1), goldMine(GOLD.at)]).toEqual([false, true]);
    const at = GOLD.at;
    expect([endWord(at - 1, 2), endWord(at + 1, 2), endWord(at + 2, at + 1), endWord(at, at + 1)]).toEqual(["New best", "Gold gloves. You're wearing them.", "New best", "1 short of your best"]);
    // (Put on by that go, over whatever he had on his hands; nothing else of his is touched.)
    expect([goldOn({ ...gold, gloves: "none" as const }).gloves, goldOn({ ...gold, gloves: "both" as const }).topA]).toEqual(["gold", gold.topA]);
    // (The number stands in one place: the card and the closet say that one.)
    expect(goldPrize()).toEqual({ name: GOLD.name, at });
    expect(shelf().thing!.items.at(-1)!.deed!.says).toBe(`${at} at One on one`);
  });
  it("are worn as gold, in no color he picks, and other gloves as before", () => {
    GOLD.on = true;
    expect(readOutfit(outfitText(gold))!.gloves).toBe("gold");
    expect(gearOfOutfit({ ...gold, gloveC: "#ff0000" })).toMatchObject({ clGlove: GOLD.hex, clGold: "yes" });
    expect(shelf().color).toBeUndefined();
    const plain = gearOfOutfit({ ...gold, gloves: "both", gloveC: "#ff0000" });
    expect(plain["clGlove"]).toBe("#ff0000");
    expect(plain["clGold"]).toBeUndefined();
  });
  it("cost nobody else anything: their paint is only built in where somebody wears them", () => {
    GOLD.on = true;
    const plain = needsOf(gearOfOutfit({ ...gold, gloves: "both" })), his = needsOf(gearOfOutfit(gold));
    expect(his).toEqual(expect.arrayContaining([...plain, "gold"]));
    expect([paintFor(plain).gold, paintFor(roundUp(plain)).gold, paintFor(roundUp(his)).gold]).toEqual([undefined, undefined, true]);
    expect(paintFor(his).key).not.toBe(paintFor(plain).key);
  });
});
