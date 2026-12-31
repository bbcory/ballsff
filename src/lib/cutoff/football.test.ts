/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Football's page for the cut-off measure (measure.ts): every show clip on a padded man, through the field's cameras as stage3d.ts places them, with what lies
 * over the picture. No browser. `CUTOFF=1 bun x vitest run src/lib/cutoff/football` prints the worst.
 */
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { badness, measure, SCREENS, type Clip, type Frame, type Rect, type Screen } from "./measure";

const DT = 1 / 60;
const JOINTS = ["head", "handL", "handR", "footL", "footR"] as const;
type Pose = { t: number; at: Record<string, THREE.Vector3> };

/** The field is always a lying picture: a phone held upright has it turned (sideways.tsx). */
const lying = (s: Screen): Screen => ({ w: Math.max(s.w, s.h), h: Math.min(s.w, s.h) });

/** stage3d.ts `frame`: the camera for a shot of a man at the middle, `turn` round from in front of him. */
function camera(s: Screen, shot: { back: number; height: number; lookUp: number; lift: number }, turn: number) {
  const aspect = s.w / s.h, hf = aspect < 1 ? 54 : 82;
  const vf = Math.max(30, Math.min(96, (2 * Math.atan(Math.tan((hf * Math.PI) / 360) / aspect) * 180) / Math.PI));
  const c = new THREE.PerspectiveCamera(vf, aspect, 0.5, 600);
  c.position.set(Math.sin(turn) * shot.back, shot.height, Math.cos(turn) * shot.back);
  c.lookAt(0, shot.lookUp, 0);
  if (Math.abs(shot.lift) > 0.5) c.setViewOffset(s.w, s.h, 0, shot.lift, s.w, s.h);
  c.updateProjectionMatrix();
  c.updateMatrixWorld(true);
  return c;
}

/** What lies over the field, measured off the real screen at 844x390 and 568x320 (scripts/film/cut.tsx): the score bar, the chips under it, and below. */
function covers(s: Screen, t: number, kind: "result" | "takeover"): Rect[] {
  const bw = Math.min(580, s.w), top: Rect[] = [{ x: (s.w - bw) / 2, y: 0, w: bw, h: 42 }, { x: 10, y: 46, w: 96, h: 24 }, { x: 116, y: 44, w: 80, h: 30 }];
  // (takeover-on.tsx: his name card at the bottom left.)
  if (kind === "takeover") return [...top, { x: 16, y: s.h - 88, w: 260, h: 72 }];
  return [...top, ...(t < 1 ? [{ x: s.w / 2 - 70, y: 72, w: 140, h: 30 }] : []), { x: 10, y: s.h - 82, w: 198, h: 72 }, { x: s.w * 0.46, y: s.h - 66, w: s.w * 0.52, h: 56 }];
}

describe.skipIf(!process.env.CUTOFF)("football: nothing is cut off", () => {
  it("says which clips are, and by how much", async () => {
    const store = new Map([["bb-arcade", "1"]]);
    const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("window", { localStorage, location: { search: "" } });
    vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${u}`)));
    const { Athlete, BI, Drive, lengthOf, loadAthletes } = await import("@/components/rebuild/athlete/athlete");
    const packs: any = await import("@/components/rebuild/athlete/packs");
    const { PACKS } = await import("@/components/rebuild/athlete/packs/index");
    const { footballRows } = await import("@/components/rebuild/athlete/football-set");
    await loadAthletes("nfl");
    const inPacks: string[] = [];
    for (const [id, p] of Object.entries<any>(PACKS)) {
      if (!id.startsWith("nfl") || !p.file) continue;
      expect(await packs.want(id)).toBe(true);
      inPacks.push(...Object.keys(p.like));
    }
    const ids = [...new Set([...Object.keys(footballRows()), ...inPacks])].filter((id) => /^(cl|bm|to)[A-Z]/.test(id) && !/^clLot/.test(id)).sort();
    // (stage3d.ts: TALL 1.96 times PS 1.5.)
    const H = 2.94 * 1.07;
    const sample = (id: string): { poses: Pose[]; length: number } => {
      const a = new Athlete(H), d = new Drive(), length = lengthOf(id as any);
      let clock = 0;
      const step = (snap: boolean) => {
        a.move({ dt: DT, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap, clock: (clock += DT), seed: 0.3 } as any);
        a.finish(d, DT, snap);
        a.root.updateMatrixWorld(true);
      };
      step(true);
      for (let i = 0; i < 30; i++) step(false);
      a.play(id as any, length, { in: 0.07, out: 0.2 });
      const poses: Pose[] = [];
      const world = (b: number) => a.bones[b]!.getWorldPosition(new THREE.Vector3());
      for (let i = 0; i <= Math.round(length / DT); i++) {
        step(false);
        if (i % 6) continue;
        const up = new THREE.Vector3(0, H * 0.17, 0).applyQuaternion(a.bones[BI.head]!.getWorldQuaternion(new THREE.Quaternion()));
        poses.push({ t: i * DT, at: { head: world(BI.head).add(up), handL: world(BI.handp), handR: world(BI.handn), footL: world(BI.footp), footR: world(BI.footn) } });
      }
      return { poses, length };
    };
    const shots = {
      // (play-field.tsx: the score's hero shot; it swings 0.9 to either side of straight in front.)
      score: { shot: { back: 10.5, height: 2.4, lookUp: 2.4, lift: 20 }, turns: [-0.9, 0, 0.9], over: "result" as const },
      // (starShot, `wide`: a lying picture always is. Its near stand; from in front to side on.)
      takeover: { shot: { back: 6.2, height: 2.1, lookUp: 1.4, lift: 0 }, turns: [-1.1, -0.5, 0, 0.5, 1.1], over: "takeover" as const },
    };
    const rows: any[] = [];
    for (const id of ids) {
      const { poses, length } = sample(id);
      const where = id.startsWith("to") ? "takeover" : "score";
      const { shot, turns, over } = shots[where];
      // (How long after the clip began the screen moves on: online 2.6 s after the down, a career 2.8, the quick game 3; the dance begins half a second in.
      // The takeover's card comes 1.25 s after he starts, and he eases in for 0.22 of it.)
      const leaves = where === "takeover" ? 1.25 - 0.22 : 2.1;
      const clip: Clip = { id, length, leaves };
      const worst = new Map<string, any>();
      let most = 0, at: any = null;
      for (const screen of SCREENS) {
        const s = lying(screen);
        for (const turn of turns) {
          const cam = camera(s, shot, turn);
          const frames: Frame[] = poses.map((p) => ({
            t: p.t,
            covers: covers(s, p.t, over),
            points: Object.fromEntries(JOINTS.map((j) => {
              const v = p.at[j]!.clone().project(cam);
              return [j, v.z > 1 ? null : { x: ((v.x + 1) / 2) * s.w, y: ((1 - v.y) / 2) * s.h }];
            })),
          }));
          const m = measure(clip, s, frames);
          for (const o of m.out) {
            const was = worst.get(o.joint);
            if (!was || o.seconds * o.px > was.seconds * was.px) worst.set(o.joint, { ...o, screen: `${screen.w}x${screen.h}`, turn });
          }
          const b = badness(m);
          if (b > most) [most, at] = [b, { screen: `${screen.w}x${screen.h}`, turn }];
        }
      }
      const early = Math.max(0, Math.round((length - leaves) * 100) / 100);
      rows.push({ id, where, length: Math.round(length * 100) / 100, early, frame: [...worst.values()].sort((a, b) => b.seconds * b.px - a.seconds * a.px), bad: Math.round(most * 100) / 100, at });
    }
    // The shared dances (group-td.ts): each man where his place is, the camera `shotOf` them all, from in front. They begin about a second and a half after the whistle.
    const { GROUPS, shotOf } = await import("@/components/rebuild/gameday/group-td");
    const samples = new Map<string, ReturnType<typeof sample>>();
    const of = (id: string) => samples.get(id) ?? (samples.set(id, sample(id)), samples.get(id)!);
    for (const g of GROUPS) {
      const men = [{ l: 0, f: 0, move: g.star.move, late: g.star.late ?? 0 }, ...g.places.map((p) => ({ l: p.l, f: p.f, move: p.move, late: p.late ?? 0 }))];
      const worst = new Map<string, any>();
      let most = 0, at: any = null, early = 0, length = 0;
      for (const m9 of men) {
        const { poses, length: len } = of(m9.move), leaves = 2.6 - 1.5 - m9.late;
        length = Math.max(length, len);
        early = Math.max(early, Math.round((len - leaves) * 100) / 100);
        for (const screen of SCREENS) {
          const s = lying(screen), aspect = s.w / s.h;
          const vf = Math.max(30, Math.min(96, (2 * Math.atan(Math.tan(((aspect < 1 ? 54 : 82) * Math.PI) / 360) / aspect) * 180) / Math.PI));
          const q = shotOf(men.map((x) => ({ x: x.l * 1.12, y: x.f * 1.12 })), H, vf, aspect);
          const cam = camera(s, { back: q.back, height: q.height, lookUp: q.lookUp, lift: 20 }, 0);
          const frames: Frame[] = poses.map((p) => ({
            t: p.t,
            covers: covers(s, p.t + 1.5, "result"),
            points: Object.fromEntries(JOINTS.map((j) => {
              const v = p.at[j]!.clone().add(new THREE.Vector3(m9.l * 1.12 - q.fx, 0, m9.f * 1.12 - q.fy)).project(cam);
              return [j, v.z > 1 ? null : { x: ((v.x + 1) / 2) * s.w, y: ((1 - v.y) / 2) * s.h }];
            })),
          }));
          const got = measure({ id: g.id, length: len, leaves }, s, frames);
          for (const o of got.out) {
            const was = worst.get(o.joint);
            if (!was || o.seconds * o.px > was.seconds * was.px) worst.set(o.joint, { ...o, screen: `${screen.w}x${screen.h}`, l: m9.l });
          }
          const b = badness(got);
          if (b > most) [most, at] = [b, { screen: `${screen.w}x${screen.h}`, l: m9.l }];
        }
      }
      rows.push({ id: `group:${g.id}`, where: "group", length: Math.round(length * 100) / 100, early, frame: [...worst.values()].sort((a, b) => b.seconds * b.px - a.seconds * a.px), bad: Math.round(most * 100) / 100, at });
    }
    rows.sort((a, b) => b.bad - a.bad);
    writeFileSync("zz-cutoff-football.json", JSON.stringify(rows, null, 1));
    console.log(`${rows.length} clips, ${rows.filter((r) => r.frame.length).length} out of the picture somewhere, ${rows.filter((r) => r.early > 0.1).length} broken off`);
    for (const r of rows.slice(0, 16)) console.log(r.id, r.where, `len ${r.length} early ${r.early}`, r.at?.screen, r.frame.slice(0, 3).map((o: any) => `${o.joint} ${o.seconds}s ${o.px}px ${o.by}@${o.screen}`).join(", "));
  }, 600000);
});
