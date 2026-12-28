import { readFileSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";

/** His feet, whatever the thumb asks: down is down. [seconds, feet a second, which way (radians)] */
const WALKS: Record<string, [number, number, number][]> = {
  "a walk and a stop": [[0.8, 0, 0], [2, 6, 0], [1, 0, 0]],
  "a run and a stop": [[0.8, 0, 0], [2, 17, 0], [1, 0, 0]],
  "round and round on the spot": [[0.8, 0, 0], [1, 0, 1.6], [1, 0, 3.1], [1, 0, -1.6]],
  "a run and back again": [[0.8, 0, 0], [1.2, 17, 0], [1.5, 17, 3.1], [0.6, 0, 3.1]],
  "from one side to the other": [[0.6, 0, 0], [0.8, 17, 0.8], [0.8, 17, -0.8], [0.8, 17, 0.8], [0.6, 0, 0.8]],
};
let go: (play: [number, number, number][], hz: number) => { slid: number; worst: number; far: number; drop: number; arm: number };
beforeAll(async () => {
  const store = { getItem: (k: string) => (k === "bb-arcade" ? "1" : null), setItem: () => undefined };
  vi.stubGlobal("localStorage", store);
  vi.stubGlobal("window", { location: { search: "?arcade=1", href: "http://x/" }, localStorage: store });
  vi.stubGlobal("location", { search: "?arcade=1", href: "http://x/" });
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${String(u).replace(/^https?:\/\/[^/]+/, "")}`)));
  const { Athlete, BI, loadAthletes } = await import("@/components/rebuild/athlete/athlete");
  const { Body } = await import("./you-body");
  await loadAthletes("nba");
  go = (play, hz) => {
    const a = new Athlete(6.5, undefined, "arcade", true);
    const b = new Body(a);
    const dt = 1 / hz;
    let [x, z, h, v, n, slid, worst, far, drop, arm] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const was: (THREE.Vector3 | null)[] = [null, null];
    const late: number[][] = [[], []];
    const arms = [new THREE.Quaternion(), new THREE.Quaternion()];
    let hip = 0;
    for (const [secs, want, way] of play)
      for (let k = 0; k < secs * hz; k++, n++) {
        v += Math.max((-17 / 0.2) * dt, Math.min((17 / 0.25) * dt, want - v));
        const t = Math.atan2(Math.sin(way - h), Math.cos(way - h));
        const most = (v > 7 ? 11 : 7) * dt;
        h += Math.max(-most, Math.min(most, t * 0.25));
        x += Math.sin(h) * v * dt;
        z += Math.cos(h) * v * dt;
        far += v * dt;
        a.root.position.set(x, 0, z);
        a.root.rotation.y = h;
        b.step(dt, v);
        a.root.updateMatrixWorld(true);
        const y = a.bones[BI.hips]!.getWorldPosition(new THREE.Vector3()).y;
        if (n > 0.3 * hz) drop = Math.max(drop, Math.abs(y - hip));
        hip = y;
        [BI.armp, BI.armn].forEach((i, s) => {
          if (n > 0.3 * hz) arm = Math.max(arm, arms[s]!.angleTo(a.bones[i]!.quaternion) / dt);
          arms[s]!.copy(a.bones[i]!.quaternion);
        });
        [BI.footp, BI.footn].forEach((f, s) => {
          const toe = a.bones[f + 1]!.getWorldPosition(new THREE.Vector3());
          const down = n > 0.4 * hz && toe.y < 0.12;
          // (The two pictures in which it leaves the ground it is on its way already.)
          if (down && was[s]) late[s]!.push(Math.hypot(toe.x - was[s]!.x, toe.z - was[s]!.z));
          else late[s]!.length = 0;
          if (late[s]!.length > 2) {
            const m = late[s]!.shift()!;
            slid += m;
            worst = Math.max(worst, m);
          }
          was[s] = down ? toe : null;
        });
      }
    return { slid, worst, far, drop, arm };
  };
}, 60000);

describe("his body in the City", () => {
  for (const [name, play] of Object.entries(WALKS))
    it.each([60, 30])(`${name}: no foot slides, his hips don't jump, at %i pictures a second`, (hz) => {
      const r = go(play, hz);
      // (An inch and a half in one picture at the very most, and next to nothing over the whole way.)
      expect(r.worst).toBeLessThan(0.13);
      expect(r.slid).toBeLessThan(0.05 + r.far * 0.006);
      expect(r.drop * hz).toBeLessThan(15);
      expect(r.arm).toBeLessThan(30);
    });
});
