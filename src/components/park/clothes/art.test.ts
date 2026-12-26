import { describe, expect, it } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { ROOM } from "@/lib/park/net/room";
import { SWATCHES } from "../menu/closet-colors";
import { KINDS } from "../menu/closet-items";
import { ART_COLS, cellOf, CLOTH_FILE, FORM, LEGS, NUMBERS, PRINTS, SHADES, SHOES, TILE, TILES } from "./art";
import { FITS } from "./fits";
import { gearOfOutfit, outfitText, readOutfit, type Outfit } from "./wear";

const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const apart = (a: string, b: string) => Math.hypot(...lum(a).map((v, i) => v - lum(b)[i]!));

describe("what the Park's clothes are printed with", () => {
  it("every drawing has its place on the sheet, the sheet is there, and every pattern knows its colors", () => {
    const all = [...PRINTS, ...TILES].map((x) => x.v);
    expect(new Set(all).size).toBe(all.length);
    expect(all.map(cellOf)).toEqual(all.map((_, i) => i));
    expect(all.length).toBeLessThanOrEqual(ART_COLS * 10);
    for (const t of TILES) expect(TILE[t.v], t.v).toBeTruthy();
    for (const f of [...SHADES, ...LEGS, ...SHOES]) expect(FORM[f.v], f.v).toBeTypeOf("number");
    expect(existsSync(`public/rebuild-data/arcade/${CLOTH_FILE}`)).toBe(true);
  });

  it("four times as much to choose from as before", () => {
    // (Before, on December 26: 43 things that change something, and 15 colors.)
    const things = KINDS.flatMap((t) => t.things).flatMap((s) => s.items).filter((i) => !Object.values(i.put).every((v) => v === "none" || v === false));
    expect(things.length).toBeGreaterThanOrEqual(43 * 4);
    expect(SWATCHES.length).toBeGreaterThanOrEqual(25);
    for (const [i, a] of SWATCHES.entries()) for (const b of SWATCHES.slice(i + 1)) expect(apart(a.hex, b.hex), `${a.name} and ${b.name}`).toBeGreaterThan(24);
  });

  it("24 fits: each gets through to a friend's phone whole, and no two look alike", () => {
    expect(FITS.length).toBe(24);
    expect(new Set(FITS.map((f) => f.id)).size).toBe(24);
    for (const f of FITS) {
      const text = outfitText(f.o);
      expect(text.length, f.label).toBeLessThanOrEqual(ROOM.outfit);
      expect(gearOfOutfit(readOutfit(text)!), f.label).toEqual(gearOfOutfit(JSON.parse(text) as Outfit));
    }
    for (const [i, a] of FITS.entries())
      for (const b of FITS.slice(i + 1)) {
        const says = (o: Outfit) => [o.top, o.low, o.hat, o.topX ?? "", o.front ?? "", o.lowX ?? ""];
        const [x, y] = [says(a.o), says(b.o)];
        const same = x.filter((v, k) => v === y[k]).length;
        expect(same < 4 || (apart(a.o.topA, b.o.topA) > 60 && apart(a.o.lowA, b.o.lowA) > 60), `${a.label} and ${b.label}`).toBe(true);
      }
  });

  it("an outfit kept with a drawing that was drawn anew has the new one, and nothing names the old sheet", () => {
    const o = readOutfit(JSON.stringify({ ...FITS[0]!.o, front: "fireball", back: "gator", hatF: "gator" }))!;
    expect([o.front, o.back, o.hatF]).toEqual(["fuse", "bones", "bones"]);
    // Every name a drawing ever had on main (its first sheet, December 26) puts a drawing on him.
    const ever = "bolt flames bear star hoops skull wings panther wolf rose sun wave eye smile crown heart ghost alien palm peaks rocket planet butterfly fireball net cherries cactus gator buckets nolook allnet night locked splash clutch daysix".split(" ");
    for (const v of ever) expect(PRINTS.map((x) => x.v), v).toContain(readOutfit(JSON.stringify({ ...FITS[0]!.o, back: v }))!.back);
    expect(readdirSync("public/rebuild-data/arcade").filter((f) => f.startsWith("cloth-"))).toEqual([CLOTH_FILE]);
  });
  it("something nobody knows any more is a plain one, and the rest of what he wears stays", () => {
    const o = { ...FITS[12]!.o, chain: "gold", shoes: "boots" } as Outfit;
    const back = readOutfit(JSON.stringify({ ...o, top: "cape", low: "kilt", hat: "tophat", topP: "tartan" }));
    expect(back).toEqual({ ...o, top: "tee", low: "shorts", hat: "none", topP: "plain" });
    const { front: _f, topX: _x, shoes: _s, ...rest } = { ...o, front: "", topX: "", shoes: "" };
    expect(readOutfit(JSON.stringify({ ...o, front: "gone", topX: "gone", shoes: "gone" }))).toEqual(rest);
  });
  it("the fullest outfit there can be still fits, an old one is what it was, and nonsense is left out", () => {
    const long = (l: readonly { v: string }[]) => [...l].sort((p, q) => q.v.length - p.v.length)[0]!.v;
    const full = { ...FITS[0]!.o, hat: "capback", topP: "patches", low: "joggers", number: true, chain: "silver", shoes: "hightop", band: "thin", bandC: "#123456", glasses: "shades", glassC: "#123456", wrist: "right", wristC: "#123456", socks: "high", sockC: "#123456", sleeve: "right", sleeveC: "#123456", bag: "yes", bagC: "#123456", topX: long(TILES), lowX: long(TILES), front: long(PRINTS), back: long(PRINTS), hatX: long(TILES), hatF: long(PRINTS), shoeX: long(TILES), shoeC2: "#123456", printC: "#123456", numX: long(NUMBERS) } as Outfit;
    expect(outfitText(full).length).toBeLessThanOrEqual(ROOM.outfit);
    const old: Outfit = { top: "tee", topA: "#111111", topB: "#222222", topP: "stripes", low: "shorts", lowA: "#333333", lowB: "#444444", hat: "cap", hatA: "#555555", hatB: "#666666", shoe: "#777777", shoeB: "#888888", sole: "#999999" };
    expect(readOutfit(JSON.stringify(old))).toEqual(old);
    expect(Object.keys(gearOfOutfit(old)).filter((k) => /X$|clFront|clBack|clHatF|clPrintC|clShoeC2/.test(k))).toEqual([]);
    expect(readOutfit(JSON.stringify({ ...old, topX: "nike", front: 3, printC: "red" }))).toEqual(old);
  });
});
