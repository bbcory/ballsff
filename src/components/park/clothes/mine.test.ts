import { beforeEach, describe, expect, it } from "vitest";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { gymSides } from "@/lib/park/game/squad";
import { apart, CLOSE, fitName, gameOutfits, gymOutfits, keepFit, keepOutfit, myFits, myOutfit, sameOutfit, sideOutfits } from "./mine";
import { SQUAD_NOW } from "./park-outfits";
import type { Outfit } from "./wear";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { window?: unknown }).window = { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } };
});
const start = SQUAD_NOW["you"]!;
describe("what you wear", () => {
  it("starts with something, and remembers what you picked", () => {
    expect(myOutfit()).toEqual(start);
    const mine: Outfit = { ...start, top: "hoodie", topA: "#2f6b4f", glasses: "shades" };
    keepOutfit(mine);
    expect(myOutfit()).toEqual(mine);
  });
  it("shrugs at anything else it finds there", () => {
    store.set("bb-park-outfit", '{"top":"cape"}');
    expect(myOutfit()).toEqual(start);
  });
  it("puts three outfits away under names, and what he wears stays what it was", () => {
    expect(myFits()).toEqual([null, null, null]);
    const a: Outfit = { ...start, top: "hoodie" };
    keepFit(1, { name: "  Friday   night ", outfit: a });
    expect(myFits()).toEqual([null, { name: "Friday night", outfit: a }, null]);
    keepFit(1, { name: "", outfit: start });
    keepFit(0, { name: "x".repeat(40), outfit: a });
    expect(myFits().map((f) => f?.name ?? null)).toEqual(["x".repeat(16), "Fit 2", null]);
    expect(myOutfit()).toEqual(start);
    keepFit(0, null);
    expect(myFits()[0]).toBeNull();
    expect(fitName("\u{1F3C0}".repeat(20), 0)).toBe("\u{1F3C0}".repeat(16));
  });
  it("leaves a place empty when what is kept there is no outfit", () => {
    for (const bad of ["nonsense", "{}", "[1, null, 3, 4]", '[{"name":"A"},{"name":"B","outfit":"{\\"top\\":\\"cape\\"}"},{"outfit":7}]']) {
      store.set("bb-park-fits", bad);
      expect(myFits(), bad).toEqual([null, null, null]);
    }
  });
  it("knows the same clothes again in another order", () => {
    const turned = Object.fromEntries(Object.entries(start).reverse()) as unknown as Outfit;
    expect(sameOutfit(start, turned)).toBe(true);
    expect(sameOutfit(start, { ...start, topA: "#2f6b4f" })).toBe(false);
  });
  it("dresses you, your side in your color, and all three of theirs", () => {
    const o = gameOutfits("rattlers", { ...start, topA: "#2f6b4f" }, "career-7");
    expect(o["career-7"]!.topA).toBe("#2f6b4f");
    expect([o["mate1"]!.topA, o["mate2"]!.topA]).toEqual(["#2f6b4f", "#2f6b4f"]);
    expect(Object.keys(o)).toHaveLength(6);
  });
  it("puts each side in one color when people play each other", () => {
    const pick = ["#1d4ed8", "#1f2a5c", "#f4f4f2", "#c22f2f", "#8b92a3"];
    for (const x of pick) for (const y of pick) for (const second of pick) {
      const o = sideOutfits([{ id: "a", outfit: { ...start, topP: "slash", topA: x, topB: second } }, { id: "b", outfit: { ...start, topA: "#f0b429" } }, { id: "c" }], [{ id: "d", outfit: { ...start, topA: y, topB: second } }, { id: "e" }, { id: "f" }]);
      expect(o["a"]!.topA).toBe(x);
      expect(new Set(["a", "b", "c"].map((i) => o[i]!.topA)).size).toBe(1);
      expect(new Set(["d", "e", "f"].map((i) => o[i]!.topA)).size).toBe(1);
      expect(apart(o["a"]!.topA, o["d"]!.topA), `${x} and ${y}`).toBeGreaterThanOrEqual(CLOSE);
      for (const v of Object.values(o)) expect(apart(v.topA, v.topB)).toBeGreaterThanOrEqual(CLOSE);
      // Nobody's chest is half another color, and nobody's jacket has the other side's sleeves.
      for (const v of Object.values(o)) expect(["plain", "stripes"]).toContain(v.topP);
      for (const [i, foe] of [["a", "d"], ["b", "d"], ["c", "d"], ["d", "a"], ["e", "a"], ["f", "a"]] as const) expect(apart(o[i]!.topB, o[foe]!.topA), `${x}, ${y}, ${second}`).toBeGreaterThanOrEqual(CLOSE);
    }
    expect(Object.keys(sideOutfits([{ id: "a" }], [{ id: "d" }]))).toEqual(["a", "d"]);
  });
  it("dresses the Old Gym's ten, whoever they are, in two colors", () => {
    for (let seed = 0; seed < 12; seed++) {
      const { squad, them } = gymSides(null, [], seed, PARK_TEAMS);
      const mine: Outfit = { ...start, topA: seed % 2 ? "#c22f2f" : "#2f8f5b" };
      const o = gymOutfits(squad, them, mine);
      expect(Object.keys(o).sort()).toEqual([...squad, ...them].map((p) => p.id).sort());
      expect(o["you"]).toEqual(mine);
      expect(new Set(squad.map((p) => o[p.id]!.topA))).toEqual(new Set([mine.topA]));
      // (Halves and patches would show the second color as much as the side's own.)
      for (const p of [...squad, ...them]) if (p.id !== "you") expect(["plain", "stripes"]).toContain(o[p.id]!.topP);
      const theirs = new Set(them.map((p) => o[p.id]!.topA));
      expect(theirs.size).toBe(1);
      expect(apart([...theirs][0]!, mine.topA)).toBeGreaterThanOrEqual(CLOSE);
    }
  });
  it("never has both sides in one color, whatever you pick", () => {
    for (const c of ["#1d4ed8", "#c22f2f", "#f0b429", "#2f6b4f", "#e9e5da", "#1c1f27", "#6d4bb8", "#e07a2c", "#cf4b7a", "#7a8296", "#7fc4e8", "#8a5a3a"])
      for (const t of PARK_TEAMS) {
        const o = gameOutfits(t.id, { ...start, topA: c });
        for (const p of t.players) expect(apart(o[p.id]!.topA, c), `${c} against ${t.name}`).toBeGreaterThan(CLOSE * 0.8);
        // And a pattern or a number still shows on your teammates.
        for (const m of ["mate1", "mate2"]) expect(apart(o[m]!.topA, o[m]!.topB)).toBeGreaterThan(80);
      }
  });
});
