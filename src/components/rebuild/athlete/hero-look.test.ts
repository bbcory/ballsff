import { describe, expect, it } from "vitest";
import { heroLook } from "@/lib/career/hero-look";
import type { CareerLook } from "@/lib/career/contract";
import { appearanceOf, FACE, HAIR } from "@/lib/rebuild/nba/play/appearance";
import { FACE_SLIDERS } from "@/lib/rebuild/nba/play/face-shape";
import { HERO_FILES, HERO_LEVELS, HERO_SHAPES } from "./hero-data";
import { BEARDS, beardDef, FACE_KEYS, FLESH, fleshOf, FRAMES, HAIRS, hairDef, HEADS, heroOf, weightsOf } from "./hero-look";

/** A look as careers saved it before the new players. */
const OLD: CareerLook = { skin: "#8d5524", head: "oval", face: { jaw: 0.4, nose: -0.3 }, hair: { style: "dreads", color: "#111111" }, beard: { style: "full", color: "#111111" }, shape: {}, tattoos: { armL: "a" } };

describe("the new players' looks", () => {
  it("has every hair, beard and slider an old career can hold", () => {
    for (const h of HAIR) expect(HAIRS.map((x) => x.v), h.v).toContain(h.v);
    for (const f of FACE) expect(BEARDS.map((x) => x.v), f.v).toContain(f.v);
    for (const s of FACE_SLIDERS) expect(FACE_KEYS, s.k).toContain(s.k);
  });
  it("opens an old career as the same man", () => {
    const l = heroOf({ ...appearanceOf({ id: "me", ht: 78, wt: 210 }), hero: heroLook(OLD) }, 5);
    expect(l.hair.style).toBe("dreads");
    expect(l.beard.style).toBe("full");
    expect(l.ink).toEqual({ armL: "a" });
    expect(weightsOf(l.head, l.face)).toEqual({ "jaw+": 0.4, "nose-": 0.3 });
  });
  it("falls back to something wearable when a pick is unknown", () => {
    expect(hairDef("no such hair").v).toBe("short");
    expect(beardDef("").v).toBe("none");
    expect(weightsOf("no such head", undefined)).toEqual({});
  });
  it("only asks for shapes that are in the files", () => {
    const known = new Set<string>(HERO_SHAPES);
    for (const h of HEADS) for (const end of [-1, 1]) for (const k of Object.keys(weightsOf(h.v, Object.fromEntries(FACE_KEYS.map((s) => [s, end]))))) expect(known.has(k), `${h.v}: ${k}`).toBe(true);
    for (const f of FRAMES) for (const size of [-1, 0, 1.4]) for (const end of [-1, 1]) for (const [k, v] of Object.entries(fleshOf({ frame: f.v, flesh: Object.fromEntries(FLESH.map((s) => [s.k, end])) }, size, 9, true).w)) {
      expect(known.has(k), `${f.v}: ${k}`).toBe(true);
      expect(Number.isFinite(v)).toBe(true);
    }
    expect(HERO_LEVELS).toHaveLength(3);
    for (const k of ["man0", "man1", "man2", "skin", "skin1k", "relief", "relief1k", "brows", "ink", "locks", "cards"]) expect(Object.keys(HERO_FILES)).toContain(k);
  });
});
