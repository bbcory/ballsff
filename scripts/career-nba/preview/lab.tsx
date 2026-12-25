/**
 * Career · Basketball: the animation lab. One chosen set at a time, stepped by a script so every frame can be looked
 * at (scripts/career-nba/preview/clips.cjs makes a sheet of frames for each set). NOT part of the app: mount it the
 * same local-only way as preview.tsx (copy to src/components/career/nba/engine/zz-lab.tsx, render <ZzLab /> when
 * location.hash has "lab=").   #lab=dunk.windmill&real=0   (real=1 = the new recorded-movement players)
 */
import { useEffect, useRef } from "react";
import type { CareerPlayer, Ratings } from "@/lib/career/contract";
import { toGame } from "@/lib/career/nba/engine/player";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { Court3D, CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { setNewPlayers } from "@/components/rebuild/nba/gameday/mocap";

const KITS: [CourtKit, CourtKit] = [
  { c: "#1d428a", c2: "#ffc72c", ab: "LAB", city: "Lab", name: "Lab" },
  { c: "#e9e6df", c2: "#222222", ab: "OPP", city: "Opp", name: "Opp" },
];

function me(set: string, patch: Ratings = {}): PPlayer {
  const t = TABLES.SF;
  const b = t.starters[1]!.build;
  const slot = set.split(".")[0]!;
  const now = { ...t.start(b, 26), dnk: 95, vrt: 92, lay: 92, cls: 85, pst: 85, mid: 92, tp: 90, hnd: 92, swb: 90, pac: 90, vsn: 90, blk: 80, spd: 88, acc: 88, str: 80, ...patch };
  const p: CareerPlayer = { id: "me-lab", first: "Lab", last: "Rat", num: "7", town: "", origin: "smalltown", sport: "nba", pos: "SF", age: 26, body: b.body, ceil: now, now, part: {}, points: 0, breaks: 0, look: { skin: "#8a5a3c", head: "a", face: {}, hair: { style: "short", color: "#15110f" }, beard: { style: "none", color: "#15110f" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: { [slot]: set }, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 };
  return toGame(p);
}
const other = (id: string, ht = 79): PPlayer => ({ id, n: `Other ${id}`, j: "12", p: "SF", ht, wt: 215, a: { ins: 70, mid: 70, tp: 70, ft: 70, hnd: 70, pas: 70, orb: 60, drb: 60, idf: 70, pdf: 70, stl: 60, blk: 60, ath: 70, iq: 70 }, td: { us: 50, t3: 40, rim: 50, fd: 40 } });

/** A scene: the game to step and what the thumb does on each step. */
function scene(set: string): { sim: HoopSim; drive: (n: number) => void } {
  const [slot, id] = set.split(".") as [string, string];
  const career = { team: 0 as const, id: "me-lab", chem: 80, trust: 80 };
  const to = (sim: HoopSim, x: number, y: number) => {
    const e = sim.me()!;
    const d = Math.hypot(x - e.x, y - e.y) || 1;
    sim.stick(0, (x - e.x) / d, (y - e.y) / d);
  };
  const letGo = (sim: HoopSim) => {
    const s = sim.me()?.shot;
    if (s && s.rel < 0 && s.t >= s.ideal) sim.shootUp(0);
  };
  if (slot === "jumper" || slot === "celebrate") {
    const spot: [number, number] = slot === "celebrate" && id !== "flex" ? [25, 30.5] : [25, 22];
    const dunk = slot === "celebrate" && id === "flex";
    const sim = new HoopSim({ seed: 3, off: [me(set)], feed: true, spots: [dunk ? [25, 20] : spot], lift: [1, 0], career });
    return {
      sim,
      drive: (n) => {
        const e = sim.me()!;
        const has = sim.ball.state === "held";
        if (dunk) {
          if (has && e.act === "idle" && n > 20) to(sim, CT.rimX, CT.rimY);
          if (has && e.act === "idle" && rimDist(e.x, e.y) < 6.5 && Math.hypot(e.vx, e.vy) > 8) sim.shootDown(0);
          if (!has) sim.stick(0, 0, 0);
        } else if (n === 30 && has) sim.shootDown(0);
        letGo(sim);
      },
    };
  }
  if (slot === "dunk" || (slot === "layup" && (id === "glass" || id === "fingerroll" || id === "floater" || id === "reverse"))) {
    const low = slot === "layup" ? (id === "reverse" ? { dnk: 25, vrt: 70 } : { dnk: 40, vrt: 55 }) : {};
    const start: [number, number] = id === "reverse" ? [42, 7] : [25, 24];
    const sim = new HoopSim({ seed: 3, off: [me(set, low)], feed: true, spots: [start], lift: [1, 0], career });
    let shot = false;
    return {
      sim,
      drive: (n) => {
        const e = sim.me()!;
        const has = sim.ball.state === "held" && e.act === "idle";
        if (has && n > 15 && !shot) to(sim, CT.rimX + (id === "reverse" ? 2.5 : 0), CT.rimY + (id === "reverse" ? 0.5 : 0));
        const at = id === "floater" ? 9.5 : id === "reverse" ? 4.9 : slot === "dunk" ? 6.5 : 4.9;
        if (has && !shot && rimDist(e.x, e.y) < at && Math.hypot(e.vx, e.vy) > 5) {
          sim.shootDown(0);
          shot = true;
        }
        if (shot) sim.stick(0, 0, 0);
        letGo(sim);
      },
    };
  }
  if (slot === "layup" || slot === "post" || slot === "handles") {
    // One on one.
    const low = slot === "layup" ? { dnk: 40, vrt: 55 } : {};
    const sim = new HoopSim({ seed: 5, off: [me(set, low)], def: [other("d", slot === "post" ? 80 : 78)], mode: "half", human: [true, false], lift: [1, 0], career });
    let shot = false;
    let moved = false;
    return {
      sim,
      drive: (n) => {
        const e = sim.me()!;
        const has = sim.ball.state === "held" && sim.ball.holder === e.i && e.act === "idle";
        if (slot === "post") {
          if (has && !shot) to(sim, CT.rimX + 6, CT.rimY + 7);
          if (has && !shot && rimDist(e.x, e.y) < 10.5) {
            sim.stick(0, 0, 0);
            if (Math.hypot(e.vx, e.vy) < 2 && sim.openness(e) < -0.1) {
              sim.shootDown(0);
              shot = true;
            }
          }
        } else if (slot === "handles") {
          if (n === 40) sim.stick(0, 1, 0);
          if (n === 48 && !moved) {
            sim.dribble(0);
            moved = true;
          }
          if (n === 80) sim.stick(0, 0, 0);
        } else {
          // (The lab freezes the defender where he stands so there is somebody to step around.)
          const d = sim.ents.find((o) => o.side === 1)!;
          d.stun = 30;
          if (n < 3) [d.x, d.y] = [CT.rimX + 1.5, CT.rimY + 6];
          if (has && !shot) to(sim, CT.rimX - (rimDist(e.x, e.y) > 12 ? 4 : 0), CT.rimY);
          if (has && !shot && rimDist(e.x, e.y) < 7.4 && Math.hypot(e.vx, e.vy) > 9.5) {
            sim.shootDown(0);
            shot = true;
          }
          if (shot) sim.stick(0, 0, 0);
        }
        letGo(sim);
      },
    };
  }
  // Passes: two on two, a pass to the wing.
  const sim = new HoopSim({ seed: 5, off: [me(set), other("m")], def: [other("d1"), other("d2")], mode: "half", human: [true, false], career });
  return {
    sim,
    drive: (n) => {
      if (n === 45) sim.pass(0, 1);
    },
  };
}

export function ZzLab() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.hash.slice(1));
    const set = q.get("lab") ?? "dunk.one";
    setNewPlayers(q.get("real") === "1");
    let court: Court3D | null = null;
    let dead = false;
    void import("@/components/rebuild/nba/gameday/court3d").then(async (m) => {
      await m.arcadeReady();
      if (dead || !canvas.current) return;
      const { sim, drive } = scene(set);
      court = new m.Court3D(canvas.current, KITS[0], set.startsWith("jumper") || set.startsWith("dunk") || set.startsWith("celebrate") ? undefined : KITS[1], () => q.get("cam") ?? "zoom");
      court.resize(canvas.current.clientWidth, canvas.current.clientHeight);
      let seen = 0;
      let n = 0;
      const advance = (k: number, draw = true) => {
        for (let i = 0; i < k; i++) {
          drive(n++);
          sim.step();
        }
        if (sim.events.length > seen) {
          court!.events(sim, sim.events.slice(seen));
          seen = sim.events.length;
        }
        if (draw) court!.frame(sim, KITS, k / 60, sim.me()?.i ?? 0);
        const e = sim.me();
        // A close look from the side and a little in front, drawn over the game's own camera.
        if (e && draw) {
          const c = court as unknown as { cam: { position: { set(x: number, y: number, z: number): void }; lookAt(x: number, y: number, z: number): void; fov: number; zoom: number; updateProjectionMatrix(): void }; renderer: { render(s: unknown, c: unknown): void }; scene: unknown };
          const x = e.x - CT.rimX;
          const side = q.get("view") === "front" || set === "layup.reverse" || set.startsWith("pass") ? 0 : 1;
          c.cam.fov = 30;
          c.cam.zoom = 1;
          c.cam.position.set(x + (side ? 17 : 0), 7.5, e.y + (side ? 5 : 20));
          c.cam.lookAt(x, 5.2 + e.z * 0.6, e.y - (side ? 1.5 : 0));
          c.cam.updateProjectionMatrix();
          c.renderer.render(c.scene, c.cam);
        }
        return { n, act: e?.act, st: e?.shot?.st ?? "", kind: e?.shot?.kind ?? "", t: e?.shot?.t ?? -1, z: e ? Math.round(e.z * 10) / 10 : 0, ball: sim.ball.state, last: sim.events[sim.events.length - 1]?.k };
      };
      (window as unknown as { __lab: unknown }).__lab = { advance };
      advance(1);
    });
    return () => {
      dead = true;
      court?.dispose();
    };
  }, []);
  return <canvas ref={canvas} id="lab" style={{ position: "fixed", inset: 0, width: "100vw", height: "100vh", zIndex: 99 }} />;
}
