/**
 * The sealed pack, drawn live: a foil-lined plastic wrapper over the set's
 * printed art, with creases, crimped seals and a gloss that slides as the pack
 * tilts. `usePackFrames` renders into one or more canvases (the pack rip uses
 * two, one per torn half); `LivePack` is the standalone pack for the store.
 * Falls back to the 2D wrapper painter when the GPU path isn't available.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import { paintPack, type PackArtSpec } from "@/lib/card-art";
import { drawFoil, glSupported } from "@/lib/card-gl";
import { drawPackPrint, packClipPath, packMasks, PACK_PH, PACK_PW } from "@/lib/card-print";
import { gyroOn, gyroTilt, useCardPrefs, useGyro } from "./card-motion";
import { useReducedMotion } from "./card-art-view";

export const PACK_CLIP = packClipPath();

/** Shader finish index for the wrapper. */
const WRAPPER = 7;

function pixels(cssW: number, cssH: number): [number, number] {
  const d = Math.min(1.5, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, 760 / Math.max(1, cssW));
  return [Math.round(cssW * d), Math.round(cssH * d)];
}

/**
 * Render the pack into `targets` every frame while `live`, else once. `tilt`
 * is read each frame (x right, y up, −1…1); when it's null the pack sways on
 * its own or follows the phone.
 */
export function usePackFrames(spec: PackArtSpec, cssW: number, cssH: number, targets: Array<RefObject<HTMLCanvasElement | null>>, tilt: RefObject<{ x: number; y: number } | null>, live: boolean) {
  const [gl] = useState(() => glSupported());
  const key = JSON.stringify(spec);
  useGyro(live && gl);
  useEffect(() => {
    const first = targets[0]?.current;
    if (!first) return;
    if (!gl) {
      void paintPack(first, spec, cssW).then(() => {
        for (const t of targets.slice(1)) { const c = t.current; if (!c) continue; c.width = first.width; c.height = first.height; c.getContext("2d")?.drawImage(first, 0, 0); }
      });
      return;
    }
    const [pw, ph] = pixels(cssW, cssH);
    const printKey = `pp:${key}`, masksKey = `pk:${spec.setName}`;
    const print = () => { const c = document.createElement("canvas"); c.width = PACK_PW; c.height = PACK_PH; drawPackPrint(c.getContext("2d")!, spec); return c; };
    const masks = () => packMasks(spec);
    const state = { x: 0.15, y: -0.1, vx: 0, vy: 0 };
    const t0 = performance.now();
    let last = t0, raf = 0, stopped = false;
    const draw = (time: number) => {
      drawFoil(first, pw, ph, { finish: WRAPPER, tilt: [state.x, state.y], time, sweep: -1 }, printKey, print, masksKey, masks);
      for (const t of targets.slice(1)) { const c = t.current; if (!c) continue; if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } c.getContext("2d")?.drawImage(first, 0, 0); }
    };
    if (!live) { draw(0); return; }
    const frame = (now: number) => {
      if (stopped) return;
      if (document.hidden) { last = now; raf = requestAnimationFrame(frame); return; }
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const time = (now - t0) / 1000;
      const want = tilt.current ?? (gyroOn() ? gyroTilt() : { x: Math.sin(time * 0.5) * 0.45, y: Math.cos(time * 0.41) * 0.3 });
      const k = 30, c = 2 * Math.sqrt(k);
      state.vx += (k * (want.x - state.x) - c * state.vx) * dt; state.vy += (k * (want.y - state.y) - c * state.vy) * dt;
      state.x += state.vx * dt; state.y += state.vy * dt;
      draw(time);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, [key, cssW, cssH, live, gl]); // eslint-disable-line react-hooks/exhaustive-deps
  return gl;
}

/** A standalone pack: tilts with the phone or a finger, sways when left alone. */
export function LivePack({ spec, width = 220, interactive = true, className = "" }: { spec: PackArtSpec; width?: number; interactive?: boolean; className?: string }) {
  const height = Math.round((width * PACK_PH) / PACK_PW);
  const ref = useRef<HTMLCanvasElement>(null);
  const tilt = useRef<{ x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [prefs] = useCardPrefs();
  const live = interactive && !reduced && prefs.motion;
  usePackFrames(spec, width, height, [ref], tilt, live);
  // The body turns with the tilt; written straight to the style so React doesn't re-render every frame.
  useEffect(() => {
    if (!live) return;
    let raf = 0;
    const loop = () => {
      const t = tilt.current ?? (gyroOn() ? gyroTilt() : null);
      if (ref.current) ref.current.style.transform = t ? `rotateY(${t.x * 14}deg) rotateX(${t.y * 10}deg)` : "";
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [live]);
  const move = (e: React.PointerEvent) => {
    if (!live || !box.current) return;
    const r = box.current.getBoundingClientRect();
    tilt.current = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: -((e.clientY - r.top) / r.height - 0.5) * 2 };
  };
  return (
    <div ref={box} className={`w-full select-none ${className}`} style={{ maxWidth: width, aspectRatio: `${PACK_PW} / ${PACK_PH}`, perspective: 1200, touchAction: live ? "none" : undefined, filter: "drop-shadow(0 24px 30px rgba(0,0,0,0.55))" }} onPointerMove={move} onPointerLeave={() => { tilt.current = null; }} onPointerUp={() => { tilt.current = null; }} onPointerCancel={() => { tilt.current = null; }}>
      <canvas ref={ref} role="img" aria-label={`${spec.setName} ${spec.sport.toUpperCase()} pack`} className="block h-full w-full transition-transform duration-150 ease-out" style={{ clipPath: PACK_CLIP }} />
    </div>
  );
}
