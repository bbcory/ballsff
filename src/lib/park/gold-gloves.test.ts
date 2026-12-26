import { afterEach, describe, expect, it } from "vitest";
import { gearOfOutfit, type Outfit, outfitText, readOutfit } from "@/components/park/clothes/wear";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { KINDS, traysOf } from "@/components/park/menu/closet-items";
import { endWord } from "@/components/park/menu/one-end";
import { MOST } from "./football/one/go";
import { GOLD, goldMine, goldNow, goldPrize } from "./gold-gloves";

const gold: Outfit = { ...SQUAD_NOW["you"]!, gloves: "gold" };
const shelf = () => traysOf(KINDS.find((k) => k.id === "arms")!, gold).find((t) => t.tab === "Gloves")!;
afterEach(() => void (GOLD.on = false));

describe("gold gloves", () => {
  it("are switched off as they ship, and then nowhere", () => {
    expect(GOLD.on).toBe(false);
    expect([goldMine(40), goldNow(40, 0), goldPrize()]).toEqual([false, false, undefined]);
    expect(shelf().thing!.items.map((i) => i.label)).toEqual(["No gloves", "Gloves"]);
    expect(readOutfit(outfitText(gold))!.gloves).toBe("both");
    expect(endWord(40, 0)).toBe("New best");
  });
  it("are his from the score on, and said once", () => {
    GOLD.on = true;
    expect(GOLD.at).toBeLessThanOrEqual(MOST.go);
    expect([goldMine(29), goldMine(30)]).toEqual([false, true]);
    expect([endWord(29, 12), endWord(31, 12), endWord(35, 31), endWord(30, 31)]).toEqual(["New best", "Gold gloves", "New best", "1 short of your best"]);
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
});
