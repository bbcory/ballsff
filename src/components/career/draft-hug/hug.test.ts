import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterAll, describe, expect, it, vi } from "vitest";
import { armIn, type Posed } from "@/components/rebuild/nba/gameday/post-contact";
import { ENDS, HOLDS, at, inside, type Person } from "./hug";

describe("the hug's timing", () => {
  it("hears his name, cuts to the hug at about a second, and is over in 4 to 6 seconds", () => {
    expect(at(0)).toMatchObject({ hears: 0, smiles: 0 });
    expect(at(HOLDS)).toMatchObject({ hears: 1, smiles: 1, joy: 0 });
    expect(HOLDS).toBeLessThanOrEqual(1.2);
    expect(ENDS).toBeGreaterThanOrEqual(4);
    expect(ENDS).toBeLessThanOrEqual(6);
  });
});

describe("two real bodies", () => {
  afterAll(() => vi.unstubAllGlobals());
  it("hold each other with no arm through either, at any sizes", async () => {
    const store = { getItem: (k: string) => (k === "bb-arcade" ? "1" : null), setItem: () => undefined };
    vi.stubGlobal("localStorage", store);
    vi.stubGlobal("window", { location: { search: "?arcade=1", href: "http://x/" }, localStorage: store });
    vi.stubGlobal("location", { search: "?arcade=1", href: "http://x/" });
    vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${String(u).replace(/^https?:\/\/[^/]+/, "")}`)));
    const { Athlete, loadAthletes, BI } = await import("@/components/rebuild/athlete/athlete");
    const { want } = await import("@/components/rebuild/athlete/packs");
    const { pose, ready } = await import("./hug");
    await loadAthletes("nba");
    expect(await want("nba-talk")).toBe(true);
    const man = (inches: number): Person => {
      const H = inches / 12;
      const ath = new Athlete(H, undefined, "arcade", true);
      const group = new THREE.Group();
      group.add(ath.root);
      return { at: group, ath, face: null, H };
    };
    const worst: number[][] = [];
    // [him, his parent] in inches: a 7'1 center with a 6'0 parent; a small guard with Mom; alike; a short man with a tall Dad.
    for (const [son, parent] of [[85, 72], [78, 76], [68, 74]] as const) {
      const him = man(son), them = man(parent);
      ready(him);
      ready(them);
      let arms = 0, trunk = -9, moved = 0;
      const p = (m: Person): Posed => ({ bones: m.ath.bones, H: m.H });
      // The hands where they were put at the cut, against where they are at every later moment (in his own frame).
      const hands = () => [him, them].flatMap((m) => [0, 1].map((h) => m.at.worldToLocal(m.ath.palm(h as 0 | 1, new THREE.Vector3()))));
      let first: THREE.Vector3[] | null = null;
      for (let t = HOLDS; t < ENDS; t += 0.25) {
        pose(him, them, t);
        arms = Math.max(arms, armIn(p(him), 0, p(them)), armIn(p(him), 1, p(them)), armIn(p(them), 0, p(him)), armIn(p(them), 1, p(him)));
        trunk = Math.max(trunk, inside(him, them));
        const now = hands();
        first ??= now;
        moved = Math.max(moved, ...now.map((v, i) => v.distanceTo(first![i]!)));
      }
      console.log(son, parent, "arm in", arms.toFixed(2), "trunk in", trunk.toFixed(2), "hands moved", moved.toFixed(3));
      worst.push([arms, trunk, moved]);
    }
    for (const [arms, trunk, moved] of worst) {
      expect(arms).toBeLessThan(0.2);
      expect(trunk).toBeLessThan(0.16);
      // One pose, held: only a breath and a small squeeze.
      expect(moved).toBeLessThan(0.08);
    }
  }, 200_000);
});
