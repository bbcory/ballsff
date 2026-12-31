import { describe, expect, it } from "vitest";
import { gearOfOutfit, outfitText, readOutfit, type Outfit } from "@/components/park/clothes/wear";
import { laced, newPair, paintLace, paintSole } from "./sole";

const own: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#eeeeee", shoes: "court" };

describe("SOLE DOCTOR", () => {
  it("colours the soles and gives them back as they were made", () => {
    const red = paintSole(paintSole(own, "#e8532a"), "#111318");
    expect([red.sole, red.soleMade]).toEqual(["#111318", "#eeeeee"]);
    expect(paintSole(red, null)).toEqual(own);
    expect(paintSole(own, null)).toEqual(own);
  });
  it("colours the laces, and nothing is said of laces until he does", () => {
    expect(gearOfOutfit(own)).not.toHaveProperty("clLace");
    expect(gearOfOutfit(paintLace(own, "#e06a9c"))).toMatchObject({ clLace: "#e06a9c" });
    expect(paintLace(paintLace(own, "#e06a9c"), null)).toEqual(own);
  });
  it("leaves the laces as made when only the soles are coloured", () => {
    expect(gearOfOutfit(paintSole(own, "#e8532a"))).toMatchObject({ soleC: "#e8532a", clLace: "#eeeeee" });
  });
  it("is kept with the rest of the closet", () => {
    const mine = paintLace(paintSole(own, "#2f5fd0"), "#f0b429");
    expect(readOutfit(outfitText(mine))).toMatchObject({ sole: "#2f5fd0", soleMade: "#eeeeee", lace: "#f0b429" });
  });
  it("keeps his colours on another pair, until he asks for them as made", () => {
    const on = newPair(paintLace(paintSole(own, "#2f5fd0"), "#f0b429"), { shoes: "boots", shoe: "#8a5a34", sole: "#2a211a" });
    expect([on.sole, on.lace]).toEqual(["#2f5fd0", "#f0b429"]);
    expect(paintSole(on, null).sole).toBe("#2a211a");
    expect(newPair(own, { sole: "#2a211a" }).sole).toBe("#2a211a");
  });
  it("offers laces only on shoes that show them", () => {
    expect([laced({ shoes: "court" }), laced({ shoes: "slides" }), laced({})]).toEqual([true, false, true]);
  });
});
