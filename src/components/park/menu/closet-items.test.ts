import { describe, expect, it } from "vitest";
import { GOLD } from "@/lib/park/gold-gloves";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { READY_FITS } from "@/components/park/clothes/ready-fits";
import { PIECES, type Outfit, outfitText, piecesOf, readOutfit } from "@/components/park/clothes/wear";
import { ROOM } from "@/lib/park/net/room";
import { SHOE_WAYS, SWATCHES } from "./closet-colors";
import { type ColorField, dye, KINDS, matching, shapesOf, tintOf, traysOf, wearing, WHY_EMPTY } from "./closet-items";

const start = SQUAD_NOW["you"]!;
const all = KINDS.flatMap((k) => k.things.flatMap((t) => [...t.items, ...(t.toggle ? [t.toggle] : [])]));
const dyes = (k: (typeof KINDS)[number]) => [...k.colors, ...k.things.flatMap((t) => (t.color ? [t.color] : []))];
const now = (o: Outfit, id: string) => KINDS.find((k) => k.id === id)!.things.filter((t) => t.when?.(o) ?? true).map((t) => ({ ...t, items: t.items.filter((i) => i.when?.(o) ?? true) }));
describe("the closet", () => {
  it("only holds things that can be worn, kept and sent", () => {
    // (As it ships, and with what is switched off for now switched on.)
    for (const on of [false, true]) for (const i of all) {
      GOLD.on = on;
      if (i.deed && !on) continue;
      const o = { ...start, ...i.put } as Outfit;
      expect(readOutfit(outfitText(o)), i.label).toEqual(o);
      expect(wearing(o, i)).toBe(true);
    }
    GOLD.on = false;
    for (const k of KINDS) for (const c of dyes(k)) for (const s of SWATCHES) expect(readOutfit(outfitText({ ...start, [c.of]: s.hex }))?.[c.of]).toBe(s.hex);
  });
  it("has every piece there is", () => {
    const worn = new Set(all.flatMap((i) => piecesOf({ ...start, ...i.put } as Outfit)).concat(all.flatMap((i) => piecesOf({ ...start, top: "hoodie", ...i.put } as Outfit))));
    expect([...PIECES].filter((p) => !worn.has(p))).toEqual([]);
  });
  it("has its three wishes in four taps at most: a whole look, a hoodie in another color, shoes to match", () => {
    // Taps from the moment it opens (on the fits): his kind, the thing, a tab only when it isn't the open one, what lies in it.
    const taps = (id: string, thing: string | null, tab: string, last: (t: ReturnType<typeof traysOf>[number]) => unknown, o: Outfit = start) => {
      const kind = KINDS.find((k) => k.id === id)!;
      const item = thing ? shapesOf(kind, o).flatMap((t) => t.items).find((i) => i.label === thing)! : null;
      const trays = traysOf(kind, { ...o, ...item?.put } as Outfit);
      const at = trays.findIndex((t) => t.tab === tab);
      expect(at, `${id}: ${tab}`).toBeGreaterThanOrEqual(0);
      expect(last(trays[at]!), `${id}: ${tab}`).toBeTruthy();
      return 1 + (item ? 1 : 0) + (at ? 1 : 0) + 1;
    };
    expect(KINDS[0]!.id).toBe("fits");
    expect(taps("tops", "Hoodie", "Main", (t) => t.color)).toBe(3);
    expect(taps("tops", "Hoodie", "Pattern", (t) => t.thing?.items.some((i) => i.label === "Camo"))).toBe(4);
    expect(taps("shoes", null, "Main", (t) => t.match)).toBe(2);
    expect(taps("shoes", "High-top", "Main", (t) => t.match)).toBe(3);
    expect(taps("prints", null, "Back", (t) => t.thing?.items.length)).toBe(3);
  });
  it("keeps a kind to one screen: shapes in two rows, six tabs, every one with something in it", () => {
    for (const o of [start, ...READY_FITS.map((f) => f.outfit)])
      for (const k of KINDS) {
        expect(shapesOf(k, o).reduce((n, t) => n + Math.ceil(t.items.length / t.row), 0), k.label).toBeLessThanOrEqual(2);
        const trays = traysOf(k, o);
        expect(trays.length, k.label).toBeLessThanOrEqual(6);
        expect(new Set(trays.map((t) => t.tab)).size, k.label).toBe(trays.length);
        for (const t of trays) expect(t.color || t.thing!.items.length > 1, `${k.label}: ${t.tab}`).toBeTruthy();
      }
    expect(SWATCHES.length).toBeLessThanOrEqual(26);
    expect(READY_FITS.length).toBeLessThanOrEqual(28);
  });
  it("matches shoes, pants and hat to his top, and leaves the rest", () => {
    for (const of of ["shoe", "lowA", "hatA"] as ColorField[]) {
      const o = { ...start, topA: "#c22f2f", topB: "#f4f4f2" };
      const next = { ...o, ...matching(o, of) } as Outfit;
      expect(tintOf(next, of)).toBe("#c22f2f");
      expect(readOutfit(outfitText(next))).toEqual(next);
      expect([next.top, next.topA, next.chain]).toEqual([o.top, o.topA, o.chain]);
    }
    expect(matching(start, "topA")).toBeUndefined();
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
    const open = (id: string, o: Outfit) => traysOf(KINDS.find((k) => k.id === id)!, o).flatMap((t) => (t.color ? [t.color.of] : []));
    const bare: Outfit = { ...start, hat: "none", band: "none", glasses: "none", wrist: "none" };
    expect([open("hats", bare), open("face", bare), open("arms", bare), open("bags", bare)]).toEqual([[], [], [], []]);
    expect(open("hats", { ...bare, band: "wide" })).toEqual(["bandC"]);
    expect(tintOf(bare, "wristC")).toMatch(/^#/);
    for (const top of ["tee", "tank", "hoodie", "jacket", "vest"] as const) for (const k of KINDS) if (k.id !== "fits" && !now({ ...start, top }, k.id).length) expect(WHY_EMPTY[k.id], k.label).toBeTruthy();
  });
  it("turns his number on and off", () => {
    const t = KINDS.find((k) => k.id === "prints")!.things.find((x) => x.toggle)!.toggle!;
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
