import { existsSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ARCADE_LEVELS } from "@/components/rebuild/athlete/arcade-data";
import { street } from "@/components/rebuild/athlete/arcade";
import { STREET_FILES, STREET_LEVELS } from "./street-data";
import { SQUAD_NOW } from "./park-outfits";
import { READY_FITS } from "./ready-fits";
import { FOOTBALL_OUTFITS } from "./football-outfits";
import { TEAM_OUTFITS } from "./team-outfits";
import { dressGame, gearForGame, gearOfOutfit, loadStreet, type Outfit, needsOf, outfitText, paintFor, PATTERNS, PIECES, piecesOf, readOutfit, withPaint } from "./wear";

const fit: Outfit = { top: "hoodie", topA: "#111111", topB: "#222222", topP: "block", low: "joggers", lowA: "#111111", lowB: "#222222", hat: "cap", hatA: "#111111", hatB: "#222222", shoe: "#111111", shoeB: "#222222", sole: "#333333" };

describe("everyday clothes", () => {
  it("never loads anything, or touches a player, with the arcade look off", async () => {
    const get = vi.spyOn(globalThis, "fetch");
    await loadStreet(1);
    expect(get).not.toHaveBeenCalled();
    expect(street.wear).toBeUndefined();
    get.mockRestore();
  });
  it("has a file for every size of player, small enough for a phone", () => {
    STREET_FILES.forEach((files, i) => {
      expect(Object.keys(files).sort()).toEqual([...PIECES].sort());
      for (const f of Object.values(files)) {
        const at = `public/rebuild-data/arcade/${f}`;
        expect(existsSync(at)).toBe(true);
        expect(statSync(at).size).toBeLessThan([320_000, 130_000, 45_000][i]!);
      }
      // What one man at the most has on.
      const on = (o: Outfit) => piecesOf(o).reduce((n, k) => n + statSync(`public/rebuild-data/arcade/${files[k]}`).size, 0);
      expect(on({ ...fit, chain: "gold" })).toBeLessThan([620_000, 260_000, 85_000][i]!);
    });
  });
  it("weighs less than the uniform and the skin it covers", () => {
    STREET_LEVELS.forEach((l, i) => {
      const him = ARCADE_LEVELS[i]!;
      const uniform = ["jersey", "shorts", "band", "sock"].reduce((n, k) => n + him[k]!.t, 0);
      const on = Math.max(l["hoodie"]!.t + l["joggers"]!.t, l["tee"]!.t + l["shorts"]!.t);
      // (His arms and legs under it, about a third of his skin, are left out.)
      expect(on).toBeLessThan(uniform + him["skin"]!.t * 0.33);
    });
  });
  it("plays in a plain uniform when the clothes haven't come", () => {
    expect(gearForGame(fit)).toEqual({});
    expect(gearForGame(undefined)).toEqual({});
  });
  it("dresses only the game it was asked for, and gives it back", () => {
    const a = dressGame({ you: SQUAD_NOW["you"] });
    a.on();
    // (Nothing is loaded here: a plain uniform.)
    expect(street.of?.("you")).toEqual({});
    expect(street.of?.("somebody else")).toBeUndefined();
    const b = dressGame({});
    b.on();
    a.off();
    expect(street.of).toBeDefined();
    b.off();
    expect(street.of).toBeUndefined();
  });
  it("paints only what somebody has on: the rest isn't in the text", () => {
    const all = paintFor("all");
    expect(paintFor([]).body).not.toMatch(/\bkind == \d/);
    for (const o of [...READY_FITS.map((f) => f.outfit), ...Object.values(TEAM_OUTFITS).flat(), ...Object.values(FOOTBALL_OUTFITS).flat()]) {
      const needs = needsOf(gearOfOutfit(o));
      const p = paintFor(needs);
      expect(p.head + p.body).not.toMatch(/USE_|undefined|NaN/);
      // Every garment he has on is in it, no other one is, and the same men always give the same text.
      const kinds = new Set([...p.body.matchAll(/\bkind == (\d+)/g)].map((m) => `k${m[1]}`));
      expect([...kinds].sort()).toEqual(needs.filter((k) => k[0] === "k").sort());
      expect(paintFor([...needs].reverse())).toBe(p);
      // (The same places in it, only switched off: nothing else may differ.)
      const plain = (t: string) => t.replace(/\b(kind|topP|numX|f) == \d+|\bhatSeam == -?\d\.0|\btrue\b|\bfalse\b/g, "#");
      expect(plain(p.body)).toBe(plain(all.body));
      expect(plain(p.head)).toBe(plain(all.head));
    }
  });
  it("gives men on one stage one paint, and takes it back", () => {
    const seam = street as { paint?: { key: string } | undefined };
    const [a, b] = [READY_FITS[1]!.outfit, READY_FITS[2]!.outfit];
    const key = withPaint([a, b, undefined], () => seam.paint?.key);
    expect(key).toBe(paintFor([a, b].flatMap((o) => needsOf(gearOfOutfit(o)))).key);
    expect(withPaint([], () => seam.paint)).toBeUndefined();
    expect(withPaint("all", () => seam.paint?.key)).toMatch(/all$/);
    expect(seam.paint).toBeUndefined();
  });
  it("carries the small things too, and loads shoes of his own", () => {
    const o: Outfit = { ...fit, hat: "none", shoes: "runner", band: "wide", bandC: "#ff0000", glasses: "shades" };
    expect(readOutfit(outfitText(o))).toEqual(o);
    expect(piecesOf(o)).toContain("runner");
    expect(gearOfOutfit(o)["band"]).toBe("wide");
    expect(gearOfOutfit(fit)["band"]).toBe("none");
  });
  it("takes an outfit from another phone only if it knows all of it", () => {
    const mine = SQUAD_NOW["you"]!;
    expect(readOutfit(outfitText(mine))).toEqual(mine);
    expect(outfitText(mine).length).toBeLessThan(600);
    for (const bad of [undefined, "", "{", "null", "[]", "7", "x".repeat(601), JSON.stringify({ ...mine, top: "cape" }), JSON.stringify({ ...mine, topA: "red" }), JSON.stringify({ ...mine, topA: undefined })]) expect(readOutfit(bad)).toBeUndefined();
    expect(readOutfit(JSON.stringify({ ...mine, chain: "huge", secret: 1 }))).toEqual({ ...mine, chain: undefined });
  });
  it("travels as gear", () => {
    const g = gearOfOutfit(fit);
    expect(g["clTop"]).toBe("hoodie");
    expect(PATTERNS).toContain(g["clTopP"]);
    for (const v of Object.values(g)) expect(typeof v).toBe("string");
  });
});
