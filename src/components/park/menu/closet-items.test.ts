import { describe, expect, it } from "vitest";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { READY_FITS } from "@/components/park/clothes/ready-fits";
import { PIECES, type Outfit, outfitText, piecesOf, readOutfit } from "@/components/park/clothes/wear";
import { ROOM } from "@/lib/park/net/room";
import { SHOE_WAYS, SWATCHES } from "./closet-colors";
import { dye, KINDS, tintOf, wearing, WHY_EMPTY } from "./closet-items";

const start = SQUAD_NOW["you"]!;
const all = KINDS.flatMap((k) => k.things.flatMap((t) => [...t.items, ...(t.toggle ? [t.toggle] : [])]));
const now = (o: Outfit, id: string) => KINDS.find((k) => k.id === id)!.things.filter((t) => t.when?.(o) ?? true).map((t) => ({ ...t, items: t.items.filter((i) => i.when?.(o) ?? true) }));
describe("the closet", () => {
  it("only holds things that can be worn, kept and sent", () => {
    for (const i of all) {
      const o = { ...start, ...i.put } as Outfit;
      expect(readOutfit(outfitText(o)), i.label).toEqual(o);
      expect(wearing(o, i)).toBe(true);
    }
    for (const k of KINDS) for (const c of k.colors) for (const s of SWATCHES) expect(readOutfit(outfitText({ ...start, [c.of]: s.hex }))?.[c.of]).toBe(s.hex);
  });
  it("has every piece there is", () => {
    const worn = new Set(all.flatMap((i) => piecesOf({ ...start, ...i.put } as Outfit)).concat(all.flatMap((i) => piecesOf({ ...start, top: "hoodie", ...i.put } as Outfit))));
    expect([...PIECES].filter((p) => !worn.has(p))).toEqual([]);
  });
  it("shows a kind without a long list: a phone's thumb scrolls once at the most", () => {
    for (const k of KINDS) {
      const rows = k.things.reduce((n, t) => n + (t.swipe ? 1 : t.cloth && t.row > 6 ? 2 : Math.ceil(t.items.length / t.row)), 0);
      expect(rows, k.label).toBeLessThanOrEqual(k.id === "front" || k.id === "back" ? 8 : 7);
      expect(k.colors.length, k.label).toBeLessThanOrEqual(4);
    }
    expect(SWATCHES.length).toBeLessThanOrEqual(26);
    expect(READY_FITS.length).toBeLessThanOrEqual(28);
  });
  it("fits what the room sends, with everything on at once", () => {
    const full: Outfit = { ...start, top: "jacket", topP: "patches", low: "joggers", hat: "capback", shoes: "hightop", band: "thin", bandC: "#ffffff", glasses: "square", glassC: "#ffffff", wrist: "right", wristC: "#ffffff", socks: "high", sockC: "#ffffff", sleeve: "right", sleeveC: "#ffffff", chain: "silver", bag: "yes", bagC: "#ffffff", number: false };
    expect(outfitText(full).length).toBeLessThanOrEqual(ROOM.outfit);
    expect(readOutfit(outfitText(full))).toEqual(full);
  });
  it("marks one thing in a row as on, whatever he starts with", () => {
    for (const o of [...Object.values(SQUAD_NOW), ...READY_FITS.map((f) => f.outfit)])
      for (const k of KINDS)
        for (const t of now(o, k.id)) {
          const on = t.items.filter((i) => wearing(o, i)).length;
          if (!t.items.length) continue;
          // (Shoe colors and socks of his own are none of the ready ones.)
          if (t.what === "Number" && !o.number) expect(on).toBe(0);
          else if (k.id === "shoes" && t !== undefined && t.what !== "Shoes") expect(on).toBeLessThanOrEqual(1);
          else expect(on, `${k.label}: ${t.what}`).toBe(1);
        }
  });
  it("offers a color only for something he has on, and says why when there is nothing to pick", () => {
    const open = (id: string, o: Outfit) => KINDS.find((k) => k.id === id)!.colors.filter((c) => c.when?.(o) ?? true).map((c) => c.of);
    const bare: Outfit = { ...start, hat: "none", band: "none", glasses: "none", wrist: "none" };
    expect([open("hats", bare), open("face", bare), open("arms", bare), open("bags", bare)]).toEqual([[], [], [], []]);
    expect(open("hats", { ...bare, band: "wide" })).toEqual(["bandC"]);
    expect(tintOf(bare, "wristC")).toMatch(/^#/);
    for (const top of ["tee", "tank", "hoodie", "jacket", "vest"] as const) for (const k of KINDS) if (k.id !== "fits" && !now({ ...start, top }, k.id).length) expect(WHY_EMPTY[k.id], k.label).toBeTruthy();
  });
  it("turns his number on and off", () => {
    const t = KINDS.find((k) => k.id === "front")!.things.find((x) => x.toggle)!.toggle!;
    expect([wearing({ ...start, ...t.put }, t), wearing({ ...start, ...t.off }, t)]).toEqual([true, false]);
  });
  it("turns two colors round instead of making them one", () => {
    const o: Outfit = { ...start, topA: "#1d4ed8", topB: "#f4f4f2" };
    expect(dye(o, "topA", "#f4f4f2")).toEqual({ topA: "#f4f4f2", topB: "#1d4ed8" });
    expect(dye(o, "topB", "#1d4ed8")).toEqual({ topB: "#1d4ed8", topA: "#f4f4f2" });
    expect(dye(o, "topA", "#c22f2f")).toEqual({ topA: "#c22f2f" });
    expect(dye(o, "sole", "#f4f4f2")).toEqual({ sole: "#f4f4f2" });
  });
  it("starts him in whole outfits that are all different and can be sent", () => {
    expect(new Set(READY_FITS.map((f) => f.name)).size).toBe(READY_FITS.length);
    expect(new Set(READY_FITS.map((f) => outfitText(f.outfit))).size).toBe(READY_FITS.length);
    for (const f of READY_FITS) expect(readOutfit(outfitText(f.outfit)), f.name).toEqual(f.outfit);
    for (const w of SHOE_WAYS) for (const c of [w.shoe, w.shoeB, w.sole]) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });
});
