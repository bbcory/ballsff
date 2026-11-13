/**
 * The pack opening: a foil pack in the set's design that tilts and floats;
 * swipe down the middle to rip it. Cards come out face down one at a time,
 * lowest rarity first and the Multiplier last, and each reveal scales with its
 * finish — a quick flip for Standard up to a full-screen takeover for a Moment
 * (the pack even shakes before it tears). Skip jumps to the summary.
 */
import { ShareButton } from "@/components/chat/share-sheet";
import { setCardShare } from "./card-share";
import { setCardImage } from "@/lib/card-art";
import { useAuth } from "@/lib/auth";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { ArrowUpCircle, X } from "lucide-react";

import { DUPE_POINTS, FINISH_LABEL, PACK_KIND_LABEL, finishRank, multiplierStat, type CardSetInfo, type Finish, type PackKind } from "@/lib/packs";
import { TIER_LABEL } from "@/lib/cards";
import { FOILS } from "@/lib/card-materials";
import { haptic } from "@/lib/haptics";
import type { openPackFn } from "@/lib/packs.functions";
import { CardBackCanvas, MultiplierArt, SetCardArt, packSpec, specFromMultiplier, specFromSetCard } from "./set-card-art";
import { PACK_CLIP, usePackFrames } from "./live-pack";
import { useReducedMotion } from "./card-art-view";
import { celebrateLevelUp } from "./card-celebrations";
import { PRELUDE_COLORS, PRELUDE_MS, RevealPrelude, revealKindFor } from "./reveal-prelude";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { useQuery } from "@tanstack/react-query";
import { myLockerQuery } from "@/lib/cards-queries";
import { Button } from "@/components/ui/button";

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
  const glow = bestFinish ? FINISH_COLORS[bestFinish][1] ?? "#ffffff" : "#ffffff";

  // The tear never waits on the server: once the pull counts, the line runs to the bottom
  // in one smooth motion. If the cards aren't here yet the open pack glows until they are.
  const [ripped, setRipped] = useState(false);
  const rippedRef = useRef(false);
  const tornRef = useRef(false);
  const doneRef = useRef(false);
  const readyRef = useRef(ready);
  const progressRef = useRef(0);
  const anim = useRef(0);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setDone(true);
    setProgress(1);
    haptic(moment || (bestFinish && weight(bestFinish) >= 2) ? "success" : "medium");
    setTimeout(onOpened, reduced ? 150 : 650);
  };

  // Any touch counts: a swipe in any direction, a short drag, or a tap. Once the pull
  // has started it stays armed, so letting go while the server is still sending the
  // cards opens the pack the moment they arrive (no snapping back).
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
    const from = progressRef.current;
    const t0 = performance.now();
    const dur = reduced ? 0 : 200 + (1 - from) * 160;
    const step = (now: number) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      const eased = 1 - (1 - k) ** 3;
      const p = from + (1 - from) * eased;
      progressRef.current = p;
      setProgress(p);
      if (k < 1) anim.current = requestAnimationFrame(step);
      else { tornRef.current = true; if (readyRef.current) finish(); }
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
    const p = Math.max(progressRef.current, Math.max(0, Math.min(1, dist / (height * 0.3))));
    progressRef.current = p;
    setProgress(p);
    if (p > 0.08) armed.current = true;
    if (p - lastBuzz.current > 0.1) { lastBuzz.current = p; haptic("light"); }
    if (p >= 0.5) completeTear();
  };
  const end = (e?: PointerEvent<HTMLDivElement>) => {
    const tapped = e && start.current != null && performance.now() - startAt.current < 350 && Math.hypot(e.clientX - startX.current, e.clientY - start.current) < 10;
    setDragging(false);
    start.current = null;
    if (done || rippedRef.current) return;
    if (tapped) armed.current = true; // a tap rips it too
    if (!armed.current) { progressRef.current = 0; setProgress(0); lastBuzz.current = 0; return; }
    completeTear();
  };

  useEffect(() => {
    readyRef.current = ready;
    if (ready && tornRef.current) finish();
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // The tear: a jagged line from the top down to the finger.
  const tearPath = useMemo(() => {
    const pts: string[] = [];
    const steps = 18;
    for (let i = 0; i <= steps; i += 1) {
      const y = (i / steps) * progress * height;
      const x = width / 2 + (i % 2 ? 7 : -7) * (i === 0 ? 0 : 1);
      pts.push(`${x},${y}`);
    }
    return pts.join(" ");
  }, [progress, width, height]);

  const halfStyle = (side: -1 | 1): CSSProperties => {
    const open = done ? 1 : progress;
    return {
      position: "absolute",
      top: 0,
      bottom: 0,
      width: "50%",
      [side < 0 ? "left" : "right"]: 0,
      overflow: "hidden",
      transformOrigin: side < 0 ? "100% 100%" : "0% 100%",
      transform: done
        ? `translateX(${side * 140}%) translateY(30%) rotate(${side * 28}deg) rotateY(${side * 50}deg)`
        : `rotate(${side * open * 7}deg) translateX(${side * open * 8}px)`,
      opacity: done ? 0 : 1,
      transition: done ? "transform 700ms cubic-bezier(.3,.7,.2,1), opacity 700ms ease" : dragging || ripped ? "none" : "transform 300ms ease",
    };
  };

  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative ${!reduced && !dragging && !done ? "animate-[packFloat_3.4s_ease-in-out_infinite]" : ""} ${shaking ? "animate-[packShake_950ms_ease-in-out]" : ""}`}
        style={{ width, height, perspective: 1200, touchAction: "none" }}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={() => end()}
        onPointerLeave={() => { if (!dragging) { setTilt({ rx: 0, ry: 0 }); tiltRef.current = null; } }}
      >
        <div
          className="relative h-full w-full"
          style={{
            transformStyle: "preserve-3d",
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: "transform 120ms linear",
            filter: `drop-shadow(0 30px 40px rgba(0,0,0,0.6))${shaking ? ` drop-shadow(0 0 40px ${glow})` : ""}`,
          }}
        >
          {/* Light leaking out of the tear. */}
          <div
            aria-hidden
            className={`absolute inset-y-0 left-1/2 w-24 -translate-x-1/2 ${ripped && !done && !reduced ? "animate-pulse" : ""}`}
            style={{ background: `radial-gradient(ellipse at 50% ${Math.max(10, progress * 100)}%, ${glow}cc, transparent 70%)`, opacity: Math.min(1, progress * 1.6), filter: "blur(6px)" }}
          />
          {/* The wrapper, torn down the middle: each half shows its side of the same live frame. */}
          <div style={halfStyle(-1)}><canvas ref={leftRef} aria-hidden className="absolute left-0 top-0 block" style={{ width, height, clipPath: PACK_CLIP }} /></div>
          <div style={halfStyle(1)}><canvas ref={rightRef} aria-hidden className="absolute right-0 top-0 block" style={{ width, height, clipPath: PACK_CLIP }} /></div>
          {progress > 0 && !done && (
            <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden>
              <polyline points={tearPath} fill="none" stroke="#ffffff" strokeWidth={3} strokeLinejoin="bevel" style={{ filter: `drop-shadow(0 0 6px ${glow})` }} />
            </svg>
          )}
        </div>
        {done && !reduced && <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 animate-[burstFlash_700ms_ease-out_forwards] rounded-full" style={{ background: `radial-gradient(circle, ${glow}, transparent 70%)` }} />}
      </div>
      <p className="mt-6 text-center text-sm font-semibold text-white/80">
        {done ? "" : shaking ? "Something big is in here…" : ripped ? (ready ? "" : "Getting your cards…") : "Swipe or tap the pack to rip it"}
      </p>
      {!done && (
        <button type="button" onClick={completeTear} className="mt-2 text-[12px] font-semibold uppercase tracking-widest text-white/50 underline-offset-4 hover:underline">
          {ready ? "Open it" : "Getting your cards…"}
        </button>
      )}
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

function RevealCard({ item, set, width, onDone, revealed }: { item: Item; set: CardSetInfo; width: number; onDone: () => void; revealed: boolean }) {
  const reduced = useReducedMotion();
  const finish: Finish | "multiplier" = item.kind === "multiplier" ? "multiplier" : item.card.finish;
  const [stage, setStage] = useState<"back" | "charge" | "flip" | "face">(revealed ? "face" : "back");
  const kind = item.kind === "card" ? revealKindFor(item.card.finish, item.card.cardType) : null;
  const big = weight(finish) >= 2 || kind != null;

  const reveal = () => {
    if (stage !== "back") return;
    if (reduced) { setStage("face"); onDone(); return; }
    if (big) {
      setStage("charge");
      haptic(finish === "moment" || finish === "black" || finish === "molten" ? "warning" : "medium");
      if (finish === "black") { setTimeout(() => haptic("light"), 375); setTimeout(() => haptic("light"), 825); }
      setTimeout(() => setStage("flip"), kind ? PRELUDE_MS[kind] : finish === "moment" ? 1300 : 750);
    } else {
      setStage("flip");
      if (weight(finish) === 1) haptic("light");
    }
  };

  useEffect(() => {
    if (stage !== "flip") return;
    const ms = finish === "moment" ? 1500 : weight(finish) >= 2 ? 750 : weight(finish) === 1 ? 520 : 420;
    const t = setTimeout(() => {
      setStage("face");
      if (finish === "moment") { haptic("success"); setTimeout(() => haptic("success"), 220); }
      else if (weight(finish) >= 2) haptic("success");
      onDone();
    }, ms);
    return () => clearTimeout(t);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const flipped = stage === "flip" || stage === "face";
  const anim =
    stage === "flip" && finish === "moment" ? "animate-[momentSpin_1500ms_cubic-bezier(.2,.7,.2,1)_forwards]" : "";
  const transform = finish === "moment" && stage === "flip" ? undefined : `rotateY(${flipped ? 180 : 0}deg) scale(${stage === "charge" ? 1.08 : 1}) translateY(${stage === "charge" ? -14 : 0}px)`;
  const duration = weight(finish) >= 2 ? 750 : weight(finish) === 1 ? 520 : 420;

  return (
    <>
    {kind && stage === "charge" && !reduced && <RevealPrelude kind={kind} ms={PRELUDE_MS[kind]} />}
    <div className={`relative ${kind === "molten" && stage === "charge" ? "animate-[packShake_950ms_ease-in-out_infinite]" : ""}`} style={{ width, height: (width * 1400) / 1000, perspective: 1400 }}>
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
        onClick={reveal}
        className={`relative block h-full w-full ${anim}`}
        style={{
          transformStyle: "preserve-3d",
          ...(transform ? { transform } : {}),
          transition: `transform ${stage === "charge" ? 500 : duration}ms cubic-bezier(.3,.8,.2,1)`,
        }}
        aria-label={stage === "back" ? "Reveal card" : "Card"}
      >
        <div className="absolute inset-0" style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
          <CardBackCanvas set={set} width={width} />
          {stage === "charge" && <div aria-hidden className="absolute inset-0 animate-pulse rounded-[5.6%]" style={{ boxShadow: `inset 0 0 60px ${finish === "moment" ? "#f5cd57" : "#ffd766"}` }} />}
        </div>
        <div className="absolute inset-0" style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
          {item.kind === "card" ? (
            <SetCardArt spec={specFromSetCard(item.card)} width={width} interactive={stage === "face"} />
          ) : (
            <MultiplierArt spec={specFromMultiplier(item.m, set)} width={width} interactive={stage === "face"} />
          )}
          {stage === "face" && weight(finish) === 1 && !reduced && (
            <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[5.6%]">
              <div className="absolute inset-y-0 -left-1/2 w-1/2 animate-[foilSweep_900ms_ease-out_forwards]" style={{ background: "linear-gradient(100deg, transparent, rgba(255,154,213,0.5), rgba(154,215,255,0.55), rgba(182,255,207,0.5), transparent)", mixBlendMode: "screen" }} />
            </div>
          )}
        </div>
      </button>
      </div>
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

/* --------------------------------------------------------------- overlay */

export function PackOpening({
  set,
  sport,
  result,
  failed,
  onClose,
  onAgain,
  againLabel,
}: {
  set: CardSetInfo;
  /** Pack kind: nba, nfl_off or nfl_def. */
  sport: PackKind;
  result: PackResult | null;
  failed: boolean;
  onClose: () => void;
  onAgain?: (() => void) | undefined;
  againLabel?: string | undefined;
}) {
  const [phase, setPhase] = useState<"pack" | "reveal" | "summary">("pack");
  const { user: packUser } = useAuth();
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<boolean[]>([]);
  const [burst, setBurst] = useState<{ key: number; finish: Finish; colors: string[] } | null>(null);
  const width = Math.min(300, Math.round((typeof window === "undefined" ? 360 : window.innerWidth) * 0.72));

  const items: Item[] = useMemo(() => {
    if (!result) return [];
    const cards = [...result.cards].sort((a, b) => finishRank(a.finish) - finishRank(b.finish));
    return [...cards.map((card) => ({ kind: "card" as const, card })), ...(result.multiplier ? [{ kind: "multiplier" as const, m: result.multiplier }] : [])];
  }, [result]);
  const best = result ? (result.cards.reduce<Finish>((b, c) => (finishRank(c.finish) > finishRank(b) ? c.finish : b), "base")) : null;

  useEffect(() => {
    if (failed) onClose();
  }, [failed]); // eslint-disable-line react-hooks/exhaustive-deps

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
      setBurst({ key: Date.now(), finish: current.card.finish, colors: k ? PRELUDE_COLORS[k] : FINISH_COLORS[current.card.finish] });
    }
  };
  const next = () => {
    if (!shown[index]) return;
    if (index + 1 >= items.length) setPhase("summary");
    else { setIndex(index + 1); setBurst(null); }
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[120] flex flex-col overflow-hidden text-white" role="dialog" aria-modal="true" aria-label={`${set.name} pack`}>
      <div aria-hidden className="absolute inset-0 transition-colors duration-700" style={{ background: takeover ? "#000" : `radial-gradient(circle at 50% 40%, ${set.color}55, #05060a 70%)` }} />
      <div aria-hidden className="absolute inset-0 bg-black transition-opacity duration-500" style={{ opacity: dim ? 0.55 : 0 }} />
      {burst && <Burst key={burst.key} colors={burst.colors} count={burst.finish === "moment" || burst.finish === "black" ? 280 : weight(burst.finish) >= 2 ? 150 : 90} power={weight(burst.finish) >= 3 ? 1.5 : 1} />}

      <div className="relative z-[4] flex items-center justify-between px-4 pt-[max(1rem,var(--safe-top))]">
        <div>
          <p className="font-display text-2xl uppercase leading-none">{set.name}</p>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-white/60">{PACK_KIND_LABEL[sport]} pack · Set {String(set.number).padStart(2, "0")}</p>
        </div>
        <div className="flex items-center gap-2">
          {phase === "reveal" && <button type="button" onClick={() => { setShown(items.map(() => true)); setPhase("summary"); }} className="h-9 rounded-full bg-white/10 px-4 text-[12px] font-semibold uppercase tracking-wide">Skip</button>}
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"><X className="h-4 w-4" /></button>
        </div>
      </div>

      <div className="relative z-[4] flex flex-1 flex-col items-center justify-center px-4">
        {phase === "pack" && <SealedPack set={set} sport={sport} ready={Boolean(result)} bestFinish={best} onOpened={() => setPhase("reveal")} />}

        {phase === "reveal" && current && (
          <div className="flex w-full flex-col items-center" onClick={() => shown[index] && next()}>
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-white/50">{index + 1} of {items.length}</p>
            <div className="relative">
              {/* The rest of the stack behind. */}
              {items.slice(index + 1).map((_, i) => (
                <div key={i} aria-hidden className="absolute inset-0 overflow-hidden rounded-[5.6%] opacity-70" style={{ transform: `translate(${(i + 1) * 6}px, ${(i + 1) * 6}px)`, zIndex: -1 - i }}>
                  <CardBackCanvas set={set} width={width} />
                </div>
              ))}
              <RevealCard key={index} item={current} set={set} width={width} revealed={Boolean(shown[index])} onDone={onRevealed} />
            </div>
            <div className="mt-5 min-h-[88px] w-full max-w-sm text-center">
              {caption ? (
                <>
                  <p className="font-display text-3xl uppercase leading-none">{caption.title}</p>
                  {current.kind === "card" && (
                    <p className="mt-1 text-[12px] font-bold uppercase tracking-widest" style={{ color: FINISH_COLORS[current.card.finish][1] }}>
                      {FINISH_LABEL[current.card.finish]}{current.card.serial && current.card.printRun ? ` · #${current.card.serial} of ${current.card.printRun}` : ""}
                    </p>
                  )}
                  <p className="mt-1.5 text-[12px] text-white/70">{caption.sub}</p>
                  {levelUp && (
                    <p className="mx-auto mt-2 inline-flex animate-[levelUpPop_600ms_cubic-bezier(.2,1.4,.4,1)_both] items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[12px] font-bold uppercase tracking-wide text-primary-foreground">
                      <ArrowUpCircle className="h-4 w-4" /> Level up · {TIER_LABEL[levelUp.to]}
                    </p>
                  )}
                  <p className="mt-3 text-[11px] uppercase tracking-widest text-white/40">{index + 1 >= items.length ? "Tap for your pack" : "Tap for the next card"}</p>
                </>
              ) : (
                <p className="text-[12px] uppercase tracking-widest text-white/50">Tap the card</p>
              )}
            </div>
          </div>
        )}

        {phase === "summary" && result && (
          <div className="w-full max-w-md">
            <p className="text-center font-display text-3xl uppercase">Your pack</p>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {items.map((it, i) => (
                <div key={i}>
                  {it.kind === "card" ? <SetCardArt spec={specFromSetCard(it.card)} width={96} interactive={false} /> : <MultiplierArt spec={specFromMultiplier(it.m, set)} width={96} interactive={false} />}
                  <p className="mt-1 truncate text-center text-[10px] font-semibold uppercase">{it.kind === "card" ? it.card.name : "Multiplier"}</p>
                  <p className="truncate text-center text-[9px] uppercase text-white/50">{it.kind === "card" ? (it.card.duplicate ? `Spare · ${FINISH_LABEL[it.card.finish]}` : FINISH_LABEL[it.card.finish]) : FINISH_LABEL[it.m.finish]}</p>
                  {it.kind === "card" && (
                    <div className="mt-1 flex justify-center">
                      <ShareButton
                        size="sm"
                        label="Send"
                        className="inline-flex h-7 items-center gap-1 rounded-full bg-white/10 px-2.5 text-[10px] font-semibold uppercase tracking-wide text-white active:bg-white/20"
                        share={() => setCardShare(specFromSetCard(it.card), packUser?.id ?? null)}
                        image={() => setCardImage(specFromSetCard(it.card))}
                        filename={`${it.card.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-pull.png`}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
            {result.levelUps.length > 0 && (
              <div className="mt-3 space-y-1 rounded-xl bg-white/10 p-3 text-[12px]">
                {result.levelUps.map((l) => {
                  const name = result.cards.find((c) => c.athleteId === l.athleteId)?.name ?? "Your player";
                  return <p key={l.athleteId} className="flex items-center gap-1.5 font-semibold"><ArrowUpCircle className="h-4 w-4 text-primary" /> {name} reached {TIER_LABEL[l.to]}</p>;
                })}
              </div>
            )}
            <p className="mt-3 text-center text-[11px] text-white/50">{result.setPoints.toLocaleString()} Set Points · {result.balance.toLocaleString()} BB Points</p>
            <div className="mt-4 grid gap-2">
              {onAgain && <Button type="button" className="h-11" onClick={onAgain}>{againLabel ?? "Open another"}</Button>}
              <Button asChild variant="secondary" className="h-11"><Link to="/cards" search={{ view: "binder", u: undefined }} onClick={onClose}>Go to my binder</Link></Button>
              <Button type="button" variant="ghost" className="h-11 text-white" onClick={onClose}>Done</Button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
