import { describe, expect, it } from "vitest";
import { type Outfit, SHOES, readOutfit, outfitText } from "@/components/park/clothes/wear";
import { BOX, COLS, DOES, PAIRS, WALL_Z, boxAt, doing, feet, footTurn, hop, standOf, tapped } from "./shoe-wall";

const own: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low" };
/** Where a place in the room is on a screen `w` by `h`. (The camera looks almost straight ahead; the little it looks down is in it.) */
const onScreen = (x: number, y: number, z: number, w: number, h: number): [number, number] => {
  const s = standOf(w / h), dz = s.from[2] - z, down = Math.atan2(s.from[1] - s.to[1], s.from[2] - s.to[2]);
  const f = h / 2 / Math.tan((s.fov * Math.PI) / 360), dy = y - s.from[1], far = dz * Math.cos(down) - dy * Math.sin(down);
  return [w / 2 + ((x - s.from[0]) / far) * f, h / 2 - ((dy * Math.cos(down) + dz * Math.sin(down)) / far) * f];
};
const PHONES = [[390, 844], [375, 667], [360, 640], [844, 390], [667, 375], [932, 430]] as const;

describe("THE SHOE WALL", () => {
  it("has twelve pairs, no two alike, each one there is a shape for", () => {
    expect(PAIRS).toHaveLength(12);
    expect(new Set(PAIRS.map((p) => p.name)).size).toBe(12);
    expect(new Set(PAIRS.map((p) => JSON.stringify(p.set))).size).toBe(12);
    for (const p of PAIRS) expect(SHOES).toContain(p.set.shoes);
  });
  it("shows no mark on the side of any pair, and no white toe on a high top: those are other people's", () => {
    for (const p of PAIRS) expect(p.set.shoeB).toBe(p.set.shoe);
    for (const p of PAIRS.filter((x) => x.set.shoes === "hightop")) expect(p.set.sole).not.toMatch(/^#f/);
    // (Two halves in two colors leave the slant of a low shoe standing on one of them.)
    for (const x of ["checks", "half", "dip"]) expect(PAIRS.map((p) => p.set.shoeX)).not.toContain(x);
  });
  it("is kept with his outfit like any other shoes", () => {
    PAIRS.forEach((p, i) => expect(readOutfit(outfitText(feet(own, i)))).toMatchObject({ shoes: p.set.shoes, shoe: p.set.shoe, sole: p.set.sole }));
  });
  it("puts a pair on with one tap, another with the next, and gives back his own with a second tap", () => {
    expect(tapped(null, 3)).toBe(3);
    expect(tapped(3, 7)).toBe(7);
    expect(tapped(7, 7)).toBeNull();
    expect(feet(own, null)).toBe(own);
    const o = feet(own, 0);
    expect([o.top, o.low, o.number]).toEqual([own.top, own.low, own.number]);
    expect(o.shoes).toBe("hightop");
  });
  it.each(PHONES)("has every box whole in the picture and big enough for a thumb, on %i by %i", (w, h) => {
    const s = standOf(w / h);
    PAIRS.forEach((_, i) => {
      const [x, y] = boxAt(i, s);
      const [l, b] = onScreen(x - BOX.wide / 2, y - BOX.tall / 2, WALL_Z, w, h), [r, t] = onScreen(x + BOX.wide / 2, y + BOX.tall / 2, WALL_Z, w, h);
      expect(l).toBeGreaterThan(0);
      expect(r).toBeLessThan(w);
      // (A tall phone has its camera up there.)
      expect(t).toBeGreaterThan(h > w * 2 ? 47 : 4);
      expect(b).toBeLessThan(h);
      expect(Math.min(r - l, b - t)).toBeGreaterThanOrEqual(44);
    });
  });
  it.each(PHONES)("shows his feet whole and keeps him off the boxes, on %i by %i", (w, h) => {
    const s = standOf(w / h);
    expect(onScreen(s.youX, -0.1, 1.2, w, h)[1]).toBeLessThan(h);
    const [head, side] = [onScreen(s.youX, 6.6, 0, w, h)[1], onScreen(s.youX + 1.5, 4, 0.5, w, h)[0]];
    const [x, y] = boxAt(PAIRS.length - COLS, s);
    const [left, low] = onScreen(x - BOX.wide / 2, y - BOX.tall / 2, WALL_Z, w, h);
    expect(h > w ? head >= low : side <= left).toBe(true);
  });
  it("turns a foot, gets up, bounces once and sits down again; already up, he only bounces", () => {
    const all = (up: boolean) => [...new Set(Array.from({ length: 600 }, (_, i) => doing(i / 100, up)))];
    expect(all(false)).toEqual(["turn", "up", "bounce", "stand", "sit"]);
    expect(all(true)).toEqual(["bounce", "stand", "sit"]);
    expect([hop(0), hop(1), footTurn(0), footTurn(1), footTurn(0.5)]).toEqual([0, 0, 0, 0, 1]);
    expect(hop(0.5)).toBeGreaterThan(0.3);
    expect(DOES.turn).toBeLessThan(1);
  });
});
