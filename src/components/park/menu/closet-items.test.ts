import { describe, expect, it } from "vitest";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { type Outfit, outfitText, readOutfit } from "@/components/park/clothes/wear";
import { SWATCHES, TABS, tintOf, wearing } from "./closet-items";

const start = SQUAD_NOW["you"]!;
const all = TABS.flatMap((t) => t.shelves.flatMap((s) => s.items));
describe("the closet", () => {
  it("only holds things that can be worn, kept and sent", () => {
    for (const i of all) {
      const o = { ...start, ...i.put } as Outfit;
      expect(readOutfit(outfitText(o)), i.label).toEqual(o);
      expect(wearing(o, i)).toBe(true);
    }
    for (const t of TABS) for (const c of t.tints) for (const s of SWATCHES) expect(readOutfit(outfitText({ ...start, [c.of]: s.hex }))?.[c.of]).toBe(s.hex);
  });
  it("fits what the room sends, with everything on at once", () => {
    const full: Outfit = { ...start, top: "jacket", topP: "patches", low: "joggers", hat: "capback", shoes: "hightop", band: "thin", bandC: "#ffffff", glasses: "square", glassC: "#ffffff", wrist: "right", wristC: "#ffffff", socks: "high", sockC: "#ffffff", sleeve: "right", sleeveC: "#ffffff", chain: "silver", bag: "yes", bagC: "#ffffff", number: false };
    expect(outfitText(full).length).toBeLessThanOrEqual(600);
    expect(readOutfit(outfitText(full))).toEqual(full);
  });
  it("shows exactly one thing of every shelf as on, whatever he starts with", () => {
    for (const o of Object.values(SQUAD_NOW)) for (const t of TABS) for (const s of t.shelves) if (s.when?.(o) ?? true) expect(s.items.filter((i) => wearing(o, i)), `${t.label} ${s.title ?? ""}`).toHaveLength(1);
  });
  it("offers a color only for something he has on", () => {
    const bare: Outfit = { ...start, hat: "none", band: "none", glasses: "none", wrist: "none" };
    const open = (id: string, o: Outfit) => TABS.find((t) => t.id === id)!.tints.filter((t) => t.when?.(o) ?? true).map((t) => t.of);
    expect(open("hats", bare)).toEqual([]);
    expect(open("hats", { ...bare, band: "wide" })).toEqual(["bandC"]);
    expect(open("extras", bare)).toEqual([]);
    expect(tintOf(bare, { label: "", of: "wristC" })).toMatch(/^#/);
  });
});
