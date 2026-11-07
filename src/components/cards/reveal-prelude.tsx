/**
 * Card-specific build-ups before a big reveal in the pack rip: warp speed for
 * Nebula, a cracked blood-red screen with lava drips for Molten, glass shards
 * for Stained Glass, two gold heartbeats in the dark for a Black 1/1, and one
 * for each card type (neon flicker, comic blast, laurel, chrome + RC stamp,
 * lightning, snow). Plain 2D canvas, one full-screen layer.
 */
import { useEffect, useRef } from "react";
import type { Finish } from "@/lib/packs";
import type { CardType } from "@/lib/card-types";

export type RevealKind = "nebula" | "molten" | "glass" | "black" | "neon" | "boom" | "laurel" | "chrome" | "lightning" | "snow";

/** Build-up length per kind (ms). */
export const PRELUDE_MS: Record<RevealKind, number> = { black: 1500, nebula: 1500, molten: 1600, glass: 1400, neon: 1100, boom: 800, laurel: 1300, chrome: 1100, lightning: 900, snow: 1300 };

/** Burst colors after the flip. */
export const PRELUDE_COLORS: Record<RevealKind, string[]> = {
  glass: ["#ffb347", "#ff4d6d", "#3f7bff", "#2fe07a", "#fff3c4"], nebula: ["#b18cff", "#ff4fd8", "#5ee7ff", "#ffffff"],
  molten: ["#ff6a1a", "#ffb000", "#ff2d00", "#fff1b0"], black: ["#e7c778", "#fff1c4", "#b8913a", "#ffffff", "#bfe3ff"],
  neon: ["#ff4fd8", "#5ee7ff", "#ffffff"], boom: ["#ffd21f", "#ff2d55", "#ff7a1a", "#ffffff"], laurel: ["#e7c778", "#fff6dc"],
  chrome: ["#ffffff", "#cfd8e2", "#e7c778"], lightning: ["#9fe0ff", "#ffffff", "#3fa9ff"], snow: ["#ffffff", "#e8f4ff", "#ff3b3b", "#2fe07a"],
};

/** Which build-up a card gets, or null for the regular reveal. */
export function revealKindFor(finish: Finish, cardType: CardType | undefined): RevealKind | null {
  if (finish === "black") return "black";
  if (finish === "molten") return "molten";
  if (finish === "nebula") return "nebula";
  if (finish === "glass") return "glass";
  switch (cardType) {
    case "city": return "neon";
    case "boom": return "boom";
    case "milestone": return "laurel";
    case "rookie": return "chrome";
    case "duo": return "lightning";
    case "holiday": return "snow";
    default: return null;
  }
}

function rnd(seed: number) { let x = seed; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }

export function runPrelude(pre: HTMLCanvasElement, kind: RevealKind, ms: number): () => void {
  const pg = pre.getContext("2d")!;
  let stopped = false;
  {
  {
    const W0 = innerWidth, H0 = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    pre.width = W0 * dpr; pre.height = H0 * dpr; pg.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cx = W0 / 2, cy = H0 * 0.45; const r = rnd(7); const t0 = performance.now();
    const stars = Array.from({ length: 420 }, () => ({ a: r() * Math.PI * 2, z: 0.05 + r(), s: 0.5 + r() * 1.5, h: r() }));
    const cracks: Array<Array<[number, number]>> = []; for (let i = 0; i < 9; i++) { let x = cx, y = cy, a = (i / 9) * Math.PI * 2 + r() * 0.5; const pts: Array<[number, number]> = [[x, y]]; for (let k = 0; k < 14; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * (24 + r() * 30); y += Math.sin(a) * (24 + r() * 30); pts.push([x, y]); } cracks.push(pts); }
    const shards = Array.from({ length: 70 }, (_, i) => { const a = r() * Math.PI * 2; const d = Math.max(W0, H0) * (0.7 + r() * 0.5); return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, tx: cx + (r() - 0.5) * 220, ty: cy + (r() - 0.5) * 300, rot: r() * 6, s: 14 + r() * 26, c: ["#c8102e", "#1a3fb8", "#f2a516", "#13803a", "#6b1fa0", "#006bb6"][i % 6]! }; });
    const bolt: Array<[number, number]> = []; { let x = cx + 40, y = -20; while (y < H0 + 20) { bolt.push([x, y]); x += (r() - 0.5) * 70; y += 30 + r() * 40; } }
    const flakes = Array.from({ length: 260 }, () => ({ x: r() * W0, y: -r() * H0, v: 1 + r() * 3, s: 1 + r() * 3, w: r() * 6 }));
    const step = (now: number) => {
      const t = (now - t0) / ms; const T = (now - t0) / 1000;
      pg.clearRect(0, 0, W0, H0); pg.globalCompositeOperation = "source-over"; pg.globalAlpha = 1;
      if (kind === "nebula") {
        pg.fillStyle = "#020208"; pg.fillRect(0, 0, W0, H0); pg.globalCompositeOperation = "lighter";
        const speed = 0.2 + t * t * 3.5;
        for (const s0 of stars) { s0.z -= speed * 0.016; if (s0.z < 0.02) s0.z += 1; const k = 1 / s0.z; const x = cx + Math.cos(s0.a) * 40 * k, y = cy + Math.sin(s0.a) * 40 * k; const len = Math.min(400, speed * 30 * k); pg.strokeStyle = `hsla(${250 + s0.h * 80},90%,${70 + s0.h * 20}%,${Math.min(1, 0.2 + (1 - s0.z))})`; pg.lineWidth = s0.s * Math.min(3, k * 0.4); pg.beginPath(); pg.moveTo(x, y); pg.lineTo(x - Math.cos(s0.a) * len, y - Math.sin(s0.a) * len); pg.stroke(); }
        const g = pg.createRadialGradient(cx, cy, 0, cx, cy, 300); g.addColorStop(0, `rgba(180,120,255,${0.3 * t})`); g.addColorStop(1, "rgba(0,0,0,0)"); pg.fillStyle = g; pg.fillRect(0, 0, W0, H0);
        if (t > 0.88) { pg.fillStyle = `rgba(255,255,255,${(t - 0.88) / 0.12})`; pg.fillRect(0, 0, W0, H0); }
      } else if (kind === "molten") {
        const g = pg.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W0, H0)); g.addColorStop(0, `rgba(120,20,0,${0.6 + 0.4 * t})`); g.addColorStop(1, "rgba(8,0,0,.97)"); pg.fillStyle = g; pg.fillRect(0, 0, W0, H0);
        pg.globalCompositeOperation = "lighter"; pg.lineCap = "round";
        for (const c of cracks) { const n = Math.floor(c.length * Math.min(1, t * 1.3)); pg.beginPath(); for (let i = 0; i < n; i++) i ? pg.lineTo(c[i]![0], c[i]![1]) : pg.moveTo(c[i]![0], c[i]![1]); pg.strokeStyle = "rgba(255,90,10,.5)"; pg.lineWidth = 12; pg.shadowColor = "#ff5a0a"; pg.shadowBlur = 30; pg.stroke(); pg.strokeStyle = "#ffd27a"; pg.lineWidth = 3; pg.shadowBlur = 0; pg.stroke(); }
        for (let i = 0; i < 60; i++) { const x = (i * 97.3) % W0, y = H0 - ((T * (60 + (i % 7) * 20) + i * 53) % (H0 + 40)); pg.fillStyle = `rgba(255,${120 + (i % 5) * 20},40,.8)`; pg.beginPath(); pg.arc(x + Math.sin(T * 2 + i) * 10, y, 1.5 + (i % 3), 0, 7); pg.fill(); }
        // lava drips down the top of the screen
        for (let i = 0; i < 16; i++) { const x = (i + 0.5) * (W0 / 16) + Math.sin(i * 7) * 10; const len = Math.max(0, t * 1.4 - (i % 5) * 0.12) * (80 + (i * 37) % 120); pg.fillStyle = "#ff6a1a"; pg.shadowColor = "#ff5a0a"; pg.shadowBlur = 20; pg.fillRect(x - 3, 0, 6, len); pg.beginPath(); pg.arc(x, len, 6, 0, 7); pg.fill(); pg.shadowBlur = 0; }
      } else if (kind === "glass") {
        pg.fillStyle = "rgba(4,4,10,.92)"; pg.fillRect(0, 0, W0, H0); pg.globalCompositeOperation = "lighter";
        pg.save(); pg.translate(cx, cy); pg.rotate(T * 0.3); for (let i = 0; i < 14; i++) { pg.rotate(Math.PI / 7); const g = pg.createLinearGradient(0, 0, 0, -H0); g.addColorStop(0, `rgba(255,220,150,${0.25 * t})`); g.addColorStop(1, "rgba(255,220,150,0)"); pg.fillStyle = g; pg.beginPath(); pg.moveTo(0, 0); pg.lineTo(-40, -H0); pg.lineTo(40, -H0); pg.closePath(); pg.fill(); } pg.restore();
        pg.globalCompositeOperation = "source-over";
        const e = 1 - Math.pow(1 - Math.min(1, t * 1.15), 3);
        for (const sh of shards) { const x = sh.x + (sh.tx - sh.x) * e, y = sh.y + (sh.ty - sh.y) * e; pg.save(); pg.translate(x, y); pg.rotate(sh.rot * (1 - e)); pg.globalAlpha = 0.85 * (t > 0.9 ? (1 - t) / 0.1 : 1); pg.fillStyle = sh.c; pg.strokeStyle = "#0b0b0d"; pg.lineWidth = 3; pg.beginPath(); pg.moveTo(0, -sh.s); pg.lineTo(sh.s * 0.9, sh.s * 0.6); pg.lineTo(-sh.s * 0.8, sh.s * 0.7); pg.closePath(); pg.fill(); pg.stroke(); pg.globalAlpha *= 0.5; pg.fillStyle = "rgba(255,255,255,.5)"; pg.beginPath(); pg.moveTo(0, -sh.s); pg.lineTo(sh.s * 0.3, -sh.s * 0.2); pg.lineTo(-sh.s * 0.2, -sh.s * 0.1); pg.closePath(); pg.fill(); pg.restore(); }
      } else if (kind === "black") {
        pg.fillStyle = "#000"; pg.fillRect(0, 0, W0, H0);
        for (const beat of [0.25, 0.55]) { const k = (t - beat) / 0.25; if (k > 0 && k < 1) { pg.strokeStyle = `rgba(231,199,120,${0.6 * (1 - k)})`; pg.lineWidth = 2 + 6 * (1 - k); pg.shadowColor = "#e7c778"; pg.shadowBlur = 30; pg.beginPath(); pg.arc(cx, cy, 30 + k * 220, 0, 7); pg.stroke(); pg.shadowBlur = 0; } }
      } else if (kind === "neon") {
        pg.fillStyle = "#04030a"; pg.fillRect(0, 0, W0, H0);
        const on = Math.sin(T * 40) > 0.3 && Math.random() > 0.25; pg.globalCompositeOperation = "lighter";
        if (on || t > 0.75) { const g = pg.createRadialGradient(cx, cy, 0, cx, cy, 300); g.addColorStop(0, "rgba(255,79,216,.45)"); g.addColorStop(1, "rgba(0,0,0,0)"); pg.fillStyle = g; pg.fillRect(0, 0, W0, H0); }
        pg.strokeStyle = "rgba(180,200,255,.35)"; pg.lineWidth = 1; for (let i = 0; i < 140; i++) { const x = (i * 53.7 + T * 60) % W0, y = (i * 91.3 + T * 900) % H0; pg.beginPath(); pg.moveTo(x, y); pg.lineTo(x - 4, y + 22); pg.stroke(); }
      } else if (kind === "boom") {
        pg.fillStyle = "#ffd21f"; pg.fillRect(0, 0, W0, H0);
        pg.save(); pg.translate(cx, cy); for (let i = 0; i < 32; i++) { pg.rotate(Math.PI / 16); pg.fillStyle = i % 2 ? "#ff3b1f" : "#ff7a1a"; pg.beginPath(); pg.moveTo(0, 0); pg.lineTo(-90, -H0); pg.lineTo(90, -H0); pg.closePath(); pg.fill(); } pg.restore();
        pg.fillStyle = "rgba(120,0,40,.3)"; const rr = t * Math.max(W0, H0); for (let y = 0; y < H0; y += 16) for (let x = 0; x < W0; x += 16) { const d = Math.hypot(x - cx, y - cy); if (d < rr) { pg.beginPath(); pg.arc(x, y, Math.min(7, 1 + (rr - d) / 60), 0, 7); pg.fill(); } }
      } else if (kind === "laurel") {
        pg.fillStyle = "#050507"; pg.fillRect(0, 0, W0, H0); pg.globalCompositeOperation = "lighter";
        pg.save(); pg.translate(cx, cy); pg.rotate(T * 0.25); for (let i = 0; i < 18; i++) { pg.rotate(Math.PI / 9); pg.fillStyle = `rgba(231,199,120,${0.12 * t})`; pg.beginPath(); pg.moveTo(0, 0); pg.lineTo(-30, -H0); pg.lineTo(30, -H0); pg.closePath(); pg.fill(); } pg.restore();
        pg.globalCompositeOperation = "source-over"; const n = Math.floor(13 * Math.min(1, t * 1.2));
        for (const side of [-1, 1]) for (let i = 0; i < n; i++) { const a = Math.PI / 2 + side * (0.35 + (i / 12) * 2.3); const x = cx + Math.cos(a) * 140, y = cy + Math.sin(a) * 150; pg.save(); pg.translate(x, y); pg.rotate(a + side * 0.9 + Math.PI / 2); pg.fillStyle = "#e7c778"; pg.shadowColor = "#e7c778"; pg.shadowBlur = 14; pg.beginPath(); pg.ellipse(0, 0, 7, 18, 0, 0, 7); pg.fill(); pg.restore(); }
      } else if (kind === "chrome") {
        pg.fillStyle = "#0b0d12"; pg.fillRect(0, 0, W0, H0);
        const x = -W0 + t * W0 * 2.4; const g = pg.createLinearGradient(x - 200, 0, x + 200, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(230,240,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)"); pg.save(); pg.transform(1, 0, -0.4, 1, 0, 0); pg.fillStyle = g; pg.fillRect(x - 200, 0, 400, H0); pg.restore();
        if (t > 0.6) { const k = Math.min(1, (t - 0.6) / 0.2); const sc = 3 - 2 * k; pg.save(); pg.translate(cx, cy); pg.scale(sc, sc); pg.globalAlpha = k; pg.fillStyle = "#e7c778"; pg.font = "120px 'Bebas Neue', Impact"; pg.textAlign = "center"; pg.textBaseline = "middle"; pg.shadowColor = "#e7c778"; pg.shadowBlur = 30; pg.fillText("RC", 0, 0); pg.restore(); }
      } else if (kind === "lightning") {
        pg.fillStyle = "rgba(3,5,12,.94)"; pg.fillRect(0, 0, W0, H0);
        const n = Math.floor(bolt.length * Math.min(1, t * 2)); pg.globalCompositeOperation = "lighter"; pg.lineJoin = "round";
        for (const [lw, c] of [[22, "rgba(120,200,255,.25)"], [8, "rgba(180,230,255,.7)"], [3, "#ffffff"]] as const) { pg.beginPath(); for (let i = 0; i < n; i++) i ? pg.lineTo(bolt[i]![0], bolt[i]![1]) : pg.moveTo(bolt[i]![0], bolt[i]![1]); pg.strokeStyle = c; pg.lineWidth = lw; pg.shadowColor = "#9fe0ff"; pg.shadowBlur = 30; pg.stroke(); }
        if (t > 0.5 && t < 0.6) { pg.fillStyle = "rgba(200,235,255,.6)"; pg.fillRect(0, 0, W0, H0); }
      } else if (kind === "snow") {
        pg.fillStyle = "rgba(4,16,12,.94)"; pg.fillRect(0, 0, W0, H0);
        for (const f of flakes) { f.y += f.v * 2; if (f.y > H0) f.y = -10; pg.fillStyle = "rgba(255,255,255,.85)"; pg.beginPath(); pg.arc(f.x + Math.sin(T * 2 + f.w) * 12, f.y, f.s, 0, 7); pg.fill(); }
        const cols = ["#ff3b3b", "#ffd21f", "#2fe07a", "#3fa9ff", "#ff7ad9"]; const n = Math.floor(24 * t);
        for (let i = 0; i < n; i++) { const a = (i / 24) * Math.PI * 2; const x = cx + Math.cos(a) * 170, y = cy + Math.sin(a) * 230; pg.fillStyle = cols[i % 5]!; pg.shadowColor = cols[i % 5]!; pg.shadowBlur = 20; pg.beginPath(); pg.ellipse(x, y, 7, 10, 0, 0, 7); pg.fill(); pg.shadowBlur = 0; }
      }
      if (!stopped && now - t0 < ms) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  }
  return () => { stopped = true; };
}

/** The build-up layer: fixed over the screen, under the card (put it before the card in the DOM). */
export function RevealPrelude({ kind, ms }: { kind: RevealKind; ms: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    return runPrelude(c, kind, ms);
  }, [kind, ms]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 h-[100dvh] w-screen" style={{ animation: `preludeFade ${ms + 600}ms ease-out forwards` }} />;
}
