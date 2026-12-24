/**
 * The pack box, in real 3D: six printed faces (card-print drawBoxFace — the same
 * sky, skylines and gold foil as the pack), a hinged lid printed on both sides,
 * dark inner walls with the pack tops standing inside, a gloss that slides with
 * the tilt, and a crinkled shrink wrap that can be torn off.
 *
 * Geometry: the box is W×H×D (BOX_W/H/D scaled to `width`). Faces are flat divs
 * placed with CSS 3D transforms inside one preserve-3d body; the lid hinges on its
 * back edge (`lid` 0 = shut, 1 = wide open).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BOX_D, BOX_H, BOX_W, drawBoxFace, drawPackPrint, PACK_PH, PACK_PW, type BoxArtSpec, type BoxFace } from "@/lib/card-print";
import { drawBoxFace3, drawPackPrint3, PACK3_H, PACK3_W } from "@/lib/card-print3";
import { drawPack4, packReady } from "@/lib/card4";
import { PACK_CLIP } from "./live-pack";
import { useCards3 } from "./use-cards3";
import { useCards4 } from "./use-cards4";

const FACE_SIZE: Record<BoxFace, [number, number]> = {
  front: [BOX_W, BOX_H],
  back: [BOX_W, BOX_H],
  side: [BOX_D, BOX_H],
  lid: [BOX_W, BOX_D],
  inside: [BOX_W, BOX_D],
};

const faceCache = new Map<string, string>();

/** Printed faces as image URLs, drawn once per spec (and cached for the session). */
export function useBoxFaces(spec: BoxArtSpec, pxWidth: number) {
  // Cards 3.0: the same box print as the 3D box on the stage (card-print3 drawBoxFace3; same face sizes).
  const v3 = useCards3();
  const key = `${v3 ? "v3:" : ""}${JSON.stringify(spec)}`;
  const scale = Math.min(1, Math.max(0.45, (pxWidth * Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1)) / BOX_W));
  const [faces, setFaces] = useState<Partial<Record<BoxFace, string>>>(() => {
    const out: Partial<Record<BoxFace, string>> = {};
    for (const f of Object.keys(FACE_SIZE) as BoxFace[]) { const hit = faceCache.get(`${key}:${f}:${scale.toFixed(2)}`); if (hit) out[f] = hit; }
    return out;
  });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try { await document.fonts?.ready; } catch { /* fonts API missing: draw anyway */ }
      const out: Partial<Record<BoxFace, string>> = {};
      for (const f of Object.keys(FACE_SIZE) as BoxFace[]) {
        const ck = `${key}:${f}:${scale.toFixed(2)}`;
        let url = faceCache.get(ck);
        if (!url) {
          const [w, h] = FACE_SIZE[f];
          const c = document.createElement("canvas");
          c.width = Math.round(w * scale); c.height = Math.round(h * scale);
          const g = c.getContext("2d");
          if (!g) continue;
          g.scale(scale, scale);
          if (v3) drawBoxFace3(g, { ...spec, hitLabel: spec.hitLabel ?? "" }, f);
          else drawBoxFace(g, spec, f);
          url = c.toDataURL("image/jpeg", 0.92);
          faceCache.set(ck, url);
        }
        out[f] = url;
      }
      if (!cancelled) setFaces(out);
    })();
    return () => { cancelled = true; };
  }, [key, scale]); // eslint-disable-line react-hooks/exhaustive-deps
  return faces;
}

const packThumbCache = new Map<string, string>();
/** Thumbnails that already carry their own outline and light. */
const foilThumbs = new Set<string>();

/** A sealed pack drawn once to an image (the pack's print, crimps and gloss) — cheap enough for a box of 20. */
export function PackThumb({ spec, width, className = "", style }: { spec: BoxArtSpec; width: number; className?: string; style?: CSSProperties }) {
  const v3 = useCards3();
  const on4 = useCards4();
  const key = `${on4 ? "v4:" : v3 ? "v3:" : ""}${spec.design}:${spec.setName}:${spec.setNumber}:${spec.kind ?? spec.sport}`;
  const [url, setUrl] = useState(() => packThumbCache.get(key) ?? null);
  useEffect(() => {
    const hit = packThumbCache.get(key);
    if (hit) { setUrl(hit); return; }
    let cancelled = false;
    (async () => {
      try { await document.fonts?.ready; } catch { /* draw anyway */ }
      if (on4 && (await packReady(240))) {
        const f = document.createElement("canvas"), print = () => { const p = document.createElement("canvas"); p.width = PACK3_W; p.height = PACK3_H; drawPackPrint3(p.getContext("2d")!, spec, true); return p; };
        if (drawPack4(f, 240, 384, spec, `bt3:pack:${spec.design}:${spec.setName}:${spec.kind ?? spec.sport}:p`, print, [0.2, -0.1], 0) === true) { const u = f.toDataURL("image/png"); packThumbCache.set(key, u); foilThumbs.add(u); if (!cancelled) setUrl(u); return; }
      }
      const c = document.createElement("canvas");
      const k = 0.36;
      c.width = Math.round((v3 ? PACK3_W : PACK_PW) * k); c.height = Math.round((v3 ? PACK3_H : PACK_PH) * k);
      const g = c.getContext("2d");
      if (!g) return;
      g.scale(k, k);
      if (v3) drawPackPrint3(g, spec);
      else drawPackPrint(g, spec);
      const u = c.toDataURL("image/jpeg", 0.88);
      packThumbCache.set(key, u);
      if (!cancelled) setUrl(u);
    })();
    return () => { cancelled = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const height = Math.round((width * PACK_PH) / PACK_PW);
  if (url && foilThumbs.has(url)) return <div className={`relative ${className}`} style={{ width, height, background: `url(${url}) center / 100% 100%`, filter: "drop-shadow(0 10px 14px rgba(0,0,0,.55))", ...style }} />;
  return (
    <div className={`relative ${className}`} style={{ width, height, filter: "drop-shadow(0 10px 14px rgba(0,0,0,.55))", ...style }}>
      <div className="absolute inset-0" style={{ clipPath: PACK_CLIP, WebkitClipPath: PACK_CLIP, background: url ? `url(${url}) center / 100% 100%` : spec.setColor }} />
      {/* pillow shading + foil sheen so a thumbnail still reads as a puffy foil pack */}
      <div className="pointer-events-none absolute inset-0" style={{ clipPath: PACK_CLIP, WebkitClipPath: PACK_CLIP, background: "radial-gradient(ellipse 70% 55% at 45% 40%, rgba(255,255,255,.22), transparent 60%), linear-gradient(90deg, rgba(0,0,0,.35), transparent 14%, transparent 86%, rgba(0,0,0,.4)), linear-gradient(115deg, transparent 35%, rgba(255,255,255,.28) 48%, transparent 60%)", mixBlendMode: "screen" }} />
    </div>
  );
}

/** Sheen + edge falloff on a face, driven by the tilt variables (--tx/--ty on the box). */
function FaceLight({ angle = 115, shade = 0 }: { angle?: number; shade?: number }) {
  return (
    <>
      {/* a narrow, bright reflection of the key light that slides with the tilt (gloss board, not haze) */}
      <div className="pointer-events-none absolute inset-0" style={{
        background: `linear-gradient(${angle}deg, transparent 40%, rgba(255,255,255,.26) 47%, rgba(255,255,255,.08) 51%, transparent 57%)`,
        backgroundSize: "260% 260%",
        backgroundPosition: "calc(50% + var(--tx, 0) * 80%) calc(50% - var(--ty, 0) * 60%)",
        mixBlendMode: "screen",
      }} />
      {/* light falls off toward the bottom, like a box under a lamp */}
      <div className="pointer-events-none absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(255,255,255,.06), transparent 35%, rgba(0,0,0,${0.28 + shade}) 100%)`, mixBlendMode: "multiply" }} />
      {/* crisp card-stock edges */}
      <div className="pointer-events-none absolute inset-0" style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,.35), inset 0 0 0 1px rgba(255,255,255,.08), inset 0 -10px 18px -10px rgba(0,0,0,.6)" }} />
    </>
  );
}

/** Crinkled cellophane over a face: bright creases, edge glare and a prism tint. */
function Wrap({ on }: { on: number }) {
  if (on <= 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0" style={{ opacity: on, transition: "opacity 300ms ease" }}>
      <div className="absolute inset-0" style={{ background: "linear-gradient(160deg, rgba(255,255,255,.12), rgba(255,255,255,0) 35%, rgba(255,255,255,.07) 75%, rgba(255,255,255,0))" }} />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 64" preserveAspectRatio="none" style={{ mixBlendMode: "screen", opacity: 0.55 }}>
        <path d="M0 6 L22 12 L40 4 L63 10 L100 3" stroke="rgba(255,255,255,.6)" strokeWidth=".35" fill="none" />
        <path d="M0 58 L18 52 L37 60 L58 54 L81 61 L100 55" stroke="rgba(255,255,255,.5)" strokeWidth=".3" fill="none" />
        <path d="M6 0 L10 24 L4 48 L9 64" stroke="rgba(255,255,255,.35)" strokeWidth=".25" fill="none" />
        <path d="M94 0 L90 20 L96 44 L91 64" stroke="rgba(255,255,255,.35)" strokeWidth=".25" fill="none" />
        <path d="M30 18 L48 26 L70 20" stroke="rgba(255,255,255,.22)" strokeWidth=".2" fill="none" />
      </svg>
      <div className="absolute inset-0" style={{
        background: "linear-gradient(105deg, transparent 42%, rgba(255,150,220,.08) 47%, rgba(150,220,255,.1) 52%, rgba(255,240,170,.08) 57%, transparent 62%)",
        backgroundSize: "240% 240%",
        backgroundPosition: "calc(50% - var(--tx, 0) * 90%) calc(50% + var(--ty, 0) * 50%)",
        mixBlendMode: "color-dodge",
      }} />
    </div>
  );
}

export interface Box3DProps {
  spec: BoxArtSpec;
  /** Box width in CSS px. */
  width: number;
  /** Rotation in degrees (x: look down when negative, y: turn). */
  rx: number;
  ry: number;
  /** Lid: 0 shut → 1 open. */
  lid?: number;
  /** Shrink wrap opacity 0–1. */
  wrap?: number;
  /** Light pouring out of the open box. */
  glow?: string | null;
  /** Rendered inside the box, above the pack tops (e.g. packs rising). */
  children?: ReactNode;
  className?: string;
  /** Transition for rx/ry/lid in ms (0 = follow instantly). */
  ease?: number;
}

/** The box body. The parent supplies perspective and the --tx/--ty light variables. */
export function Box3D({ spec, width, rx, ry, lid = 0, wrap = 0, glow = null, children, className = "", ease = 0 }: Box3DProps) {
  const k = width / BOX_W;
  const W = width, H = BOX_H * k, D = BOX_D * k;
  const faces = useBoxFaces(spec, width);
  const bg = (f: BoxFace): CSSProperties => (faces[f] ? { backgroundImage: `url(${faces[f]})`, backgroundSize: "100% 100%" } : { background: "#11131a" });
  const face = (style: CSSProperties): CSSProperties => ({ position: "absolute", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", ...style });
  const inset = H * 0.1;
  const lidDeg = 90 + lid * 118;
  const t = ease ? `transform ${ease}ms cubic-bezier(.2,.8,.2,1)` : undefined;
  const innerWall = (w: number, transform: string): CSSProperties => ({ position: "absolute", width: w, height: H, left: (W - w) / 2, top: 0, transform, background: `linear-gradient(to top, ${spec.setColor}55, #0b0c11 55%, #050608)`, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" });

  return (
    <div className={`relative ${className}`} style={{ width: W, height: H, transformStyle: "preserve-3d", transform: `rotateX(${rx}deg) rotateY(${ry}deg)`, transition: t }}>
      {/* inner walls (face inward) and the pack tops sitting inside */}
      <div style={innerWall(W, `translateZ(${D / 2 - 1}px) rotateY(180deg)`)} />
      <div style={innerWall(W, `translateZ(${-D / 2 + 1}px)`)} />
      <div style={innerWall(D, `rotateY(90deg) translateZ(${-W / 2 + 1}px)`)} />
      <div style={innerWall(D, `rotateY(-90deg) translateZ(${-W / 2 + 1}px)`)} />
      <div style={face({ width: W, height: D, left: 0, top: (H - D) / 2, transform: `translate3d(0, ${-H / 2 + inset}px, 0) rotateX(90deg)`, ...bg("inside") })} />
      {glow && lid > 0.05 && (
        <div aria-hidden style={{ position: "absolute", width: W, height: D, left: 0, top: (H - D) / 2, transform: `translate3d(0, ${-H / 2 + inset - 1}px, 0) rotateX(90deg)`, background: `radial-gradient(ellipse at 50% 50%, ${glow}cc, ${glow}33 45%, transparent 75%)`, opacity: Math.min(1, lid * 1.4), mixBlendMode: "screen", pointerEvents: "none" }} />
      )}
      {children}

      {/* outer faces */}
      <div style={face({ width: W, height: H, left: 0, top: 0, transform: `translateZ(${D / 2}px)`, ...bg("front") })}><FaceLight /><Wrap on={wrap} /></div>
      <div style={face({ width: W, height: H, left: 0, top: 0, transform: `rotateY(180deg) translateZ(${D / 2}px)`, ...bg("back") })}><FaceLight angle={65} /><Wrap on={wrap} /></div>
      <div style={face({ width: D, height: H, left: (W - D) / 2, top: 0, transform: `rotateY(90deg) translateZ(${W / 2}px)`, ...bg("side"), filter: "brightness(.78) contrast(1.05)" })}><FaceLight angle={95} shade={0.12} /><Wrap on={wrap} /></div>
      <div style={face({ width: D, height: H, left: (W - D) / 2, top: 0, transform: `rotateY(-90deg) translateZ(${W / 2}px)`, ...bg("side"), filter: "brightness(.62) contrast(1.05)" })}><FaceLight angle={95} shade={0.2} /><Wrap on={wrap} /></div>
      <div style={face({ width: W, height: D, left: 0, top: (H - D) / 2, transform: `rotateX(-90deg) translateZ(${H / 2}px)`, background: "#050608" })} />

      {/* the lid: art on top, a printed underside, hinged on the back edge */}
      <div style={{ position: "absolute", width: W, height: D, left: 0, top: (H - D) / 2, transformStyle: "preserve-3d", transform: `translate3d(0, ${-H / 2}px, ${-D / 2}px) rotateX(${lidDeg}deg) translate3d(0, ${D / 2}px, 0)`, transition: t }}>
        <div style={face({ inset: 0, ...bg("lid"), filter: "brightness(1.12) contrast(1.04)" })}><FaceLight angle={140} shade={-0.2} /><Wrap on={wrap} /></div>
        <div style={face({ inset: 0, transform: "rotateX(180deg)", background: `radial-gradient(ellipse at 50% 60%, ${spec.setColor}44, #0b0c11 70%)` })}>
          <div className="absolute inset-[8%] flex items-center justify-center rounded-lg border" style={{ borderColor: `${spec.setColor}88` }}>
            <span className="font-display text-[11px] uppercase tracking-[0.4em]" style={{ color: "#e7c778", fontSize: Math.max(9, W * 0.05) }}>Pull a pack</span>
          </div>
        </div>
      </div>
    </div>
  );
}
