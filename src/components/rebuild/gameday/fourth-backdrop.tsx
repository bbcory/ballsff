/**
 * Jump In — the 3D field behind the fourth-down choice: the punt team standing at the spot while the camera
 * drifts round them. Scenery only (no down is being played); it uses the same stand-ins as the kick itself.
 */
import { useEffect, useRef } from "react";

import type { Lineup } from "@/lib/rebuild/depth";
import type { Kit } from "./draw";
import { kickUnit } from "./kick-unit";
import type { Stage } from "./stage3d";

export function FourthBackdrop({ kit, yl, who }: { kit: Kit; yl: number; /** Arcade look: the real men (kick-unit.ts). */ who?: { off: Lineup; def: Lineup } | undefined }) {
  const gl = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const at = gl.current;
    if (!at) return;
    let cv: HTMLCanvasElement = at;
    let dead = false;
    let st: Stage | null = null;
    let back: (() => void) | undefined;
    let raf = 0;
    const { sim } = kickUnit("punt", yl, who);
    void import("./stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (dead || !m.canStage()) return;
      const lent = m.borrowStage(cv);
      [st, cv, back] = [lent.stage, lent.canvas, lent.back];
      let prev = performance.now();
      let clock = 0;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        if (!st) return;
        const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000));
        prev = now;
        clock += dt;
        const pr = Math.min(2, devicePixelRatio || 1);
        if (cv.width !== Math.round(cv.clientWidth * pr)) st.resize(cv.clientWidth, cv.clientHeight, pr);
        st.aim({ fx: 20, fy: -6, back: 17, height: 6.5, ahead: 6, flip: false, lift: 0, speed: 2, orbit: Math.sin(clock * 0.22) * 0.7 }, dt, clock < 0.05);
        st.frame(sim, kit, { clock, shake: 0, toGo: 0, side: "o" }, dt);
      };
      raf = requestAnimationFrame(loop);
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      st = null;
      back?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yl]);
  return <canvas ref={gl} className="absolute inset-0 block h-full w-full" />;
}
