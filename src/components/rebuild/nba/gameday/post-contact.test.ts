import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterAll, describe, expect, it, vi } from "vitest";
import { armIn, lean, leanOn, POST_GAP, TOUCH, type Posed } from "./post-contact";

const rim = { x: 0, z: -1 };
const after = (held: { x: number; z: number }, other: { x: number; z: number }) => {
  const by = leanOn(held, other, rim)!;
  return Math.hypot(other.x + by.x - held.x, other.z + by.z - held.z);
};

describe("two bodies leaning on each other", () => {
  it("draws the second man back to chest, whether the game has him inside the first or a step off", () => {
    for (const other of [{ x: 0.3, z: 0.4 }, { x: 3, z: 1 }, { x: -1.9, z: 0 }]) expect(after({ x: 0, z: 0 }, other)).toBeCloseTo(POST_GAP);
  });
  it("has a side to go to when they are in one spot", () => {
    expect(after({ x: 2, z: 3 }, { x: 2, z: 3 })).toBeCloseTo(POST_GAP);
  });
  it("leaves a man who is nowhere near", () => {
    expect(leanOn({ x: 0, z: 0 }, { x: 8, z: 0 }, rim)).toBeNull();
  });
});

describe("on the post poses", () => {
  afterAll(() => vi.unstubAllGlobals());
  it("has no arm in the other man, and leaves the feet and the ball hand", async () => {
    const store = { getItem: (k: string) => (k === "bb-arcade" ? "1" : null), setItem: () => undefined };
    vi.stubGlobal("localStorage", store);
    vi.stubGlobal("window", { location: { search: "?arcade=1", href: "http://x/" }, localStorage: store });
    vi.stubGlobal("location", { search: "?arcade=1", href: "http://x/" });
    vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${String(u).replace(/^https?:\/\/[^/]+/, "")}`)));
    const { Athlete, Drive, loadAthletes, BI } = await import("@/components/rebuild/athlete/athlete");
    const { want } = await import("@/components/rebuild/athlete/packs");
    await loadAthletes("nba");
    expect(await want("nba-post")).toBe(true);
    const H = 6.75;
    const men = [new Athlete(H, undefined, "arcade", true), new Athlete(H, undefined, "arcade", true)] as const;
    const posed = men.map((m) => ({ bones: m.bones, H })) as unknown as [Posed, Posed];
    const pose = (m: 0 | 1, id: string, u: number) => {
      men[m].root.position.set(0, 0, 0);
      const a = men[m];
      a.play(id as never, 1, { hold: true, in: 0.001 });
      a.seek(u);
      a.move({ dt: 0.5, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, hoops: true, snap: true, clock: 0, seed: 0 } as never);
      a.finish(new Drive(), 1, true);
      a.root.updateMatrixWorld(true);
    };
    const kept = () => [[0, BI.footp], [0, BI.footn], [0, BI.handn], [1, BI.footp], [1, BI.footn]].map(([m, b]) => men[m!]!.bones[b!]!.getWorldPosition(new THREE.Vector3()));
    let before = 0;
    let after = 0;
    for (const [x, y] of [["ps_set", "ps_lean"], ["ps_back", "ps_ride"], ["ps_bump", "ps_give"]] as const)
      for (let k = 0; k <= 10; k++) {
        pose(0, x, k / 10);
        pose(1, y, k / 10);
        men[1].root.position.set(0, 0, -POST_GAP);
        men[1].root.updateMatrixWorld(true);
        const was = kept();
        const worst = () => Math.max(armIn(posed[0], 0, posed[1]), armIn(posed[1], 0, posed[0]), armIn(posed[1], 1, posed[0]));
        before = Math.max(before, worst());
        lean(posed[0], posed[1], 1);
        after = Math.max(after, worst());
        kept().forEach((v, i) => expect(v.distanceTo(was[i]!)).toBeLessThan(1e-6));
      }
    // Box out: each of the game's box-out stances with a man on his back going up for it.
    let boxed = 0;
    for (const x of ["h_box", "h_wedge", "h_seat", "h_wide", "h_hip"])
      for (const y of ["h_up", "h_tall", "ps_lean"]) {
        pose(0, x, 0.3);
        pose(1, y, 0.3);
        men[1].root.position.set(0, 0, -POST_GAP);
        men[1].root.updateMatrixWorld(true);
        lean(posed[0], posed[1], null);
        for (const [a, s] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
          const d = armIn(posed[a], s, posed[1 - a]!);
          if (d > 0.13) console.log("LEFT", x, y, a, s, d.toFixed(2));
          boxed = Math.max(boxed, d);
        }
      }
    console.log("box out, arm in the other man after", boxed.toFixed(2));
    expect(boxed).toBeLessThan(TOUCH + 0.05);
    console.log("arm in the other man, feet: before", before.toFixed(2), "after", after.toFixed(2));
    expect(before).toBeGreaterThan(0.3);
    expect(after).toBeLessThan(TOUCH + 0.05);
  }, 120_000);
});
