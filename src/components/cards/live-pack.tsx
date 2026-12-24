/**
 * The sealed pack, drawn live: a foil-lined plastic wrapper over the set's
 * printed art, with creases, crimped seals and a gloss that slides as the pack
 * tilts. `usePackFrames` renders into one or more canvases (the pack rip uses
 * two, one per torn half); `LivePack` is the standalone pack for the store.
 * Falls back to the 2D wrapper painter when the GPU path isn't available.
 */
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { paintPack, type PackArtSpec } from "@/lib/card-art";
import { drawFoil, drawPackLab, glSupported } from "@/lib/card-gl";
import { drawPack4, packReady } from "@/lib/card4";
import { drawPackPrint3, packMasks3, PACK3_H, PACK3_W } from "@/lib/card-print3";
import { drawPackPrint, packClipPath, packMasks, PACK_PH, PACK_PW } from "@/lib/card-print";
import { gyroOn, gyroTilt, useCardPrefs, useGyro } from "./card-motion";
import { useReducedMotion } from "./card-art-view";
import { useCards3 } from "./use-cards3";
import { useCards4 } from "./use-cards4";
import { cards4On } from "@/lib/cards4";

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
  const on4 = useCards4();
  const [foil, setFoil] = useState(() => gl && cards4On());
  // Cards 3.0: the same printed pack and foil shader as the 3D opening (break-table paintPackFace), so the store pack matches the one you rip.
  const v3 = useCards3();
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
    const printKey = v3 ? `bt3:pack:${spec.design}:${spec.setName}:${spec.kind ?? spec.sport}:p` : `pp:${key}`;
    const masksKey = v3 ? `bt3:pack:${spec.design}:${spec.setName}:${spec.kind ?? spec.sport}:m` : `pk:${spec.setName}`;
    const print = v3
      ? () => { const c = document.createElement("canvas"); c.width = PACK3_W; c.height = PACK3_H; drawPackPrint3(c.getContext("2d")!, spec); return c; }
      : () => { const c = document.createElement("canvas"); c.width = PACK_PW; c.height = PACK_PH; drawPackPrint(c.getContext("2d")!, spec); return c; };
    const foilPrint = () => { const c = document.createElement("canvas"); c.width = PACK3_W; c.height = PACK3_H; drawPackPrint3(c.getContext("2d")!, spec, true); return c; };
    const masks = v3 ? () => packMasks3(spec) : () => packMasks(spec);
    const state = { x: 0.15, y: -0.1, vx: 0, vy: 0 };
    const t0 = performance.now();
    let last = t0, raf = 0, stopped = false;
    const draw = (time: number) => {
      const r = v3 ? drawPack4(first, pw, ph, spec, printKey, foilPrint, [state.x, state.y], time) : false;
      if (r === "wait") return;
      setFoil(r);
      if (!r)
      if (!(v3 && drawPackLab(first, pw, ph, { tilt: [state.x, state.y], time }, printKey, print, masksKey, masks))) {
        drawFoil(first, pw, ph, { finish: WRAPPER, tilt: [state.x, state.y], time, sweep: -1 }, printKey, print, masksKey, masks);
      }
      for (const t of targets.slice(1)) { const c = t.current; if (!c) continue; if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } c.getContext("2d")?.drawImage(first, 0, 0); }
    };
    if (!live) { let gone = false; draw(0); void packReady(pw).then(() => { if (!gone) draw(0); }); return () => { gone = true; }; }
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
  }, [key, cssW, cssH, live, gl, v3, on4]); // eslint-disable-line react-hooks/exhaustive-deps
  return foil;
}

/** Crinkled film: soft facets and fine creases, drawn once and shared by every pack. */
let crinkleUrl: string | null = null;
function crinkle(): string | null {
  if (crinkleUrl || typeof document === "undefined") return crinkleUrl;
  try {
    const w = 256, h = 410;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    if (!g) return null;
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.fillStyle = "rgb(128,128,128)";
    g.fillRect(0, 0, w, h);
    // Facets: big soft planes of light and shade where the film folds.
    for (let i = 0; i < 46; i += 1) {
      const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 60;
      g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.05 + rnd() * 0.08})` : `rgba(0,0,0,${0.05 + rnd() * 0.08})`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2);
      g.lineTo(x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2);
      g.closePath();
      g.fill();
    }
    // Creases: thin bright lines with a dark twin beside them.
    for (let i = 0; i < 70; i += 1) {
      let x = rnd() * w, y = rnd() * h;
      const a = rnd() * Math.PI * 2, len = 8 + rnd() * 40;
      const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
      g.lineWidth = 0.6 + rnd() * 0.8;
      g.strokeStyle = `rgba(255,255,255,${0.18 + rnd() * 0.3})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x += 1; y += 1;
      g.strokeStyle = `rgba(0,0,0,${0.12 + rnd() * 0.2})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx + 1, ny + 1); g.stroke();
    }
    crinkleUrl = c.toDataURL("image/png");
  } catch {
    crinkleUrl = null;
  }
  return crinkleUrl;
}

/**
 * The plastic over the pack, as light: a holographic band and a hot spot that slide
 * against the tilt, crimped seals whose ridges catch the light, a rim light on the
 * edge facing up, faint creases and a glint that sweeps across now and then. Pure CSS
 * over the canvas (clipped to the pack's shape); one rAF writes two CSS variables.
 */
export function PackGloss({ tilt, live, className = "", style, lite }: { tilt: RefObject<{ x: number; y: number } | null>; live: boolean; className?: string; style?: CSSProperties; lite?: boolean | undefined }) {
  // Cards 3.0: the shader already lights the foil, so the CSS film stays clear (no prism wash or crinkle haze).
  const v3 = useCards3();
  const clear = lite ?? v3;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const put = (x: number, y: number) => { el.style.setProperty("--tx", x.toFixed(3)); el.style.setProperty("--ty", y.toFixed(3)); };
    if (!live) { put(0.15, -0.1); return; }
    const t0 = performance.now();
    const st = { x: 0.15, y: -0.1 };
    let raf = 0;
    const loop = (now: number) => {
      if (!document.hidden) {
        const time = (now - t0) / 1000;
        const want = tilt.current ?? (gyroOn() ? gyroTilt() : { x: Math.sin(time * 0.5) * 0.45, y: Math.cos(time * 0.41) * 0.3 });
        st.x += (want.x - st.x) * 0.12;
        st.y += (want.y - st.y) * 0.12;
        put(st.x, st.y);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  const ridges = "repeating-linear-gradient(90deg, rgba(255,255,255,0) 0 3px, rgba(255,255,255,.42) 3px 4px, rgba(0,0,0,.22) 4px 6px)";
  return (
    <div ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} style={{ clipPath: PACK_CLIP, WebkitClipPath: PACK_CLIP, ["--tx" as string]: 0.15, ["--ty" as string]: -0.1, ...style } as CSSProperties}>
      {/* Holographic film: a prism band that slides with the tilt. */}
      {!clear && <div className="absolute inset-0" style={{
        background: "linear-gradient(115deg, transparent 28%, rgba(255,110,200,.55) 38%, rgba(110,215,255,.6) 46%, rgba(170,255,190,.5) 54%, rgba(255,235,140,.5) 61%, transparent 72%)",
        backgroundSize: "300% 300%",
        backgroundPosition: "calc(50% + var(--tx) * 70%) calc(50% - var(--ty) * 60%)",
        mixBlendMode: "color-dodge",
        opacity: 0.42,
      }} />}
      {/* The hot spot: where the room's light hits the plastic. */}
      <div className="absolute inset-0" style={{
        background: "radial-gradient(ellipse 48% 26% at calc(50% - var(--tx) * 48%) calc(32% + var(--ty) * 40%), rgba(255,255,255,.62), rgba(255,255,255,.12) 45%, transparent 72%)",
        mixBlendMode: "screen",
        opacity: clear ? 0.38 : 1,
      }} />
      {/* A darker falloff on the far side so the pack reads as rounded, not flat. */}
      <div className="absolute inset-0" style={{
        background: "linear-gradient(calc(90deg + var(--tx) * 40deg), rgba(0,0,0,.28), transparent 22%, transparent 78%, rgba(0,0,0,.3))",
        mixBlendMode: "multiply",
      }} />
      {/* Pillow: the pack bulges in the middle and pinches flat at the seals and edges. */}
      <div className="absolute inset-0" style={{
        background: "radial-gradient(ellipse 78% 50% at calc(50% - var(--tx) * 6%) calc(50% + var(--ty) * 5%), transparent 52%, rgba(0,0,0,.34) 100%)",
        mixBlendMode: "multiply",
      }} />
      <div className="absolute inset-0" style={{
        background: "linear-gradient(180deg, rgba(0,0,0,.3) 0%, transparent 13%, rgba(255,255,255,.08) 20%, transparent 32%, transparent 70%, rgba(255,255,255,.06) 80%, transparent 87%, rgba(0,0,0,.34) 100%)",
        mixBlendMode: "multiply",
      }} />
      {/* Crinkled film: creases that light up and go dark as the pack turns. */}
      {!clear && crinkle() && <div className="absolute inset-0" style={{
        backgroundImage: `url(${crinkle()})`,
        backgroundSize: "100% 100%",
        mixBlendMode: "overlay",
        opacity: "calc(.75 + var(--tx) * .2)" as unknown as number,
        transform: "translate(calc(var(--tx) * 1.5px), calc(var(--ty) * -1.5px))",
      }} />}
      {/* Side folds: the film wraps round each long edge, a thin fold that catches light. */}
      <div className="absolute inset-y-[7%] left-[2.5%] w-[3%]" style={{ background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.5) 50%, rgba(0,0,0,.25))", opacity: "calc(.35 + var(--tx) * -.45)" as unknown as number }} />
      <div className="absolute inset-y-[7%] right-[2.5%] w-[3%]" style={{ background: "linear-gradient(90deg, rgba(0,0,0,.25), rgba(255,255,255,.5) 50%, rgba(255,255,255,0))", opacity: "calc(.35 + var(--tx) * .45)" as unknown as number }} />
      {/* Pinch wrinkles fanning in from each seal. */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 160" preserveAspectRatio="none" style={{ mixBlendMode: "soft-light", opacity: 0.9 }}>
        {[12, 24, 37, 50, 63, 76, 88].map((x, i) => (
          <g key={x}>
            <path d={`M${x} 11 Q${x + (i % 2 ? 2 : -2)} 16 ${x + (i % 2 ? 1 : -1)} ${19 + (i % 3) * 2}`} stroke="rgba(255,255,255,.7)" strokeWidth=".45" fill="none" />
            <path d={`M${x + 0.6} 11 Q${x + 0.6 + (i % 2 ? 2 : -2)} 16 ${x + 0.6 + (i % 2 ? 1 : -1)} ${19 + (i % 3) * 2}`} stroke="rgba(0,0,0,.55)" strokeWidth=".4" fill="none" />
            <path d={`M${x} 149 Q${x + (i % 2 ? -2 : 2)} 144 ${x + (i % 2 ? -1 : 1)} ${141 - (i % 3) * 2}`} stroke="rgba(255,255,255,.6)" strokeWidth=".45" fill="none" />
            <path d={`M${x + 0.6} 149 Q${x + 0.6 + (i % 2 ? -2 : 2)} 144 ${x + 0.6 + (i % 2 ? -1 : 1)} ${141 - (i % 3) * 2}`} stroke="rgba(0,0,0,.5)" strokeWidth=".4" fill="none" />
          </g>
        ))}
      </svg>
      {/* Crimped seals: ridges that flash as the top or bottom faces the light. */}
      <div className="absolute inset-x-0 top-0 h-[7%]" style={{ background: ridges, opacity: "calc(.45 + var(--ty) * .55)" as unknown as number }} />
      <div className="absolute inset-x-0 bottom-0 h-[7%]" style={{ background: ridges, opacity: "calc(.45 - var(--ty) * .55)" as unknown as number }} />
      <div className="absolute inset-x-0 top-[7%] h-px bg-white/35" />
      <div className="absolute inset-x-0 bottom-[7%] h-px bg-black/40" />
      {/* Creases in the film. */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 160" preserveAspectRatio="none" style={{ mixBlendMode: "screen", opacity: 0.5 }}>
        <path d="M8 22 L30 60 L26 96" stroke="rgba(255,255,255,.35)" strokeWidth=".35" fill="none" />
        <path d="M92 30 L74 74 L80 118" stroke="rgba(255,255,255,.28)" strokeWidth=".3" fill="none" />
        <path d="M14 132 L46 118 L88 140" stroke="rgba(255,255,255,.22)" strokeWidth=".3" fill="none" />
      </svg>
      {/* Rim light on the edge facing up, and a thin outline so the edge never melts into the page. */}
      <div className="absolute inset-0" style={{ boxShadow: "inset calc(var(--tx) * -14px) calc(var(--ty) * 10px) 16px -8px rgba(255,255,255,.7), inset 0 0 0 1px rgba(255,255,255,.14)" }} />
      {/* Every few seconds a glint sweeps across. */}
      {live && <div className="absolute -inset-y-[10%] -left-[60%] w-[45%] animate-[packGlint_5.2s_ease-in-out_infinite]" style={{ background: "linear-gradient(100deg, transparent, rgba(255,255,255,.75) 50%, transparent)", mixBlendMode: "screen", filter: "blur(1px)" }} />}
    </div>
  );
}

/** What sits behind and under a pack: a glow in the set's color and a shadow on the floor. */
export function PackStage({ color, floating = true, intensity = 1 }: { color: string; floating?: boolean; intensity?: number }) {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[46%] -z-10 h-[78%] w-[118%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${color}${intensity >= 1 ? "88" : "55"}, transparent 68%)` }} />
      <div aria-hidden className={`pointer-events-none absolute -bottom-[9%] left-1/2 -z-10 h-[7%] w-[78%] -translate-x-1/2 rounded-[50%] bg-black/70 blur-md ${floating ? "animate-[packShadow_3.4s_ease-in-out_infinite]" : ""}`} />
    </>
  );
}

/** A standalone pack: tilts with the phone or a finger, sways when left alone. */
export function LivePack({ spec, width = 220, interactive = true, className = "" }: { spec: PackArtSpec; width?: number; interactive?: boolean; className?: string }) {
  const height = Math.round((width * PACK_PH) / PACK_PW);
  // `ref` turns with the tilt (canvas + gloss together); the canvas gets the frames.
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tilt = useRef<{ x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [prefs] = useCardPrefs();
  const live = interactive && !reduced && prefs.motion;
  // the new foil carries its own outline, creases and light; the CSS film is only for the earlier pack
  const foil = usePackFrames(spec, width, height, [canvasRef], tilt, live);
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
    <div ref={box} className={`relative isolate w-full select-none ${className}`} style={{ maxWidth: width, aspectRatio: `${PACK_PW} / ${PACK_PH}`, perspective: 1200, touchAction: live ? "none" : undefined }} onPointerMove={move} onPointerLeave={() => { tilt.current = null; }} onPointerUp={() => { tilt.current = null; }} onPointerCancel={() => { tilt.current = null; }}>
      <PackStage color={spec.setColor} floating={live} intensity={0.7} />
      <div ref={ref} className="relative h-full w-full transition-transform duration-150 ease-out" style={{ filter: "drop-shadow(0 24px 30px rgba(0,0,0,0.55))" }}>
        <canvas ref={canvasRef} role="img" aria-label={`${spec.setName} ${spec.sport.toUpperCase()} pack`} className="block h-full w-full" style={foil ? undefined : { clipPath: PACK_CLIP }} />
        {!foil && <PackGloss tilt={tilt} live={live} />}
      </div>
    </div>
  );
}
