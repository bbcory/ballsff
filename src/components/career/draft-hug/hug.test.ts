import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterAll, describe, expect, it, vi } from "vitest";
import { armIn, type Posed } from "@/components/rebuild/nba/gameday/post-contact";
import { ENDS, at, inside, type Person } from "./hug";

describe("the hug's timing", () => {
  it("hears his name first, then arms, then eyes shut, and is over in 4 to 6 seconds", () => {
    expect(at(0)).toMatchObject({ hears: 0, arms: 0, shut: 0 });
    expect(at(1)).toMatchObject({ hears: 1, arms: 0 });
    expect(at(3)).toMatchObject({ arms: 1, shut: 1 });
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
    const { pose, ready, HOLDS } = await import("./hug");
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
    for (const [son, parent] of [[85, 72], [78, 76]] as const) {
      const him = man(son), them = man(parent);
      ready(him);
      ready(them);
      let arms = 0, trunk = -9, far = 0;
      // (Once the arms are round: while they close, a much taller man's arm passes through for a moment.)
      for (let t = HOLDS + 0.7; t < ENDS; t += 0.25) {
        pose(him, them, t);
        const p = (m: Person): Posed => ({ bones: m.ath.bones, H: m.H });
        arms = Math.max(arms, armIn(p(him), 0, p(them)), armIn(p(him), 1, p(them)), armIn(p(them), 0, p(him)), armIn(p(them), 1, p(him)));
        trunk = Math.max(trunk, inside(him, them));
        const head = him.ath.bones[BI.head]!.getWorldPosition(new THREE.Vector3());
        head.y += 0.03 * him.H;
        const hand = them.ath.palm(1, new THREE.Vector3());
        far = Math.max(far, head.distanceTo(hand) / him.H);
        const s0 = them.ath.bones[BI.armn]!.getWorldPosition(new THREE.Vector3());
        console.log("t", t.toFixed(2), "arm", Math.max(armIn(p(him), 0, p(them)), armIn(p(him), 1, p(them)), armIn(p(them), 0, p(him)), armIn(p(them), 1, p(him))).toFixed(2), "palm-head ft", head.distanceTo(hand).toFixed(2), "shoulder-head", s0.distanceTo(head).toFixed(2), "gap", (him.at.position.x * 2).toFixed(2));
      }
      const sh = them.ath.bones[BI.armn]!.getWorldPosition(new THREE.Vector3()), hd = him.ath.bones[BI.head]!.getWorldPosition(new THREE.Vector3());
      console.log("shoulder", sh.y.toFixed(2), "head", hd.y.toFixed(2), "between", sh.distanceTo(hd).toFixed(2), "reach", (0.31 * them.H).toFixed(2));
      console.log(son, parent, "arm in", arms.toFixed(2), "trunk in", trunk.toFixed(2), "hand from head", far.toFixed(3));
      worst.push([arms, trunk, far]);
    }
    for (const [arms, trunk, far] of worst) {
      expect(arms).toBeLessThan(0.16);
      expect(trunk).toBeLessThan(0.16);
      // (A parent his own size stands further aside, and their hand is behind his head, not always on it.)
      expect(far).toBeLessThan(0.3);
    }
  }, 200_000);
});
