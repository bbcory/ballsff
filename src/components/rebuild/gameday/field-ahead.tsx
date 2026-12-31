/**
 * New look: the field is built while he still reads the card before kick-off (career). Nobody sees this: a canvas behind the card, the same men, colors and light the
 * first down will have. When the card goes, the stage is handed on (stage3d.ts borrowStage) and the real field has it at once, or goes on where this one got to.
 * Pictures only: it plays nothing.
 */
import { useEffect, useRef } from "react";
import { startUp } from "@/lib/rebuild/start-load";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import type { Kit } from "./draw";
import type { Stage } from "./stage3d";

export function FieldAhead({ sim, kit, gear, looks }: { sim: PlaySim; kit: Kit; gear?: Record<string, Record<string, string>> | undefined; looks?: Stage["looks"] | undefined }) {
  const gl = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const at = gl.current;
    if (!at) return;
    let cv: HTMLCanvasElement = at, dead = false, raf = 0, back: (() => void) | undefined;
    void Promise.all([import("./stage3d").then((m) => m.stageReady().then(() => m)), import("./overlay3d")])
      .then(([m]) => {
        if (dead) return;
        if (!m.canStage()) return startUp();
        const lent = m.borrowStage(cv), st = lent.stage;
        [cv, back] = [lent.canvas, lent.back];
        let clock = 0, prev = performance.now();
        const loop = (now: number) => {
          const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000)), pr = Math.min(2, devicePixelRatio || 1);
          prev = now;
          clock += dt;
          if (cv.width !== Math.round(cv.clientWidth * pr)) st.resize(cv.clientWidth, cv.clientHeight, pr);
          if (gear) st.gear = gear;
          if (looks) st.looks = looks;
          st.aim({ fx: 20, fy: -4, back: 12, height: 7, ahead: 12, flip: false, lift: 0, speed: 3 }, dt, clock < 0.05);
          st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o" }, dt);
          // (Once it could be seen there is nothing left to do: it waits, without another picture.)
          if (!st.up) raf = requestAnimationFrame(loop);
          else startUp();
        };
        raf = requestAnimationFrame(loop);
      })
      .catch(startUp);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      back?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden opacity-0">
      <canvas ref={gl} className="block h-full w-full" />
    </div>
  );
}
