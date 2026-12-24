/** A Cards 4 face on a canvas, for cards that don't need LiveCard's level-ups and flips: Multipliers and Moments. */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { livePixels, STILL_TILT } from "@/lib/card-gl";
import { drawFace, outlineCss, ready, type Face } from "@/lib/card4";
import { cards4On } from "@/lib/cards4";
import { useReducedMotion, useTilt } from "./card-art-view";
import { useCards4 } from "./use-cards4";

/**
 * Keeps a face drawn on `ref`. The light follows `tilt` (−1…1), or rests when it's null.
 * Null while the art loads, true once drawn, false when the caller has to draw the card itself.
 */
export function useFace(ref: RefObject<HTMLCanvasElement | null>, face: Face, width: number, tilt: { x: number; y: number } | null): boolean | null {
  const on4 = useCards4();
  const [state, setState] = useState<boolean | null>(() => (cards4On() ? null : false));
  const x = tilt ? Math.max(-1, Math.min(1, tilt.x)) : STILL_TILT[0], y = tilt ? Math.max(-1, Math.min(1, tilt.y)) : STILL_TILT[1];
  useEffect(() => {
    let gone = false;
    const draw = () => {
      const c = ref.current;
      if (gone || !c) return;
      const [w] = livePixels(width), r = drawFace(c, w, Math.round((w * face.h) / face.w), face, { tilt: [x, y], time: 1.5 });
      if (r !== "wait") setState(r);
    };
    draw();
    void ready(face, livePixels(width)[0]).then(draw);
    return () => { gone = true; };
    // `state` too: when it turns true the card moves to its own canvas, which then has to be drawn
  }, [face, width, x, y, ref, on4, state]);
  return state;
}

export function FaceCanvas({ face, width, interactive, className = "", label, fallback }: { face: Face; width: number; interactive: boolean; className?: string; label: string; fallback: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const on = interactive && !reduced;
  const { state, onMove, reset } = useTilt(on);
  const ok = useFace(ref, face, width, on && state.active ? { x: state.ry / 9, y: state.rx / 8 } : null);
  // hidden rather than gone, so it can take over the moment the new look is switched on
  if (ok === false) return <><canvas ref={ref} hidden />{fallback}</>;
  return (
    <div className={`relative w-full select-none ${className}`} style={{ maxWidth: width, aspectRatio: `${face.w} / ${face.h}`, transform: `perspective(900px) rotateX(${state.rx}deg) rotateY(${state.ry}deg)`, transition: state.active ? "transform 60ms linear" : "transform 400ms ease", ...(interactive ? { touchAction: "none" as const } : {}) }} onPointerMove={onMove} onPointerLeave={reset} onPointerUp={reset} onPointerCancel={reset}>
      <canvas ref={ref} className="block h-full w-full" role="img" aria-label={label} style={outlineCss(face, width)} />
    </div>
  );
}
