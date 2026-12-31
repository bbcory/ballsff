/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The career's standing man (home, his page, after a game, the story, the builder): every act and after-game pose, through player3d-view.ts's full-length
 * camera in the narrowest and the widest box. `CUTOFF=1 bun x vitest run src/lib/cutoff/figure`
 */
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { measure, SCREENS, type Frame } from "./measure";

const H = 6.4, DT = 1 / 60;
const BOXES: [string, [number, number, number, number], "full" | "body", number][] = [
  ["draft night (upright)", [0, -0.32, 0.26, 0.02], "body", 0.8],
  ["contract signing", [0, 0, 0.34, 0], "body", 0.66],
  ["farewell", [0, 0, 0.3, 0], "body", 0.68],
  ["story scene", [0.12, 0, 0.2, 0], "full", 0.69],
  ["story scene, two people", [0.1, -0.24, 0.21, 0.28], "full", 0.69],
];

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
    const rows: any[] = [], screens: any[] = [];
    for (const [kind, id] of [...Object.keys(ACTS).map((i) => ["act", i]), ...Object.keys(AFTER_GAME).map((i) => ["after", i]), ["stand", "idle"]] as [string, string][]) {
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
        else if (kind === "after") alive.after = id as any;
        const T = kind === "act" ? (ACTS as any)[id].T : kind === "after" ? 6 : 3;
        const world = (b: number) => a.bones[b]!.getWorldPosition(new THREE.Vector3());
        const poses: { t: number; at: Record<string, THREE.Vector3> }[] = [];
        for (let i = 0; i < Math.round(T / DT); i++) {
          step();
          if (i % 6) continue;
          const up = new THREE.Vector3(0, H * 0.19, 0).applyQuaternion(a.bones[BI.head]!.getWorldQuaternion(new THREE.Quaternion()));
          poses.push({ t: i * DT, at: { head: world(BI.head).add(up), handL: world(BI.handp), handR: world(BI.handn), footL: world(BI.footp), footR: world(BI.footn) } });
        }
        // The career's own boxes on a whole screen (styles.css: top, right, bottom, left as shares of it; `fade` is where its mask is half gone).
        // (Only his home, his page and the story's scenes have him do things; a scene has no ball and no after-game pose.)
        if (sleeves || kind === "after" || (kind === "act" && (ACTS as any)[id].ball)) continue;
        for (const [box, inset, shot, fade] of BOXES) for (const sc of SCREENS) {
          if (kind === "act" && !box.startsWith("story")) continue;
          const [t, r, btm, l] = inset, x0 = l * sc.w, y0 = t * sc.h, w = sc.w * (1 - l - r), h = sc.h * (1 - t - btm);
          const [at, far] = shot === "body" ? [0.76, 1.62] : [0.555, 2.78], aspect = w / h, wd = Math.max(1, 0.62 / aspect);
          const cam = new THREE.PerspectiveCamera(26, aspect, 0.1, 80);
          cam.position.set(0, at * H + (far > 2 ? H * 0.06 : 0), far * H * (far > 2 ? Math.max(1, wd * 0.86) : wd));
          cam.lookAt(0, at * H, 0);
          cam.updateMatrixWorld(true);
          const frames: Frame[] = poses.map((p) => ({ t: p.t, points: Object.fromEntries(Object.entries(p.at).filter(([j]) => shot !== "body" || !j.startsWith("foot")).map(([j, v]) => { const q = v.clone().project(cam); return [j, { x: x0 + ((q.x + 1) / 2) * w, y: y0 + ((1 - q.y) / 2) * h }]; })), covers: [{ x: -999, y: y0 + h * fade, w: 9999, h: 9999 }] }));
          const got = measure({ id, length: T }, sc, frames);
          if (got.out.length) screens.push({ box, id: `${kind}:${id}`, screen: `${sc.w}x${sc.h}`, out: got.out });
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
    writeFileSync("zz-cutoff-screens.json", JSON.stringify(screens, null, 1));
    expect(rows.length).toBeGreaterThan(0);
  }, 600000);
});
