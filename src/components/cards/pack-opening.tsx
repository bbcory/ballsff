/**
 * The pack opening: a foil pack in the set's design that tilts and floats. Pull
 * anywhere to rip it: the tear follows your finger with a jagged edge, foil shards
 * fly off, light spills out and the cards rise as the wrapper opens. Cards come out
 * one at a time, the Multiplier first and the best card last. Each reveal scales
 * with its finish, and the last card (Chrome or better) is a slow roll: it comes out
 * of its sleeve in stops before it lands. The summary shows the best card as the
 * hero and what the pack did for you. Skip jumps to the summary.
 */
import { ShareButton } from "@/components/chat/share-button";
import { setCardShare } from "./card-share";
import { setCardImage } from "@/lib/card-art";
import { useAuth } from "@/lib/auth";
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, ArrowUpCircle, ChevronRight, Layers, Lock, RotateCcw, UserPlus, X } from "lucide-react";

import { maybeAskRating } from "@/lib/rate-prompt";
import { DUPE_POINTS, FINISH_LABEL, PACK_KIND_LABEL, finishRank, multiplierStat, type CardSetInfo, type Finish, type PackKind } from "@/lib/packs";
import { CARD_TIERS, TIER_LABEL, TIER_XP, tierFor, tierIndex } from "@/lib/cards";
import { cardPoints } from "@/lib/binder-value";
import { collectionMap, distinctForValue } from "@/lib/card-trade";
import { getCardWanters } from "@/lib/card-trades.functions";
import { binderQuery } from "@/lib/packs-queries";
import { openTradeBuilder } from "./trades/trade-ui";
import { FOILS } from "@/lib/card-materials";
import { haptic } from "@/lib/haptics";
import { boom, charge, chime, clink, rip, tick } from "@/lib/card-sound";
import type { openPackFn } from "@/lib/packs.functions";
import { CardBackCanvas, MultiplierArt, SetCardArt, packSpec, specFromMultiplier, specFromSetCard } from "./set-card-art";
import { PACK_CLIP, PackGloss, PackStage, usePackFrames } from "./live-pack";
import { useReducedMotion } from "./card-art-view";
import { celebrateLevelUp } from "./card-celebrations";
import { PRELUDE_COLORS, PRELUDE_MS, RevealPrelude, revealKindFor } from "./reveal-prelude";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { useQuery } from "@tanstack/react-query";
import { myLockerQuery } from "@/lib/cards-queries";
import { Button } from "@/components/ui/button";
import { useCards3 } from "./use-cards3";
import { roomSupported } from "./room/room-lazy";
import type { Opening3DApi } from "./room/pack-opening-3d";

/** Cards 3.0: the pack opens in 3D on the Card Room's table (three.js loads only then). */
const PackOpening3D = lazy(() => import("./room/pack-opening-3d"));

export type PackResult = Awaited<ReturnType<typeof openPackFn>>;
type Opened = PackResult["cards"][number];

type Item = { kind: "card"; card: Opened } | { kind: "multiplier"; m: NonNullable<PackResult["multiplier"]> };

const PRISM = ["#ff9ad5", "#9ad7ff", "#b6ffcf", "#fff2a6", "#c9a6ff"];
const FINISH_COLORS: Record<Finish, string[]> = {
  base: ["#ffffff", "#c9d1da"],
  holo: PRISM,
  refractor: PRISM,
  ice: ["#e8f8ff", "#bfefff", "#ffffff", "#9ad7ff"],
  goldfoil: ["#fff1b3", "#ffd766", "#d4a32a", "#ffffff"],
  super: ["#ff9adf", "#9ad7ff", "#fff2a6", "#ffffff", "#c9a6ff"],
  moment: ["#fff0b8", "#f5cd57", "#ffffff", "#c99a22", "#ffe48a"],
  glass: ["#ffb347", "#ff4d6d", "#3f7bff", "#2fe07a", "#fff3c4"],
  nebula: ["#b18cff", "#ff4fd8", "#5ee7ff", "#ffffff"],
  molten: ["#ff6a1a", "#ffb000", "#ff2d00", "#fff1b0"],
  black: ["#e7c778", "#fff1c4", "#ffffff", "#bfe3ff", "#b8913a"],
};
/** Reveal weight: 0 quick flip … 3 the room goes dark first. */
const weight = (f: Finish | "multiplier") => (f === "multiplier" ? 0 : FOILS[f].reveal);

/* --------------------------------------------------------------- particles */

/** A one-shot particle burst over the whole screen. */
function Burst({ colors, count, power = 1 }: { colors: string[]; count: number; power?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = window.innerWidth * dpr;
    c.height = window.innerHeight * dpr;
    const g = c.getContext("2d");
    if (!g) return;
    g.scale(dpr, dpr);
    const cx = window.innerWidth / 2, cy = window.innerHeight * 0.42;
    const parts = Array.from({ length: count }, () => {
      const a = Math.random() * Math.PI * 2;
      const v = (4 + Math.random() * 10) * power;
      return { x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3 * power, r: 1.5 + Math.random() * 3.5, c: colors[Math.floor(Math.random() * colors.length)]!, life: 1, spin: Math.random() * 6, rect: Math.random() < 0.5 };
    });
    let raf = 0;
    const tick = () => {
      g.clearRect(0, 0, c.width, c.height);
      let alive = false;
      for (const p of parts) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.vx *= 0.985; p.life -= 0.012; p.spin += 0.2;
        g.globalAlpha = Math.max(0, p.life);
        g.fillStyle = p.c;
        if (p.rect) {
          g.save(); g.translate(p.x, p.y); g.rotate(p.spin); g.fillRect(-p.r, -p.r / 2, p.r * 2.2, p.r); g.restore();
        } else {
          g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
        }
      }
      if (alive) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [colors, count, power]);
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[3] h-full w-full" aria-hidden />;
}

/* -------------------------------------------------------------- the pack */

/** Foil shards thrown off the tear. One small canvas, drawn only while shards are alive. */
type ShardApi = { emit: (x: number, y: number, n: number, power?: number, mote?: boolean) => void };
function useShards(colors: string[], on: boolean) {
  const ref = useRef<HTMLCanvasElement>(null);
  const parts = useRef<Array<{ x: number; y: number; vx: number; vy: number; s: number; rot: number; vr: number; life: number; c: string; mote: boolean }>>([]);
  const raf = useRef(0);
  const palette = useRef(colors);
  palette.current = colors;
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const api = useRef<ShardApi>({
    emit: (x, y, n, power = 1, mote = false) => {
      const c = ref.current;
      if (!c || !on) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      for (let i = 0; i < n && parts.current.length < 220; i += 1) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const a = (Math.random() * 0.9 + 0.15) * side;
        const v = (2 + Math.random() * 5.5) * power;
        const c0 = palette.current[Math.floor(Math.random() * palette.current.length)] ?? "#fff";
        // Motes: small sparks of light that drift up out of the open pack.
        if (mote) parts.current.push({ x: x + (Math.random() - 0.5) * 70, y, vx: (Math.random() - 0.5) * 1.2, vy: -(1.2 + Math.random() * 2.6) * power, s: 1 + Math.random() * 2.2, rot: 0, vr: 0, life: 1, c: Math.random() < 0.5 ? "#ffffff" : c0, mote: true });
        else parts.current.push({ x, y, vx: Math.sin(a) * v * 1.4, vy: -Math.random() * 3.5 * power - 0.5, s: 2.5 + Math.random() * 5, rot: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.5, life: 1, c: c0, mote: false });
      }
      if (raf.current) return;
      const g = c.getContext("2d");
      if (!g) return;
      const tick = () => {
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, w, h);
        parts.current = parts.current.filter((p) => p.life > 0);
        for (const p of parts.current) {
          if (p.mote) {
            p.x += p.vx + Math.sin(p.life * 9 + p.s) * 0.4; p.y += p.vy; p.vy *= 0.985; p.life -= 0.016;
            g.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
            g.fillStyle = p.c; g.shadowColor = p.c; g.shadowBlur = 8;
            g.beginPath(); g.arc(p.x, p.y, p.s, 0, 6.3); g.fill();
            g.shadowBlur = 0;
            continue;
          }
          p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.vx *= 0.985; p.rot += p.vr; p.life -= 0.02;
          g.save();
          g.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
          g.translate(p.x, p.y); g.rotate(p.rot);
          g.fillStyle = p.c;
          g.beginPath(); g.moveTo(-p.s, p.s * 0.6); g.lineTo(p.s, p.s * 0.3); g.lineTo(0, -p.s); g.closePath(); g.fill();
          // A bright edge so each shard reads as foil catching the light.
          g.globalAlpha *= 0.7; g.strokeStyle = "#ffffff"; g.lineWidth = 0.6; g.stroke();
          g.restore();
        }
        if (parts.current.length) raf.current = requestAnimationFrame(tick);
        else { raf.current = 0; g.clearRect(0, 0, w, h); }
      };
      raf.current = requestAnimationFrame(tick);
    },
  });
  return [ref, api.current] as const;
}

const TEAR_STEPS = 22;

/**
 * The torn edge of the wrapper: the foil lining shows through as a silver strip, with a
 * frayed white fringe. Drawn inside each half (the half's clip keeps just its side), so
 * the lining moves with the half as it peels away.
 */
function TornLining({ line, width, height, progress }: { line: string; width: number; height: number; progress: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`lin${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6f8fb" />
          <stop offset=".22" stopColor="#9aa3b1" />
          <stop offset=".45" stopColor="#ffffff" />
          <stop offset=".7" stopColor="#7f8896" />
          <stop offset="1" stopColor="#e9edf2" />
        </linearGradient>
      </defs>
      <polyline points={line} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={9 + progress * 4} strokeLinejoin="bevel" style={{ mixBlendMode: "multiply", filter: "blur(3px)" }} opacity={0.5} />
      <polyline points={line} fill="none" stroke={`url(#lin${id})`} strokeWidth={5 + progress * 4} strokeLinejoin="bevel" strokeLinecap="round" />
      <polyline points={line} fill="none" stroke="rgba(255,255,255,.9)" strokeWidth={1.4} strokeDasharray="2 3 1 4" strokeLinejoin="bevel" />
    </svg>
  );
}

function SealedPack({
  set,
  sport,
  ready,
  bestFinish,
  onOpened,
}: {
  set: CardSetInfo;
  sport: PackKind;
  ready: boolean;
  bestFinish: Finish | null;
  onOpened: () => void;
}) {
  const reduced = useReducedMotion();
  const width = Math.min(260, Math.round((typeof window === "undefined" ? 360 : window.innerWidth) * 0.66));
  const height = Math.round((width * 1600) / 1000);
  const leftRef = useRef<HTMLCanvasElement>(null);
  const rightRef = useRef<HTMLCanvasElement>(null);
  const tiltRef = useRef<{ x: number; y: number } | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  usePackFrames(packSpec(set, sport), width, height, [leftRef, rightRef], tiltRef, !reduced);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [shook, setShook] = useState(false);
  const [done, setDone] = useState(false);
  const start = useRef<number | null>(null);
  const lastBuzz = useRef(0);
  const moment = bestFinish === "moment";
  const hit = bestFinish ? weight(bestFinish) : 0;
  const glow = bestFinish ? FINISH_COLORS[bestFinish][1] ?? "#ffffff" : "#ffffff";

  // The tear never waits on the server: once the pull counts, the line runs to the bottom
  // in one smooth motion. If the cards aren't here yet the open pack glows until they are.
  const [ripped, setRipped] = useState(false);
  const [torn, setTorn] = useState(false);
  const rippedRef = useRef(false);
  const tornRef = useRef(false);
  const doneRef = useRef(false);
  const readyRef = useRef(ready);
  const progressRef = useRef(0);
  const anim = useRef(0);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // The tear line wanders with your finger: one sideways offset per step down the pack,
  // plus a fixed zigzag so the edge looks torn, not cut.
  const wander = useRef<number[]>(Array.from({ length: TEAR_STEPS + 1 }, () => 0));
  const reached = useRef(0);
  const jag = useMemo(() => Array.from({ length: TEAR_STEPS + 1 }, (_, i) => (i === 0 ? 0 : (i % 2 ? 1 : -1) * (3.5 + Math.random() * 6))), []);
  const [shardRef, shards] = useShards([set.color, "#ffffff", "#dfe6ee", glow], !reduced);
  // The card that rises out of the pack grows into the first card of the reveal (same size, same spot).
  const stackW = Math.round(width * 0.74);
  const revealW = Math.min(300, Math.round((typeof window === "undefined" ? 360 : window.innerWidth) * 0.72));
  const growTo = revealW / stackW;
  // While the pack is open and the cards are on their way, light keeps drifting up out of it.
  useEffect(() => {
    if (!torn || done || reduced) return;
    const id = setInterval(() => shards.emit(width * 0.9, height * 0.42, 3, 1, true), 90);
    return () => clearInterval(id);
  }, [torn, done, reduced]); // eslint-disable-line react-hooks/exhaustive-deps
  const tipAt = (p: number) => {
    const f = Math.max(0, Math.min(1, p)) * TEAR_STEPS;
    const i = Math.min(TEAR_STEPS - 1, Math.floor(f));
    const k = f - i;
    const xa = wander.current[i]! + jag[i]!, xb = wander.current[i + 1]! + jag[i + 1]!;
    return { x: width / 2 + xa + (xb - xa) * k, y: Math.max(0, Math.min(1, p)) * height };
  };
  /** Fill the wander for every step the tear has newly passed. */
  const extendTo = (p: number, dx: number) => {
    const upto = Math.min(TEAR_STEPS, Math.ceil(p * TEAR_STEPS));
    for (let i = reached.current + 1; i <= upto; i += 1) wander.current[i] = wander.current[i - 1]! * 0.55 + dx * 0.45;
    reached.current = Math.max(reached.current, upto);
  };
  const lastDx = useRef(0);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    setProgress(1);
    haptic(moment || hit >= 2 ? "success" : "medium");
    shards.emit(width * 0.9, height * 0.55, 46, 1.5);
    if (hit >= 2) boom();
    setTimeout(onOpened, reduced ? 150 : 600);
  };

  // Any touch counts: a swipe in any direction, a short drag, or a tap.
  const startX = useRef(0);
  const startAt = useRef(0);
  const armed = useRef(false);
  const shake = () => {
    if (!moment || shook || reduced || shaking) return;
    setShaking(true);
    haptic("warning");
    setTimeout(() => { setShaking(false); setShook(true); }, 950);
  };
  const completeTear = () => {
    if (rippedRef.current || doneRef.current) return;
    rippedRef.current = true;
    armed.current = true;
    setRipped(true);
    setDragging(false);
    rip();
    haptic("medium");
    // The rest of the line drifts back toward the middle.
    for (let i = reached.current + 1; i <= TEAR_STEPS; i += 1) wander.current[i] = wander.current[i - 1]! * 0.82;
    reached.current = TEAR_STEPS;
    const from = progressRef.current;
    const t0 = performance.now();
    const dur = reduced ? 0 : 220 + (1 - from) * 200;
    let last = from;
    const step = (now: number) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      const eased = 1 - (1 - k) ** 3;
      const p = from + (1 - from) * eased;
      progressRef.current = p;
      setProgress(p);
      if (p - last > 0.04) { const tip = tipAt(p); shards.emit(tip.x + width * 0.4, tip.y + height * 0.2, 5); last = p; }
      if (k < 1) anim.current = requestAnimationFrame(step);
      else { tornRef.current = true; setTorn(true); if (readyRef.current) finish(); }
    };
    anim.current = requestAnimationFrame(step);
  };
  const begin = (e: PointerEvent<HTMLDivElement>) => {
    if (done || rippedRef.current) return;
    shake(); // a Moment fights back, but the pull still counts
    e.currentTarget.setPointerCapture?.(e.pointerId);
    start.current = e.clientY;
    startX.current = e.clientX;
    startAt.current = performance.now();
    setDragging(true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    setTilt({ rx: (0.5 - py) * 14, ry: (px - 0.5) * 18 });
    tiltRef.current = { x: (px - 0.5) * 2, y: (0.5 - py) * 2 };
    if (!dragging || start.current == null || done || rippedRef.current) return;
    const dist = Math.max(Math.abs(e.clientY - start.current), Math.abs(e.clientX - startX.current));
    // The tear follows the pull; past halfway it lets go and runs to the bottom by itself.
    const prev = progressRef.current;
    const p = Math.max(prev, Math.max(0, Math.min(1, dist / (height * 0.3))));
    lastDx.current = Math.max(-width * 0.13, Math.min(width * 0.13, e.clientX - startX.current));
    extendTo(p, lastDx.current);
    progressRef.current = p;
    setProgress(p);
    if (p > 0.08) armed.current = true;
    if (p - prev > 0.012) { const tip = tipAt(p); shards.emit(tip.x + width * 0.4, tip.y + height * 0.2, Math.ceil((p - prev) * 60)); }
    if (p - lastBuzz.current > 0.08) { lastBuzz.current = p; haptic("light"); tick(0.12); }
    if (p >= 0.5) completeTear();
  };
  const end = (e?: PointerEvent<HTMLDivElement>) => {
    const tapped = e && start.current != null && performance.now() - startAt.current < 350 && Math.hypot(e.clientX - startX.current, e.clientY - start.current) < 10;
    setDragging(false);
    start.current = null;
    if (done || rippedRef.current) return;
    if (tapped) armed.current = true; // a tap rips it too
    if (!armed.current) { progressRef.current = 0; reached.current = 0; setProgress(0); lastBuzz.current = 0; return; }
    completeTear();
  };

  useEffect(() => {
    readyRef.current = ready;
    if (ready && tornRef.current) finish();
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // The torn edge down to the tip, then straight to the bottom (both halves share it,
  // so there is no gap below the tip until they part).
  const edge = useMemo(() => {
    const pts: Array<[number, number]> = [[width / 2, 0]];
    const full = Math.floor(progress * TEAR_STEPS);
    for (let i = 1; i <= full; i += 1) pts.push([width / 2 + wander.current[i]! + jag[i]!, (i / TEAR_STEPS) * height]);
    const tip = tipAt(progress);
    if (progress > 0 && progress < 1) pts.push([tip.x, tip.y]);
    return { pts, tipX: progress > 0 ? tip.x : width / 2, tipY: tip.y };
  }, [progress, width, height]); // eslint-disable-line react-hooks/exhaustive-deps
  const poly = (side: -1 | 1) => {
    const outer = side < 0 ? 0 : width;
    const path = edge.pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ");
    return `polygon(${outer}px 0px, ${path}, ${edge.tipX.toFixed(1)}px ${height}px, ${outer}px ${height}px)`;
  };
  const line = edge.pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

  const halfStyle = (side: -1 | 1): CSSProperties => {
    // Pulling opens a V from the top; once torn the halves swing wider to show the cards.
    const open = done ? 1 : progress;
    const wide = torn && !done ? 1 : 0;
    return {
      position: "absolute",
      inset: 0,
      clipPath: poly(side),
      WebkitClipPath: poly(side),
      transformOrigin: "50% 100%",
      // Done: each half kicks out, then drops with weight, tumbling a little as it falls.
      transform: done
        ? `translateX(${side * 78}%) translateY(150%) rotate(${side * 62}deg) rotateY(${side * 25}deg)`
        : `rotate(${side * (open * 5 + wide * 8)}deg)`,
      opacity: done ? 0 : 1,
      transition: done ? "transform 820ms cubic-bezier(.5,-0.25,.85,.45), opacity 380ms ease 420ms" : torn ? "transform 420ms cubic-bezier(.2,1.3,.4,1)" : dragging || ripped ? "none" : "transform 300ms ease",
    };
  };

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative ${!reduced && !dragging && !ripped && !done ? "animate-[packFloat_3.4s_ease-in-out_infinite]" : ""} ${shaking ? "animate-[packShake_950ms_ease-in-out]" : ""}`}
        style={{ width, height, perspective: 1200, touchAction: "none", isolation: "isolate" }}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={() => end()}
        onPointerLeave={() => { if (!dragging) { setTilt({ rx: 0, ry: 0 }); tiltRef.current = null; } }}
      >
        {!done && <PackStage color={set.color} floating={!reduced && !dragging && !ripped} />}
        {/* A big card inside throws light out the back once the pack is open. */}
        {ripped && hit >= 2 && !reduced && (
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[230%] w-[230%] animate-[beamSpin_7s_linear_infinite]"
            style={{ background: `repeating-conic-gradient(from 0deg, ${glow}55 0deg 6deg, transparent 6deg 20deg)`, maskImage: "radial-gradient(circle, black 18%, transparent 60%)", WebkitMaskImage: "radial-gradient(circle, black 18%, transparent 60%)" }} />
        )}
        <div
          className="relative h-full w-full"
          style={{
            transformStyle: "preserve-3d",
            // The film stretches a touch as you pull, then snaps back once it gives.
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${ripped || done ? 1 : 1 - progress * 0.012}, ${ripped || done ? 1 : 1 + progress * 0.03})`,
            transformOrigin: "50% 100%",
            transition: ripped ? "transform 260ms cubic-bezier(.2,1.6,.4,1)" : "transform 120ms linear",
            filter: `drop-shadow(0 30px 40px rgba(0,0,0,0.6))${shaking || (ripped && hit >= 2) ? ` drop-shadow(0 0 40px ${glow})` : ""}`,
          }}
        >
          {/* Light spilling out of the tear, following its line. */}
          {progress > 0 && !done && (
            <>
              {/* A soft halo in the best card's color, then a thin white-hot core along the tear. */}
              <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden style={{ overflow: "visible", filter: "blur(7px)", opacity: 0.75 }}>
                <polyline points={line} fill="none" stroke={glow} strokeWidth={10 + progress * 8} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden style={{ overflow: "visible", filter: "blur(1.5px)" }}>
                <polyline points={line} fill="none" stroke="#ffffff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </>
          )}
          {/* Once it's open: a fan of light out of the top of the pack, breathing while the cards arrive. */}
          {torn && !done && !reduced && (
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-34%] h-[80%] w-[150%] -translate-x-1/2 bb-pulse"
              style={{ background: `conic-gradient(from -32deg at 50% 100%, transparent 0deg, ${glow}55 16deg, #ffffff99 32deg, ${glow}55 48deg, transparent 64deg, transparent 360deg)`, maskImage: "linear-gradient(to top, black 8%, transparent 90%)", WebkitMaskImage: "linear-gradient(to top, black 8%, transparent 90%)", filter: "blur(4px)" }} />
          )}
          {/* The cards inside: they rise out as the wrapper opens. */}
          <div
            aria-hidden
            className="absolute left-1/2 top-[9%] w-[74%] overflow-hidden rounded-[5.6%]"
            style={{
              // Open: it keeps creeping up while the cards are fetched, then grows into the first reveal card.
              transform: `translateX(-50%) translateY(${done ? 13 : torn ? -24 : ripped ? -6 : 4}%) scale(${done ? growTo : 1})`,
              opacity: ripped ? 1 : 0,
              zIndex: done ? 5 : undefined,
              transition: done ? "transform 560ms cubic-bezier(.2,.9,.2,1)" : torn ? "transform 2600ms cubic-bezier(.1,.6,.2,1), opacity 200ms ease" : "transform 420ms cubic-bezier(.2,1.2,.4,1), opacity 200ms ease",
              boxShadow: done ? "0 24px 30px rgba(0,0,0,0.55)" : `0 0 34px ${glow}aa`,
              aspectRatio: "1000 / 1400",
              background: `radial-gradient(circle at 50% 45%, ${set.color}66, #0b0b0f 70%)`,
            }}
          >
            <CardBackCanvas set={set} width={stackW} />
          </div>
          {/* The wrapper, torn along the line: each half shows its side of the same live frame. */}
          <div style={halfStyle(-1)}><canvas ref={leftRef} aria-hidden className="absolute inset-0 block" style={{ width, height, clipPath: PACK_CLIP }} /><PackGloss tilt={tiltRef} live={!reduced && !done} />{progress > 0 && <TornLining line={line} width={width} height={height} progress={progress} />}</div>
          <div style={halfStyle(1)}><canvas ref={rightRef} aria-hidden className="absolute inset-0 block" style={{ width, height, clipPath: PACK_CLIP }} /><PackGloss tilt={tiltRef} live={!reduced && !done} />{progress > 0 && <TornLining line={line} width={width} height={height} progress={progress} />}</div>
          {/* The torn edge itself: a white-hot line with a spark at the tip. */}
          {progress > 0 && !torn && !done && (
            <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden style={{ overflow: "visible" }}>
              <polyline points={line} fill="none" stroke="#ffffff" strokeWidth={2.5} strokeLinejoin="bevel" style={{ filter: `drop-shadow(0 0 5px ${glow})` }} />
              <circle cx={edge.tipX} cy={edge.tipY} r={5 + progress * 3} fill="#ffffff" style={{ filter: `drop-shadow(0 0 10px ${glow}) drop-shadow(0 0 18px ${glow})` }} />
            </svg>
          )}
        </div>
        {/* Foil shards. The canvas is larger than the pack so they can fly past its edges. */}
        <canvas ref={shardRef} aria-hidden className="pointer-events-none absolute" style={{ left: "-40%", top: "-20%", width: "180%", height: "140%" }} />
        {done && !reduced && <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 animate-[burstFlash_700ms_ease-out_forwards] rounded-full" style={{ background: `radial-gradient(circle, ${glow}, transparent 70%)` }} />}
      </div>
      <p className="mt-6 min-h-5 text-center text-sm font-semibold text-white/80">
        {done ? "" : shaking ? "Something big is in here…" : ripped ? "" : progress > 0.05 ? "Keep pulling…" : "Swipe or tap the pack to rip it"}
      </p>
      {!done && !ripped && (
        <button type="button" onClick={completeTear} className="mt-2 text-[12px] font-semibold uppercase tracking-widest text-white/50 underline-offset-4 hover:underline">
          Open it
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- close-up */

/** One pulled card, full screen: drag to tilt it under the light, flip it to read the back. */
function CardCloseUp({ item, set, result, onClose, share }: { item: Item; set: CardSetInfo; result: PackResult; onClose: () => void; share: (c: Opened) => ReactNode }) {
  const [flipped, setFlipped] = useState(false);
  const w = Math.min(330, Math.round((typeof window === "undefined" ? 360 : window.innerWidth) * 0.8));
  const cap = captionFor(item, result);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const c = item.kind === "card" ? item.card : null;
  const finishLine = c
    ? `${c.duplicate ? "Spare · " : ""}${FINISH_LABEL[c.finish]}${c.finish !== "black" && c.serial && c.printRun ? ` · #${c.serial}/${c.printRun}` : ""} · BB ${c.bbScore.toFixed(1)}`
    : null;
  return (
    <div className="absolute inset-0 z-[8] flex flex-col bg-black/92 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Card close-up">
      <div className="flex shrink-0 items-center justify-between px-4 pt-[max(0.75rem,var(--safe-top))]">
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/50">Drag to tilt</p>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white active:bg-white/20">
          <X className="h-5 w-5" />
        </button>
      </div>
      {/* Tap the empty space around the card to go back. */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div style={{ width: w }}>
          {item.kind === "card" ? <SetCardArt spec={specFromSetCard(item.card)} width={w} interactive flipped={flipped} /> : <MultiplierArt spec={specFromMultiplier(item.m, set)} width={w} interactive />}
        </div>
        <p className="mt-4 text-center font-display text-2xl uppercase leading-none text-white">{c ? c.name : cap.title}</p>
        <p className="mt-1.5 text-center text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: c ? FINISH_COLORS[c.finish][1] : "#f1d27a" }}>{finishLine ?? cap.sub}</p>
        {c && <p className="mt-1 text-center text-[11px] text-white/55">{cap.sub}</p>}
        <div className="mt-4 flex items-center gap-2">
          {c && (
            <button type="button" onClick={() => setFlipped((f) => !f)} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/12 px-4 text-xs font-bold uppercase tracking-wide text-white active:bg-white/20">
              <RotateCcw className="h-4 w-4" /> {flipped ? "Front" : "Flip"}
            </button>
          )}
          {c && share(c)}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- the reveal */

function captionFor(item: Item, result: PackResult) {
  if (item.kind === "multiplier") {
    const stat = multiplierStat(item.m.sport, item.m.stat);
    return { title: `${stat?.label ?? item.m.stat} ×${item.m.strength}`, sub: `${FINISH_LABEL[item.m.finish]} Multiplier · place it on a Player Card for his next game` };
  }
  const c = item.card;
  const gain = result.gains[c.athleteId];
  const lines: string[] = [];
  if (c.duplicate) lines.push(c.setPointsEarned > 0 ? `Duplicate · +${c.setPointsEarned} Set Points` : c.finish === "moment" ? "Spare copy · trade it" : `Spare copy · trade it or recycle for ${DUPE_POINTS[c.finish] ?? 0} Set Points`);
  else if (c.finish === "moment") lines.push("Moment · lock it onto his Player Card from your Binder to add its XP");
  else if (gain) lines.push(`Your ${c.name} card: ${Math.floor(gain.xpBefore).toLocaleString()} → ${Math.floor(gain.xpAfter).toLocaleString()} XP`);
  else lines.push(`+${Math.round(c.xp)} XP when you own his Player Card`);
  if (c.downgraded) lines.push("Every copy of the higher finish was gone, so it dropped one finish.");
  return { title: c.name, sub: lines.join(" · ") };
}

/** How long the slow roll holds at each stop, by how big the card is. */
const ROLL_HOLD = [0, 420, 620, 820];
/** Where the sleeve stops on its way down: the top edge, then about half the card. */
const ROLL_STOPS = [0.14, 0.52, 1];

function RevealCard({ item, set, width, onDone, revealed, finale = false }: { item: Item; set: CardSetInfo; width: number; onDone: () => void; revealed: boolean; finale?: boolean }) {
  const reduced = useReducedMotion();
  const finish: Finish | "multiplier" = item.kind === "multiplier" ? "multiplier" : item.card.finish;
  const [stage, setStage] = useState<"back" | "charge" | "flip" | "roll" | "face">(revealed ? "face" : "back");
  const kind = item.kind === "card" ? revealKindFor(item.card.finish, item.card.cardType) : null;
  const big = weight(finish) >= 2 || kind != null;
  // The slow roll: the pack's last card, when it's Chrome or better, comes out of its sleeve
  // from the top in stops instead of flipping. A Moment keeps its own spin.
  const roll = finale && !reduced && item.kind === "card" && finish !== "moment" && (weight(finish) >= 1 || kind != null);
  const [peel, setPeel] = useState(revealed ? 1 : 0);
  const [stop, setStop] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  const colors = item.kind === "card" ? (kind ? PRELUDE_COLORS[kind] : FINISH_COLORS[item.card.finish]) : ["#ffffff"];
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };
  const land = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPeel(1);
    setStop(ROLL_STOPS.length);
    later(() => {
      setStage("face");
      haptic("success");
      if (weight(finish) >= 2) { boom(); setTimeout(() => haptic("success"), 200); } else clink();
      onDone();
    }, 300);
  };
  const startRoll = () => {
    setStage("roll");
    const hold = ROLL_HOLD[Math.min(3, Math.max(1, weight(finish)))]!;
    let at = 60;
    ROLL_STOPS.forEach((to, i) => {
      if (i === ROLL_STOPS.length - 1) { later(land, at); return; }
      later(() => { setPeel(to); setStop(i + 1); haptic("light"); tick(0.18 + i * 0.08); }, at);
      at += 380 + hold;
    });
  };

  const reveal = () => {
    if (stage !== "back") return;
    if (reduced) { setStage("face"); onDone(); return; }
    if (big) {
      setStage("charge");
      haptic(finish === "moment" || finish === "black" || finish === "molten" ? "warning" : "medium");
      if (finish === "black") { setTimeout(() => haptic("light"), 375); setTimeout(() => haptic("light"), 825); }
      charge();
      later(() => (roll ? startRoll() : setStage("flip")), kind ? PRELUDE_MS[kind] : finish === "moment" ? 1300 : 750);
    } else if (roll) {
      haptic("light");
      startRoll();
    } else {
      setStage("flip");
      tick(0.2);
      if (weight(finish) === 1) haptic("light");
    }
  };
  // Tapping during the slow roll skips to the card.
  const tap = () => { if (stage === "roll") land(); else reveal(); };

  useEffect(() => {
    if (stage !== "flip") return;
    const ms = finish === "moment" ? 1500 : weight(finish) >= 2 ? 760 : weight(finish) === 1 ? 560 : 480;
    const t = setTimeout(() => {
      setStage("face");
      if (finish === "moment") { haptic("success"); setTimeout(() => haptic("success"), 220); chime(); }
      else if (weight(finish) >= 2) { haptic("success"); boom(); }
      else if (weight(finish) === 1) clink();
      onDone();
    }, ms);
    return () => clearTimeout(t);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const flipped = !roll && (stage === "flip" || stage === "face");
  // Every flip arcs up toward you and turns; the card settles with a small bounce when it lands.
  const arc = !roll && finish !== "moment" && !reduced;
  const flipMs = weight(finish) >= 2 ? 760 : weight(finish) === 1 ? 560 : 480;
  const [settled, setSettled] = useState(revealed);
  useEffect(() => { if (stage === "face" && !settled) { const t = setTimeout(() => setSettled(true), 320); return () => clearTimeout(t); } return undefined; }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const isMult = item.kind === "multiplier";
  const multColors = isMult ? FINISH_COLORS[item.m.finish] : [];
  const rolling = roll && (stage === "roll" || stage === "face");
  const edgeGradient = `linear-gradient(90deg, transparent, ${colors.join(", ")}, transparent)`;
  const anim =
    stage === "flip" && finish === "moment" ? "animate-[momentSpin_1500ms_cubic-bezier(.2,.7,.2,1)_forwards]"
    : stage === "flip" && arc ? "animate-[cardFlipArc_var(--flip)_cubic-bezier(.35,.75,.25,1)_forwards]"
    : stage === "face" && arc && !settled ? "animate-[cardSettle_320ms_ease-out_both]"
    : "";
  const transform = finish === "moment" && stage === "flip" ? undefined : `rotateY(${flipped ? 180 : 0}deg) scale(${stage === "charge" ? 1.08 : 1}) translateY(${stage === "charge" ? -14 : 0}px)`;
  const duration = weight(finish) >= 2 ? 750 : weight(finish) === 1 ? 520 : 420;

  return (
    <>
    {kind && stage === "charge" && !reduced && <RevealPrelude kind={kind} ms={PRELUDE_MS[kind]} />}
    <div className={`relative z-[2] ${kind === "molten" && stage === "charge" ? "animate-[packShake_950ms_ease-in-out_infinite]" : !revealed && !reduced ? "animate-[cardDeal_320ms_cubic-bezier(.2,.9,.3,1)_both]" : ""}`} style={{ width, height: (width * 1400) / 1000, perspective: 1400 }}>
      {/* Multiplier: a ring of energy in its finish's colors spins around the card once it lands. */}
      {isMult && stage === "face" && !reduced && (
        <div aria-hidden className="pointer-events-none absolute -inset-[10px] rounded-[7%] p-[3px] animate-[riseIn_300ms_ease-out_both]" style={{ WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)", WebkitMaskComposite: "xor", mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)", overflow: "hidden", filter: `drop-shadow(0 0 10px ${multColors[1] ?? "#fff"})` }}>
          <div className="absolute left-1/2 top-1/2 h-[160%] w-[160%] animate-[ringSpin_1.6s_linear_infinite]" style={{ background: `conic-gradient(from 0deg, transparent 0deg, ${multColors.join(", ")}, transparent 200deg, transparent 360deg)` }} />
        </div>
      )}
      {/* Gold and Moment: light beams behind the card. */}
      {big && stage !== "back" && !reduced && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[220%] w-[220%] -translate-x-1/2 -translate-y-1/2 animate-[beamSpin_6s_linear_infinite]"
          style={{ background: `repeating-conic-gradient(from 0deg, ${finish === "moment" ? "rgba(255,220,120,0.32)" : "rgba(255,210,90,0.24)"} 0deg 7deg, transparent 7deg 22deg)`, maskImage: "radial-gradient(circle, black 20%, transparent 62%)", WebkitMaskImage: "radial-gradient(circle, black 20%, transparent 62%)" }} />
      )}
      {/* The shadow lives on a wrapper: a filter on the 3D element itself would flatten the flip. */}
      <div
        className="h-full w-full"
        style={{ filter: stage === "charge" ? `drop-shadow(0 0 ${finish === "moment" ? 46 : 30}px ${finish === "moment" ? "#f5cd57" : "#ffd766"})` : "drop-shadow(0 24px 30px rgba(0,0,0,0.55))", transition: "filter 400ms ease" }}
      >
      <button
        type="button"
        onClick={(e) => { if (stage === "roll") e.stopPropagation(); tap(); }}
        className={`relative block h-full w-full ${anim}`}
        style={{
          transformStyle: roll ? "flat" : "preserve-3d",
          ["--flip" as string]: `${flipMs}ms`,
          ...(transform ? { transform: roll && stage === "roll" ? "scale(1.05) translateY(-8px)" : transform } : {}),
          transition: `transform ${stage === "charge" ? 500 : duration}ms cubic-bezier(.3,.8,.2,1)`,
        }}
        aria-label={stage === "back" ? "Reveal card" : "Card"}
      >
        {/* The sleeve (card back). In a slow roll it slides down off the card instead of flipping. */}
        <div
          className="absolute inset-0"
          style={roll
            ? { zIndex: 2, clipPath: `inset(${peel * 100}% 0 0 0)`, WebkitClipPath: `inset(${peel * 100}% 0 0 0)`, transition: `clip-path ${peel >= 1 ? 280 : 380}ms cubic-bezier(.3,.8,.2,1), -webkit-clip-path ${peel >= 1 ? 280 : 380}ms cubic-bezier(.3,.8,.2,1)`, opacity: stage === "face" ? 0 : 1 }
            : { backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
        >
          {/* The back is repainted when a build-up starts (a full-screen layer can make the phone drop it), over a plain backing so it is never an empty slab. */}
          <div className="absolute inset-0 rounded-[5.6%]" style={{ background: `radial-gradient(circle at 50% 45%, ${set.color}88, #0b0b0f 72%)`, border: "2px solid rgba(255,255,255,0.35)" }} />
          <div className="absolute inset-0"><CardBackCanvas key={stage === "charge" ? "charge" : "rest"} set={set} width={width} /></div>
          {stage === "charge" && <div aria-hidden className="absolute inset-0 bb-pulse rounded-[5.6%]" style={{ boxShadow: `inset 0 0 60px ${finish === "moment" ? "#f5cd57" : "#ffd766"}` }} />}
        </div>
        {/* The sleeve's glowing lip, in the card's own colors: the first hint of what it is. */}
        {roll && stage === "roll" && (
          <div aria-hidden className="pointer-events-none absolute inset-x-[-4%] z-[3] h-[5px] -translate-y-1/2 animate-[peelEdge_520ms_ease-in-out_infinite] rounded-full"
            style={{ top: `${peel * 100}%`, background: edgeGradient, boxShadow: `0 0 18px 4px ${colors[1] ?? colors[0]}, 0 0 46px 10px ${colors[0]}88`, transition: `top ${peel >= 1 ? 280 : 380}ms cubic-bezier(.3,.8,.2,1)` }} />
        )}
        <div className="absolute inset-0" style={roll ? { zIndex: 1, visibility: rolling ? "visible" : "hidden" } : { transform: "rotateY(180deg)", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
          {item.kind === "card" ? (
            <SetCardArt spec={specFromSetCard(item.card)} width={width} interactive={stage === "face"} />
          ) : (
            <MultiplierArt spec={specFromMultiplier(item.m, set)} width={width} interactive={stage === "face"} />
          )}
          {stage === "face" && !reduced && !settled && (
            <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[5.6%] animate-[edgeFlash_600ms_ease-out_forwards]" />
          )}
          {stage === "face" && weight(finish) === 0 && !roll && !reduced && (
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[5.6%]">
              <div className="absolute inset-y-0 -left-1/2 w-1/2 animate-[foilSweep_800ms_ease-out_forwards]" style={{ background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.45), transparent)", mixBlendMode: "screen" }} />
            </div>
          )}
          {stage === "face" && (weight(finish) === 1 || roll) && !reduced && (
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[5.6%]">
              <div className="absolute inset-y-0 -left-1/2 w-1/2 animate-[foilSweep_900ms_ease-out_forwards]" style={{ background: "linear-gradient(100deg, transparent, rgba(255,154,213,0.5), rgba(154,215,255,0.55), rgba(182,255,207,0.5), transparent)", mixBlendMode: "screen" }} />
            </div>
          )}
        </div>
      </button>
      </div>
      {roll && stage === "roll" && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-5 flex justify-center gap-1.5">
          {ROLL_STOPS.map((_, i) => <span key={i} className="h-1.5 w-6 rounded-full transition-colors duration-300" style={{ background: i < stop ? (colors[1] ?? "#fff") : "rgba(255,255,255,0.18)" }} />)}
        </div>
      )}
      {stage === "face" && item.kind === "card" && item.card.serial && item.card.printRun && weight(finish) >= 2 && !reduced && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-[38%] text-center font-display text-5xl uppercase tracking-wide text-[#ffe9a8] animate-[stampSlam_700ms_cubic-bezier(.2,1.4,.4,1)_both]" style={{ textShadow: "0 4px 24px rgba(0,0,0,0.8), 0 0 30px rgba(245,205,87,0.7)" }}>
          {item.card.finish === "black" ? "1 of 1" : `#${item.card.serial} of ${item.card.printRun}`}
        </div>
      )}
      {stage === "face" && item.kind === "card" && item.card.cardType && item.card.cardType !== "base" && !reduced && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-9 text-center text-[11px] font-bold uppercase tracking-[0.3em] text-white/80 animate-[stampSlam_700ms_cubic-bezier(.2,1.4,.4,1)_both]">
          {CARD_TYPE_LABEL[item.card.cardType]} insert
        </div>
      )}
    </div>
    </>
  );
}

/* ------------------------------------------------------------ XP and summary */

function useCountUp(from: number, to: number, ms = 900, run = true) {
  const [v, setV] = useState(run ? from : to);
  useEffect(() => {
    if (!run) { setV(to); return; }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms);
      setV(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms, run]);
  return v;
}

/** The Multiplier's caption: the strength counts up from ×1.00 and slams in, in its finish's colors. */
function MultCaption({ m }: { m: NonNullable<PackResult["multiplier"]> }) {
  const reduced = useReducedMotion();
  const v = useCountUp(1, m.strength, 700, !reduced);
  const stat = multiplierStat(m.sport, m.stat);
  const colors = FINISH_COLORS[m.finish];
  return (
    <div className="flex flex-col items-center">
      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/55">{FINISH_LABEL[m.finish]} Multiplier</p>
      <p className="mt-0.5 animate-[multCount_520ms_cubic-bezier(.2,1.2,.4,1)_both] bg-clip-text font-display text-5xl leading-none text-transparent tabular-nums"
        style={{ backgroundImage: `linear-gradient(90deg, ${colors.join(", ")})`, WebkitBackgroundClip: "text", filter: `drop-shadow(0 0 14px ${colors[1] ?? "#fff"}aa)` }}>
        ×{v.toFixed(2)}
      </p>
      <p className="mt-0.5 font-display text-xl uppercase leading-none">{stat?.label ?? m.stat}</p>
    </div>
  );
}

/** A Player Card's XP filling toward its next tier. */
function XpGain({ before, after, compact = false }: { before: number; after: number; compact?: boolean }) {
  const reduced = useReducedMotion();
  const tier = tierFor(after);
  const nextTier = CARD_TIERS[tierIndex(tier) + 1] ?? null;
  const floor = TIER_XP[tier];
  const ceil = nextTier ? TIER_XP[nextTier] : Math.max(after, floor + 1);
  const pct = (x: number) => Math.max(0, Math.min(100, ((x - floor) / (ceil - floor)) * 100));
  const [w, setW] = useState(reduced ? pct(after) : pct(before));
  useEffect(() => { const t = setTimeout(() => setW(pct(after)), 80); return () => clearTimeout(t); }, [after]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = useCountUp(before, after, 900, !reduced);
  return (
    <div className={compact ? "" : "mx-auto mt-2 w-full max-w-[260px]"}>
      <div className="flex items-baseline justify-between text-[10px] font-bold uppercase tracking-wide text-white/60">
        <span>{TIER_LABEL[tier]}</span>
        <span className="tabular-nums text-white">+{Math.round(after - before).toLocaleString()} XP · {Math.floor(n).toLocaleString()}</span>
        <span>{nextTier ? TIER_LABEL[nextTier] : "Max"}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-gradient-to-r from-primary/70 to-primary" style={{ width: `${w}%`, transition: "width 900ms cubic-bezier(.2,.8,.2,1)", boxShadow: "0 0 10px var(--primary)" }} />
      </div>
      {nextTier && !compact && <p className="mt-1 text-[10px] text-white/50">{Math.max(0, Math.ceil(ceil - after)).toLocaleString()} XP to {TIER_LABEL[nextTier]}</p>}
    </div>
  );
}

/** What the pack did for you: XP on cards you own, players worth getting, spares, people who want a card. */
function PackImpact({ result, onClose }: { result: PackResult; onClose: () => void }) {
  const binder = useQuery({ ...binderQuery(), refetchOnMount: "always" as const });
  const cards = result.cards;
  const wanters = useQuery({
    queryKey: ["cards", "wanters", result.packId],
    queryFn: () => getCardWanters({ data: { cards: cards.map((c) => ({ printId: c.printId, sport: c.sport, athleteId: c.athleteId })) } }),
    staleTime: 60_000,
    retry: false,
  });
  const held = useMemo(() => {
    const owned = binder.data?.cards ?? [];
    const xp = collectionMap(owned);
    const count = new Map<string, number>();
    for (const c of distinctForValue(owned)) count.set(`${c.sport}:${c.athleteId}`, (count.get(`${c.sport}:${c.athleteId}`) ?? 0) + 1);
    return { xp, count };
  }, [binder.data]);

  const players = useMemo(() => {
    const seen = new Set<string>();
    return cards.filter((c) => { const k = `${c.sport}:${c.athleteId}`; if (seen.has(k)) return false; seen.add(k); return true; });
  }, [cards]);
  const fresh = cards.filter((c) => !c.duplicate);
  const spares = cards.filter((c) => c.duplicate);
  const moments = fresh.filter((c) => c.finish === "moment");
  const xpTotal = Object.values(result.gains).reduce((a, g) => a + Math.max(0, g.xpAfter - g.xpBefore), 0);
  const value = Math.round(fresh.reduce((a, c) => a + cardPoints(c), 0));
  const spareSp = spares.reduce((a, c) => a + (DUPE_POINTS[c.finish] ?? 0), 0);
  const wanted = cards.flatMap((c) => (wanters.data?.[c.printId] ?? []).slice(0, 1).map((u) => ({ c, u })));

  const row = "flex items-center gap-2.5 rounded-xl bg-white/[0.07] px-3 py-2.5 text-left animate-[riseIn_420ms_ease-out_both]";
  let i = 0;
  const delay = () => ({ animationDelay: `${500 + (i++) * 110}ms` });

  return (
    <div className="mt-4 space-y-2">
      <div className="grid grid-cols-3 gap-1.5 text-center">
        {[xpTotal > 0 ? [`+${Math.round(xpTotal).toLocaleString()}`, "Card XP"] : [`${Math.round(fresh.reduce((a, c) => a + (c.finish === "moment" ? 0 : c.xp), 0)).toLocaleString()}`, "XP banked"], [`+${value.toLocaleString()}`, "Binder Value"], [`${fresh.length} new${spares.length ? ` · ${spares.length} spare${spares.length === 1 ? "" : "s"}` : ""}`, "Cards"]].map(([v, l]) => (
          <div key={l} className="rounded-xl bg-white/[0.07] px-1 py-2 animate-[riseIn_420ms_ease-out_both]" style={{ animationDelay: "380ms" }}>
            <p className="font-display text-xl leading-none">{v}</p>
            <p className="mt-1 text-[9px] font-semibold uppercase tracking-widest text-white/50">{l}</p>
          </div>
        ))}
      </div>

      {players.map((c) => {
        const k = `${c.sport}:${c.athleteId}`;
        const gain = result.gains[c.athleteId];
        const up = result.levelUps.find((l) => l.athleteId === c.athleteId);
        if (gain && gain.xpAfter > gain.xpBefore) {
          return (
            <div key={k} className={row} style={delay()}>
              <ArrowUpCircle className={`h-5 w-5 shrink-0 ${up ? "text-primary" : "text-white/50"}`} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{c.name}{up ? <span className="ml-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary-foreground">{TIER_LABEL[up.to]}</span> : null}</p>
                <XpGain before={gain.xpBefore} after={gain.xpAfter} compact />
              </div>
            </div>
          );
        }
        if (gain || c.finish === "moment") return null;
        const n = held.count.get(k) ?? 1;
        const waiting = Math.round(held.xp.get(k) ?? c.xp);
        return (
          <Link key={k} to="/cards" search={{ view: "binder", u: undefined }} onClick={onClose} className={row} style={delay()}>
            <UserPlus className="h-5 w-5 shrink-0 text-white/50" />
            <span className="min-w-0 flex-1 text-[12px]">
              <b className="block truncate text-[13px]">{c.name}</b>
              <span className="text-white/60">You hold {n} of his card{n === 1 ? "" : "s"} · {waiting.toLocaleString()} XP waiting. His Player Card would start at {TIER_LABEL[tierFor(waiting)]}.</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-white/40" />
          </Link>
        );
      })}

      {moments.length > 0 && (
        <Link to="/cards" search={{ view: "binder", u: undefined }} onClick={onClose} className={row} style={delay()}>
          <Lock className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 text-[12px]"><b className="block text-[13px]">Moment pulled</b><span className="text-white/60">Lock it onto his Player Card in your Binder to add its XP, or keep it tradeable.</span></span>
          <ChevronRight className="h-4 w-4 shrink-0 text-white/40" />
        </Link>
      )}

      {wanted.map(({ c, u }) => (
        <button key={`${c.id}:${u.userId}`} type="button" className={`${row} w-full`} style={delay()} onClick={() => { onClose(); setTimeout(() => openTradeBuilder({ partner: u, give: [c.id] }), 80); }}>
          <ArrowLeftRight className="h-5 w-5 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 text-[12px]"><b className="block truncate text-[13px]">{u.username ? `@${u.username}` : u.name} wants your {c.name}</b><span className="text-white/60">It's on their wishlist. Tap to start a trade.</span></span>
          <ChevronRight className="h-4 w-4 shrink-0 text-white/40" />
        </button>
      ))}

      {spares.length > 0 && (
        <Link to="/cards" search={{ view: "trades", u: undefined }} onClick={onClose} className={row} style={delay()}>
          <Layers className="h-5 w-5 shrink-0 text-white/50" />
          <span className="min-w-0 flex-1 text-[12px]"><b className="block text-[13px]">{spares.length} spare{spares.length === 1 ? "" : "s"}</b><span className="text-white/60">Trade {spares.length === 1 ? "it" : "them"}, or recycle for {spareSp.toLocaleString()} Set Points.</span></span>
          <ChevronRight className="h-4 w-4 shrink-0 text-white/40" />
        </Link>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- overlay */

export function PackOpening({
  set,
  sport,
  result,
  failed,
  onClose,
  onAgain,
  againLabel,
  onFinished,
  resumed = false,
}: {
  set: CardSetInfo;
  /** Pack kind: nba, nfl_off or nfl_def. */
  sport: PackKind;
  result: PackResult | null;
  failed: boolean;
  onClose: () => void;
  onAgain?: (() => void) | undefined;
  againLabel?: string | undefined;
  /** Called once when every card has been seen (the summary is up, or Skip was tapped). */
  onFinished?: (() => void) | undefined;
  /** Reopening a pack that was closed early: same cards, labelled as such. */
  resumed?: boolean;
}) {
  const [phase, setPhase] = useState<"pack" | "reveal" | "summary">("pack");
  const { user: packUser } = useAuth();
  // A card from the summary, opened up close.
  const [examine, setExamine] = useState<Item | null>(null);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<boolean[]>([]);
  const [burst, setBurst] = useState<{ key: number; finish: Finish; colors: string[] } | null>(null);
  const [shock, setShock] = useState<{ key: number; color: string; big: boolean } | null>(null);
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const width = Math.min(300, Math.round((typeof window === "undefined" ? 360 : window.innerWidth) * 0.72));
  const cards3 = useCards3();
  const [webgl] = useState(() => roomSupported());
  const use3d = cards3 && webgl;
  const api3d = useRef<Opening3DApi | null>(null);

  const items: Item[] = useMemo(() => {
    if (!result) return [];
    // Worst to best: finish first, then an insert beats a plain card, then the bigger game.
    const special = (c: Opened) => (c.cardType && c.cardType !== "base" ? 1 : 0);
    const cards = [...result.cards].sort((a, b) => finishRank(a.finish) - finishRank(b.finish) || special(a) - special(b) || a.bbScore - b.bbScore);
    // The Multiplier comes first so the pack ends on its best card.
    return [...(result.multiplier ? [{ kind: "multiplier" as const, m: result.multiplier }] : []), ...cards.map((card) => ({ kind: "card" as const, card }))];
  }, [result]);
  const best = result ? (result.cards.reduce<Finish>((b, c) => (finishRank(c.finish) > finishRank(b) ? c.finish : b), "base")) : null;

  useEffect(() => {
    if (failed) onClose();
  }, [failed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every card seen: the pack is done and won't be offered as "finish opening" again.
  const finishedSent = useRef(false);
  useEffect(() => {
    if (phase !== "summary" || finishedSent.current || !result) return;
    finishedSent.current = true;
    onFinished?.();
    // A Gold Foil or better pull is a good moment to ask for an App Store rating (rate-prompt.ts decides if it may).
    if (result.cards.some((c) => finishRank(c.finish) >= finishRank("goldfoil"))) maybeAskRating("big_pull");
  }, [phase, result]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the summary is up, each Player Card that tiered up plays its reveal.
  const locker = useQuery({ ...myLockerQuery(), enabled: phase === "summary" && (result?.levelUps.length ?? 0) > 0 });
  const played = useRef(false);
  useEffect(() => {
    if (phase !== "summary" || !result?.levelUps.length || !locker.data || played.current) return;
    played.current = true;
    for (const l of result.levelUps) {
      const card = locker.data.cards.find((c) => c.id === l.cardId || c.athleteId === l.athleteId);
      if (card) celebrateLevelUp({ ...card, tier: l.to }, l.from);
    }
  }, [phase, result, locker.data]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const current = items[index];
  const takeover = phase === "reveal" && current?.kind === "card" && (current.card.finish === "moment" || current.card.finish === "black");
  const dim = phase === "reveal" && current?.kind === "card" && weight(current.card.finish) >= 2;
  const caption = current && result && shown[index] ? captionFor(current, result) : null;
  const levelUp = current?.kind === "card" && shown[index] ? result?.levelUps.find((l) => l.athleteId === current.card.athleteId) : undefined;

  const onRevealed = () => {
    setShown((s) => { const n = [...s]; n[index] = true; return n; });
    if (current?.kind === "card" && (current.card.finish !== "base" || (current.card.cardType && current.card.cardType !== "base"))) {
      const k = revealKindFor(current.card.finish, current.card.cardType);
      const colors = k ? PRELUDE_COLORS[k] : FINISH_COLORS[current.card.finish];
      setBurst({ key: Date.now(), finish: current.card.finish, colors });
      // Chrome and up land with a ring of light; Gold and up shake the screen.
      if (weight(current.card.finish) >= 1 || k) setShock({ key: Date.now(), color: colors[1] ?? colors[0] ?? "#fff", big: weight(current.card.finish) >= 2 });
      if (weight(current.card.finish) >= 2 && !reducedMotion) {
        try {
          rootRef.current?.animate(
            [{ transform: "translate(0,0)" }, { transform: "translate(-7px,4px)" }, { transform: "translate(6px,-5px)" }, { transform: "translate(-5px,-3px)" }, { transform: "translate(4px,3px)" }, { transform: "translate(0,0)" }],
            { duration: 420, easing: "ease-out" },
          );
        } catch { /* older WebViews: no shake */ }
      }
    }
  };
  const next = () => {
    if (!shown[index]) return;
    if (index + 1 >= items.length) setPhase("summary");
    else { setIndex(index + 1); setBurst(null); setShock(null); }
  };
  // The room takes on the color of the card that's showing.
  const accent = phase === "reveal" && current?.kind === "card" && shown[index] && current.card.finish !== "base"
    ? FINISH_COLORS[current.card.finish][1] ?? set.color
    : phase === "summary" && best && best !== "base" ? FINISH_COLORS[best][1] ?? set.color : set.color;
  const isLast = index === items.length - 1;

  if (typeof document === "undefined") return null;
  return createPortal(
    <div ref={rootRef} className="fixed inset-0 z-[120] flex flex-col overflow-hidden text-white" role="dialog" aria-modal="true" aria-label={`${set.name} pack`}>
      <div aria-hidden className="absolute inset-0 bg-[#05060a]" />
      {use3d && (
        <Suspense fallback={null}>
          <PackOpening3D set={set} sport={sport} result={result} summary={phase === "summary"} apiRef={api3d} reduced={reducedMotion}
            onDone={() => { setShown(items.map(() => true)); setPhase("summary"); }} />
        </Suspense>
      )}
      {!use3d && <>
      {/* Two stacked glows cross-fade so the room's color changes smoothly with each card. */}
      <div aria-hidden className="absolute inset-0 transition-opacity duration-700" style={{ background: `radial-gradient(circle at 50% 40%, ${set.color}55, transparent 70%)`, opacity: takeover || accent !== set.color ? 0 : 1 }} />
      <div aria-hidden className="absolute inset-0 transition-opacity duration-700" style={{ background: `radial-gradient(circle at 50% 42%, ${accent}66, transparent 72%)`, opacity: !takeover && accent !== set.color ? 1 : 0 }} />
      {/* A slow sheen turning behind everything keeps the screen alive between taps. */}
      {!reducedMotion && !takeover && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[42%] h-[160vmax] w-[160vmax] animate-[sheenDrift_38s_linear_infinite] opacity-[0.07]"
          style={{ background: `conic-gradient(from 0deg, transparent 0deg, ${accent} 40deg, transparent 90deg, transparent 180deg, #ffffff 215deg, transparent 260deg)` }} />
      )}
      {shock && !reducedMotion && (
        <div key={shock.key} aria-hidden className="pointer-events-none absolute left-1/2 top-[42%] z-[3] h-64 w-64 animate-[shockRing_700ms_ease-out_forwards] rounded-full border-solid" style={{ borderColor: shock.color, boxShadow: `0 0 40px ${shock.color}, inset 0 0 40px ${shock.color}` }} />
      )}
      <div aria-hidden className="absolute inset-0 bg-black transition-opacity duration-500" style={{ opacity: dim ? 0.55 : 0 }} />
      {burst && <Burst key={burst.key} colors={burst.colors} count={burst.finish === "moment" || burst.finish === "black" ? 280 : weight(burst.finish) >= 2 ? 150 : 90} power={weight(burst.finish) >= 3 ? 1.5 : 1} />}
      </>}

      <div className="relative z-[4] flex items-center justify-between px-4 pt-[max(1rem,var(--safe-top))]">
        <div>
          <p className="font-display text-2xl uppercase leading-none">{set.name}</p>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-white/60">{resumed ? "Finishing · " : ""}{PACK_KIND_LABEL[sport]} pack · Set {String(set.number).padStart(2, "0")}</p>
        </div>
        <div className="flex items-center gap-2">
          {phase === "reveal" && <button type="button" onClick={() => { setShown(items.map(() => true)); setPhase("summary"); }} className="h-9 rounded-full bg-white/10 px-4 text-[12px] font-semibold uppercase tracking-wide">Skip</button>}
          {use3d && phase !== "summary" && result && <button type="button" onClick={() => api3d.current?.skip()} className="h-9 rounded-full bg-white/10 px-4 text-[12px] font-semibold uppercase tracking-wide backdrop-blur">Skip</button>}
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 ring-1 ring-inset ring-white/25 backdrop-blur active:bg-white/25"><X className="h-5 w-5" /></button>
        </div>
      </div>

      <div className={`relative z-[4] flex flex-1 flex-col items-center justify-center px-4 ${use3d && phase !== "summary" ? "pointer-events-none" : ""}`}>
        {phase === "pack" && !use3d && <SealedPack set={set} sport={sport} ready={Boolean(result)} bestFinish={best} onOpened={() => setPhase("reveal")} />}

        {phase === "reveal" && current && (
          <div className="flex w-full flex-col items-center" onClick={() => shown[index] && next()}>
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-white/50">{index + 1} of {items.length}</p>
            <div className="relative">
              {/* The rest of the stack behind. */}
              {items.slice(index + 1).map((_, i) => (
                <div key={i} aria-hidden className="absolute inset-0 rounded-[5.6%] border border-white/25"
                  style={{ transform: `translate(${(i + 1) * 6}px, ${(i + 1) * 6}px)`, zIndex: -1 - i, opacity: 0.8 - i * 0.15, background: `linear-gradient(135deg, #cfd3da 0%, #5a4334 30%, ${set.color} 100%)` }} />
              ))}
              <RevealCard key={index} item={current} set={set} width={width} revealed={Boolean(shown[index])} onDone={onRevealed} finale={isLast} />
            </div>
            <div className="mt-7 min-h-[88px] w-full max-w-sm text-center">
              {caption ? (
                <>
                  {current.kind === "multiplier" ? <MultCaption key={index} m={current.m} /> : <p className="font-display text-3xl uppercase leading-none">{caption.title}</p>}
                  {current.kind === "card" && (
                    weight(current.card.finish) >= 1 ? (
                      <p className="mt-1.5 animate-[labelSlam_520ms_cubic-bezier(.2,1.2,.4,1)_both] bg-clip-text font-display text-2xl uppercase leading-none text-transparent"
                        style={{ backgroundImage: `linear-gradient(90deg, ${FINISH_COLORS[current.card.finish].join(", ")})`, WebkitBackgroundClip: "text", letterSpacing: "0.18em", filter: `drop-shadow(0 0 12px ${FINISH_COLORS[current.card.finish][1]}88)` }}>
                        {FINISH_LABEL[current.card.finish]}{current.card.finish === "black" ? "" : current.card.serial && current.card.printRun ? ` #${current.card.serial}/${current.card.printRun}` : ""}
                      </p>
                    ) : (
                      <p className="mt-1 text-[12px] font-bold uppercase tracking-widest" style={{ color: FINISH_COLORS[current.card.finish][1] }}>{FINISH_LABEL[current.card.finish]}</p>
                    )
                  )}
                  {current.kind === "card" && !current.card.duplicate && current.card.finish !== "moment" && result?.gains[current.card.athleteId] && result.gains[current.card.athleteId]!.xpAfter > result.gains[current.card.athleteId]!.xpBefore
                    ? <XpGain key={index} before={result.gains[current.card.athleteId]!.xpBefore} after={result.gains[current.card.athleteId]!.xpAfter} />
                    : <p className="mt-1.5 text-[12px] text-white/70">{caption.sub}</p>}
                  {levelUp && (
                    <p className="mx-auto mt-2 inline-flex animate-[levelUpPop_600ms_cubic-bezier(.2,1.4,.4,1)_both] items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-primary-foreground">
                      <ArrowUpCircle className="h-4 w-4" /> Level up · {TIER_LABEL[levelUp.to]}
                    </p>
                  )}
                  <p className="mt-3 text-[11px] uppercase tracking-widest text-white/40">{index + 1 >= items.length ? "Tap for your pack" : "Tap for the next card"}</p>
                </>
              ) : (
                <p className="text-[12px] uppercase tracking-widest text-white/50">{isLast && items.length > 1 ? "Last card · tap it" : "Tap the card"}</p>
              )}
            </div>
          </div>
        )}

        {phase === "summary" && result && (() => {
          const cardItems = items.filter((it): it is Extract<Item, { kind: "card" }> => it.kind === "card");
          const hero = [...cardItems].sort((x, y) => finishRank(y.card.finish) - finishRank(x.card.finish) || y.card.bbScore - x.card.bbScore)[0] ?? null;
          const rest = items.filter((it) => it !== hero);
          const heroColor = hero ? FINISH_COLORS[hero.card.finish][1] ?? "#fff" : "#fff";
          const share = (c: Opened) => (
            <ShareButton
              size="sm"
              label="Send"
              className="inline-flex h-7 items-center gap-1 rounded-full bg-white/10 px-2.5 text-[10px] font-semibold uppercase tracking-wide text-white active:bg-white/20"
              share={() => setCardShare(specFromSetCard(c), packUser?.id ?? null)}
              image={() => setCardImage(specFromSetCard(c))}
              filename={`${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-pull.png`}
            />
          );
          return (
          <div className="max-h-full w-full max-w-md overflow-y-auto pb-28 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <p className="text-center text-[10px] font-bold uppercase tracking-[0.3em] text-white/50">Your pack · tap a card to look closer</p>
            {hero && (
              <div className="relative mx-auto mt-2 flex flex-col items-center">
                <button type="button" onClick={() => setExamine(hero)} aria-label={`Look at ${hero.card.name} up close`} className="relative animate-[dealIn_560ms_cubic-bezier(.2,1.1,.4,1)_both]" style={{ width: 168 }}>
                  <SetCardArt spec={specFromSetCard(hero.card)} width={168} interactive={false} />
                </button>
                <p className="relative mt-2 font-display text-2xl uppercase leading-none">{hero.card.name}</p>
                <p className="relative mt-1 text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: heroColor }}>
                  {hero.card.duplicate ? "Spare · " : ""}{FINISH_LABEL[hero.card.finish]}{hero.card.finish !== "black" && hero.card.serial && hero.card.printRun ? ` · #${hero.card.serial}/${hero.card.printRun}` : ""} · BB {hero.card.bbScore.toFixed(1)}
                </p>
                <div className="relative mt-1.5">{share(hero.card)}</div>
              </div>
            )}
            <div className="mt-3 flex justify-center gap-2.5">
              {rest.map((it, i) => (
                <div key={i} className="w-[84px] animate-[dealIn_520ms_cubic-bezier(.2,1.1,.4,1)_both]" style={{ animationDelay: `${140 + i * 110}ms` }}>
                  <button type="button" onClick={() => setExamine(it)} aria-label={it.kind === "card" ? `Look at ${it.card.name} up close` : "Look at the Multiplier up close"} className="block w-full active:scale-[0.97]">
                    {it.kind === "card" ? <SetCardArt spec={specFromSetCard(it.card)} width={84} interactive={false} /> : <MultiplierArt spec={specFromMultiplier(it.m, set)} width={84} interactive={false} />}
                  </button>
                  <p className="mt-1 truncate text-center text-[10px] font-semibold uppercase">{it.kind === "card" ? it.card.name : "Multiplier"}</p>
                  <p className="truncate text-center text-[9px] uppercase text-white/50">{it.kind === "card" ? (it.card.duplicate ? `Spare · ${FINISH_LABEL[it.card.finish]}` : FINISH_LABEL[it.card.finish]) : `${FINISH_LABEL[it.m.finish]} ×${it.m.strength}`}</p>
                  {it.kind === "card" && <div className="mt-1 flex justify-center">{share(it.card)}</div>}
                </div>
              ))}
            </div>
            <PackImpact result={result} onClose={onClose} />
            <p className="mt-3 text-center text-[11px] text-white/50">{result.setPoints.toLocaleString()} Set Points · {result.balance.toLocaleString()} BB Points</p>
            <div className="mt-3 flex justify-center">
              <Link to="/cards" search={{ view: "binder", u: undefined }} onClick={onClose} className="text-[12px] font-bold uppercase tracking-wide text-white/70 underline-offset-4 hover:underline">Open my binder</Link>
            </div>
          </div>
          );
        })()}
      </div>

      {/* A summary card up close: big, tilt it by dragging, flip it over, send it. */}
      {phase === "summary" && result && examine && (
        <CardCloseUp item={examine} set={set} result={result} onClose={() => setExamine(null)} share={(c) => (
          <ShareButton
            size="sm"
            label="Send"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/12 px-4 text-xs font-bold uppercase tracking-wide text-white active:bg-white/20"
            share={() => setCardShare(specFromSetCard(c), packUser?.id ?? null)}
            image={() => setCardImage(specFromSetCard(c))}
            filename={`${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-pull.png`}
          />
        )} />
      )}

      {/* Always in reach on the summary: get out, or rip the next one (free or its price). */}
      {phase === "summary" && result && (
        <div className="absolute inset-x-0 bottom-0 z-[5] bg-gradient-to-t from-black via-black/85 to-transparent px-4 pb-[max(1rem,var(--safe-bottom))] pt-8">
          <div className={`mx-auto grid max-w-md gap-2 ${onAgain ? "grid-cols-[1fr_1.6fr]" : "grid-cols-1"}`}>
            <Button type="button" variant="secondary" className="h-14 rounded-full text-base font-bold" onClick={onClose}>Done</Button>
            {onAgain && (
              <Button type="button" className="h-14 rounded-full text-base font-bold" style={{ boxShadow: `0 0 26px -6px ${set.color}` }} onClick={onAgain}>
                {againLabel ?? "Open next"}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
