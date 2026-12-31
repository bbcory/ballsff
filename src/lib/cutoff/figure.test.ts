/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The career's standing man (home, his page, after a game, the story, the builder): every act and after-game pose, through player3d-view.ts's full-length
 * camera in the narrowest and the widest box. `CUTOFF=1 bun x vitest run src/lib/cutoff/figure`
 */
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { measure, type Frame } from "./measure";

const H = 6.4, DT = 1 / 60;

describe.skipIf(!process.env.CUTOFF)("the standing man: nothing is cut off", () => {
  it("says which acts are", async () => {
    const store = new Map([["bb-arcade", "1"]]);
    const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("window", { localStorage, location: { search: "" } });
    vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${u}`)));
    const { Athlete, BI, Drive, loadAthletes } = await import("@/components/rebuild/athlete/athlete");
    const { standTall } = await import("@/components/rebuild/athlete/hero-stand");
    const { want } = await import("@/components/rebuild/athlete/packs");
    const { ACTS, AFTER_GAME, Alive } = await import("@/components/career/alive");
    await loadAthletes("nba");
    await want("nba-pregame");
    const rows: any[] = [];
    for (const [kind, id] of [...Object.keys(ACTS).map((i) => ["act", i]), ...Object.keys(AFTER_GAME).map((i) => ["after", i])] as [string, string][]) {
      for (const sleeves of [false, true]) {
        const a = new Athlete(H, undefined, "arcade", true), alive = new Alive(a, { seed: 3, ball: !!(ACTS as any)[id]?.ball, sleeves, scene: true }), d = new Drive();
        let clock = 0, first = true;
        const step = () => {
          a.move({ dt: DT, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: first, clock: (clock += DT), seed: 0.3 } as any);
          a.finish(d, DT, first);
          standTall(a, alive.tall);
          alive.frame(DT);
          a.root.updateMatrixWorld(true);
          first = false;
        };
        for (let i = 0; i < 60; i++) step();
        if (kind === "act") alive.does(id);
        else alive.after = id as any;
        const T = kind === "act" ? (ACTS as any)[id].T : 6;
        const world = (b: number) => a.bones[b]!.getWorldPosition(new THREE.Vector3());
        const poses: { t: number; at: Record<string, THREE.Vector3> }[] = [];
        for (let i = 0; i < Math.round(T / DT); i++) {
          step();
          if (i % 6) continue;
          const up = new THREE.Vector3(0, H * 0.19, 0).applyQuaternion(a.bones[BI.head]!.getWorldQuaternion(new THREE.Quaternion()));
          poses.push({ t: i * DT, at: { head: world(BI.head).add(up), handL: world(BI.handp), handR: world(BI.handn), footL: world(BI.footp), footR: world(BI.footn) } });
        }
        // (Boxes as narrow as half their height and as wide as their height.)
        for (const aspect of [0.45, 0.62, 1]) {
          const cam = new THREE.PerspectiveCamera(26, aspect, 0.1, 80);
          const dist = 2.78 * H * Math.max(1, Math.max(1, 0.62 / aspect) * 0.86);
          cam.position.set(0, 0.555 * H + H * 0.06, dist);
          cam.lookAt(0, 0.555 * H, 0);
          cam.updateMatrixWorld(true);
          const s = { w: Math.round(400 * aspect), h: 400 };
          const frames: Frame[] = poses.map((p) => ({ t: p.t, points: Object.fromEntries(Object.entries(p.at).map(([j, v]) => { const q = v.clone().project(cam); return [j, { x: ((q.x + 1) / 2) * s.w, y: ((1 - q.y) / 2) * s.h }]; })) }));
          const got = measure({ id, length: T }, s, frames);
          // (How near the edge the worst hand comes, in the box's pixels, for the list.)
          const near = Math.min(...frames.flatMap((f) => Object.values(f.points).map((q) => Math.min(q!.x, s.w - q!.x, q!.y, s.h - q!.y))));
          rows.push({ id: `${kind}:${id}${sleeves ? " (sleeves)" : ""}`, aspect, out: got.out, near: Math.round(near) });
        }
      }
    }
    rows.sort((a, b) => a.near - b.near);
    writeFileSync("zz-cutoff-figure.json", JSON.stringify(rows, null, 1));
    expect(rows.length).toBeGreaterThan(0);
  }, 600000);
});
