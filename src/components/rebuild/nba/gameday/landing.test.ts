import { describe, expect, it } from "vitest";
import type { Ent } from "@/lib/rebuild/nba/play/sim";
import { Landing } from "./landing";

const man = (more: object) => ({ x: 25, y: 6, vx: 0, vy: 14, z: 0, jump: 0, since: 3, caught: 9, stun: 0, react: 0, hands: 4, act: "idle", shot: null, ...more }) as unknown as Ent;
describe("after the last basket", () => {
  it("brings everybody down smoothly, and leaves the game's own men alone", () => {
    const ents = [man({ z: 5, act: "shoot", shot: { t: 40, lift: 14, ideal: 40, rel: 40, kind: "dunk" } }), man({ z: 2, jump: 14 }), man({ z: 0.7 }), man({})];
    const was = JSON.stringify(ents);
    const l = new Landing(ents);
    let z = l.men.map((e) => e.z);
    for (let f = 0; f < 90; f++) {
      l.step(1 / 60);
      l.men.forEach((e, i) => expect(z[i]! - e.z).toBeLessThan(0.6));
      z = l.men.map((e) => e.z);
    }
    expect(z).toEqual([0, 0, 0, 0]);
    expect(l.men.map((e) => [e.shot, e.jump, e.vy])).toEqual([[null, 0, 0], [null, 0, 0], [null, 0, 0], [null, 0, 0]]);
    expect(JSON.stringify(ents)).toBe(was);
  });
});
