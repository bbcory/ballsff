import { describe, expect, it } from "vitest";
import { outfitText, readOutfit } from "@/components/park/clothes/wear";
import { BEARDS, BROWS, EYES, FACE_KEYS, FLESH, FRAMES, HAIRS, HEADS, LINES, MARKS } from "@/components/rebuild/athlete/hero-look";
import { FIGURES, FULL, NEAR } from "./people";
import { BELL, MANNY } from "./two";

const all = [...FULL, ...NEAR, ...FIGURES];
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const far = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]!));
describe("the people of the first corner", () => {
  it("four and sixteen, each with an id of their own and three words", () => {
    expect([FULL.length, NEAR.length, FIGURES.length]).toEqual([4, 4, 16]);
    for (const p of NEAR) expect(FIGURES.some((f) => f.id === p.from), p.id).toBe(true);
    expect(new Set(all.map((p) => p.id)).size).toBe(24);
    for (const p of all) expect(p.doing.split(" "), p.id).toHaveLength(3);
  });
  it("their clothes and faces are ones the player has", () => {
    for (const p of [...FULL, ...NEAR, ...[...BELL, ...MANNY].map((b) => b.p)]) {
      for (const o of [p.day, p.night]) expect(readOutfit(outfitText(o)), p.id).toEqual(o);
      if (!p.id.startsWith("two-")) expect(p.day).not.toEqual(p.night);
      const h = p.look.hero! as NonNullable<import("@/components/rebuild/athlete/hero-look").HeroLook>;
      expect(HEADS.some((x) => x.v === h.head)).toBe(true);
      expect(HAIRS.some((x) => x.v === h.hair!.style)).toBe(true);
      expect(!h.hair!.line || LINES.some((x) => x.v === h.hair!.line)).toBe(true);
      expect(BEARDS.some((x) => x.v === h.beard!.style)).toBe(true);
      expect(FRAMES.some((x) => x.v === h.frame)).toBe(true);
      expect(EYES.some((x) => x.v === h.eye), `${p.id} eye`).toBe(true);
      expect(h.brow!.style).toBeLessThan(BROWS.length);
      for (const k of Object.keys(h.face!)) expect(FACE_KEYS, p.id).toContain(k);
      for (const k of Object.keys(h.flesh ?? {})) expect(FLESH.map((x) => x.k)).toContain(k);
      for (const k of Object.keys(h.marks ?? {})) expect(MARKS.map((x) => x.k) as string[]).toContain(k);
    }
  });
  it("no two figures alike, by day or by night", () => {
    for (const night of [false, true])
      FIGURES.forEach((a, i) => FIGURES.slice(i + 1).forEach((b) => {
        const [x, y] = [a, b].map((p) => ({ head: (night && p.night.head) || p.head, shirt: night ? p.night.shirt : p.shirt }));
        // At least three things apart that are seen from across a street.
        const apart = [x!.head !== y!.head, a.pose !== b.pose, far(x!.shirt, y!.shirt) > 60, far(a.legs, b.legs) > 60, Math.abs(a.size - b.size) > 0.06, Math.abs(a.wide - b.wide) > 0.12, far(a.skin, b.skin) > 45].filter(Boolean).length;
        expect(apart, `${a.id} and ${b.id}${night ? " at night" : ""}`).toBeGreaterThanOrEqual(3);
      }));
  });
  it("colors are colors", () => {
    for (const p of FIGURES) for (const c of [p.skin, p.hair, p.shirt, p.legs, p.second, p.shoes, p.night.shirt]) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });
});
