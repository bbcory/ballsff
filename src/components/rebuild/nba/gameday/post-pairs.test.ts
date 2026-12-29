import { describe, expect, it } from "vitest";
import { POST_GAP } from "./post-contact";
import { PostPairs, postPairs, type Leaner } from "./post-pairs";
import type { Ent } from "@/lib/rebuild/nba/play/sim";

const man = (side: number, x: number, y: number, stance?: string) => ({ side, x, y, stance }) as unknown as Ent;
const rigs = (n: number): Leaner[] => Array.from({ length: n }, () => ({ aside: { x: 0, z: 0 }, posed: null, facing: null }));
const at = (e: Ent) => ({ x: e.x, z: e.y });

describe("who is leaning on whom", () => {
  it("pairs a man backing down with the one being backed down, not just the nearest", () => {
    expect(postPairs([man(0, 0, 0, "back"), man(1, 0.5, 0), man(1, 2, 0, "backed")])).toEqual([[0, 2]]);
  });
  it("gives a seal the nearest opponent and a box out the man boxed, and nobody to anyone else", () => {
    expect(postPairs([man(0, 0, 0, "seal"), man(0, 0.2, 0), man(1, 3, 0), man(1, 1, 0)])).toEqual([[0, 3]]);
    expect(postPairs([man(1, 0, 0, "boxout"), man(0, 2, 0, "boxed"), man(0, 1, 0)])).toEqual([[0, 1]]);
    expect(postPairs([man(0, 0, 0), man(1, 1, 0)])).toEqual([]);
  });
  it("turns both the same way, away from the man behind, and lets go after", () => {
    const post = new PostPairs();
    const r = rigs(2);
    post.place([man(0, 0, 0, "back"), man(1, 0, -3, "backed")], r, at, { x: 0, z: -20 }, 1 / 30, true);
    expect(r[0]!.facing).toBeCloseTo(0);
    expect(r[1]!.facing).toBeCloseTo(0);
    post.place([man(0, 0, 0), man(1, 0, -3)], r, at, { x: 0, z: -20 }, 1 / 30, false);
    expect(r[0]!.facing).toBeNull();
  });
  it("brings the second man to the first one's back over a few frames, and lets him go again", () => {
    const post = new PostPairs();
    const ents = [man(0, 0, 0, "back"), man(1, 0, -3.5, "backed")];
    const gap = (r: Leaner[]) => Math.abs(ents[1]!.y + r[1]!.aside.z);
    const step = (snap = false) => {
      const r = rigs(2);
      post.place(ents, r, at, { x: 0, z: -20 }, 1 / 30, snap);
      return gap(r);
    };
    const first = step();
    expect(first).toBeGreaterThan(POST_GAP + 0.5);
    for (let n = 0; n < 30; n++) step();
    expect(step()).toBeCloseTo(POST_GAP, 1);
    ents[0] = man(0, 0, 0);
    expect(step()).toBeLessThan(3.4);
    for (let n = 0; n < 30; n++) step();
    expect(step()).toBeCloseTo(3.5, 1);
  });
});
