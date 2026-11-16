/**
 * Opening a pack box, full screen:
 *  1. sealed — the box floats in its wrap; swipe across it to tear the cellophane.
 *  2. lid    — tap (or swipe up) and the lid swings back on its hinge, light pours out.
 *  3. shelf  — the packs rise out of the box and fan into a shelf; tap one to rip it
 *              (the normal pack opening), or "Open next". Opened packs leave the shelf.
 *  4. done   — every pack opened: the box's best pulls and what it hit.
 * A box's packs are pack_gifts rows, opened with openGiftPackFn (no daily limit).
 * Leaving midway keeps the rest in the box ("Your boxes" in the store).
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Box as BoxIcon, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { haptic } from "@/lib/haptics";
import { boom, charge, chime, rip, tick } from "@/lib/card-sound";
import { FINISH_LABEL, PACK_KIND_LABEL, finishRank, type CardSetInfo, type Finish, type GiftFloor, type PackKind } from "@/lib/packs";
import { hitLabel } from "@/lib/pack-boxes";
import { markPackRevealed, openGiftPackFn, unsealBoxFn } from "@/lib/packs.functions";
import type { BoxArtSpec } from "@/lib/card-print";
import { FOILS } from "@/lib/card-materials";
import { Box3D, PackThumb } from "./live-box";
import { PackOpening, type PackResult } from "./pack-opening";
import { SetCardArt, packSpec, specFromSetCard } from "./set-card-art";
import { useReducedMotion } from "./card-art-view";
import { useCards3 } from "./use-cards3";
import { roomSupported } from "./room/room-lazy";
import type { BoxStageApi } from "./room/box-stage-3d";

/** Cards 3.0: the box sits on the Card Room's table in 3D. */
const BoxStage3D = lazy(() => import("./room/box-stage-3d"));

export interface OpenBox {
  id: string;
  /** null = a gift box: the person picks the sport before opening. */
  kind: PackKind | null;
  size: number;
  hit: GiftFloor | null;
  unsealed: boolean;
  packs: string[];
  gift?: { from: string; note: string; luck: number; juiced?: boolean } | null;
}

const KIND_CHOICES: { kind: PackKind; label: string; sub: string }[] = [
  { kind: "nba", label: "NBA", sub: "Basketball" },
  { kind: "nfl_off", label: "NFL Offense", sub: "QB · RB · WR · TE" },
  { kind: "nfl_def", label: "NFL Defense", sub: "Defenders" },
];

/** What the box promises, in words: "Glass or better", or the odds boost when there's no set hit. */
export function boxPromise(hit: GiftFloor | null, luck = 1): string {
  if (hit) return hitLabel(hit);
  return luck > 1 ? `${luck}× better odds` : "Normal odds";
}

const FINISH_GLOW: Partial<Record<Finish, string>> = { holo: "#b9e6ff", refractor: "#c9a6ff", ice: "#9ee8ff", glass: "#d8f3ff", nebula: "#b28bff", goldfoil: "#ffd766", molten: "#ff8a3d", super: "#ff6ad5", moment: "#f5cd57", black: "#ffffff" };

export function boxSpec(set: CardSetInfo, kind: PackKind | null, size: number, hit: GiftFloor | null, luck = 1, juiced = false): BoxArtSpec {
  // A gift box with no sport yet prints "GIFT BOX" where the sport goes. Only a juiced box
  // shows its boost (sticker, boosted odds on the back); otherwise it looks like any box.
  return { ...packSpec(set, kind ?? "nfl_off"), ...(kind ? {} : { kind: undefined, kindLabel: "Gift box" }), size, hitLabel: boxPromise(hit, juiced ? luck : 1), ...(juiced ? { juiced: true, luck } : {}) };
}

/* ---------- particles: cellophane shards, gold dust ---------- */

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; rot: number; vr: number; color: string; shard: boolean }

function useSparks(on: boolean) {
  const ref = useRef<HTMLCanvasElement>(null);
  const list = useRef<Spark[]>([]);
  const raf = useRef(0);
  const loop = useRef<() => void>(() => {});
  loop.current = () => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d");
    if (!g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== c.clientWidth * dpr) { c.width = c.clientWidth * dpr; c.height = c.clientHeight * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, c.clientWidth, c.clientHeight);
    const next: Spark[] = [];
    for (const p of list.current) {
      p.life += 1; if (p.life > p.max) continue;
      p.vy += p.shard ? 0.18 : -0.01; p.vx *= 0.985; p.vy *= p.shard ? 0.99 : 0.97;
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      const al = 1 - p.life / p.max;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = al;
      if (p.shard) {
        g.fillStyle = p.color; g.beginPath(); g.moveTo(-p.size, -p.size * 0.4); g.lineTo(p.size * 0.9, -p.size * 0.7); g.lineTo(p.size * 0.5, p.size * 0.6); g.closePath(); g.fill();
        g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 0.6; g.stroke();
      } else {
        g.shadowColor = p.color; g.shadowBlur = 8; g.fillStyle = p.color; g.beginPath(); g.arc(0, 0, p.size, 0, Math.PI * 2); g.fill();
      }
      g.restore();
      next.push(p);
    }
    list.current = next;
    if (next.length) raf.current = requestAnimationFrame(() => loop.current());
    else raf.current = 0;
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const emit = (x: number, y: number, n: number, o: { shard?: boolean; colors?: string[]; power?: number; up?: boolean } = {}) => {
    if (!on) return;
    const colors = o.colors ?? ["#ffffff", "#e8f0ff", "#ffe9a8"];
    for (let i = 0; i < n; i += 1) {
      const a = o.up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.6 : Math.random() * Math.PI * 2;
      const sp = (o.power ?? 1) * (o.shard ? 2 + Math.random() * 5 : 0.6 + Math.random() * 2.6);
      list.current.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: o.shard ? 60 + Math.random() * 40 : 70 + Math.random() * 70, size: o.shard ? 4 + Math.random() * 7 : 1 + Math.random() * 2.4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, color: colors[i % colors.length]!, shard: Boolean(o.shard) });
    }
    if (!raf.current) raf.current = requestAnimationFrame(() => loop.current());
  };
  return [ref, emit] as const;
}

/* ---------- the opening ---------- */

type Phase = "choose" | "sealed" | "lid" | "opening" | "shelf" | "pack" | "done";

export function BoxOpening({ box, set, onClose }: { box: OpenBox; set: CardSetInfo; onClose: () => void }) {
  const qc = useQueryClient();
  const reduced = useReducedMotion();
  // Gift boxes come without a sport: you pick it first, and every pack opens in it.
  const [kind, setKind] = useState<PackKind | null>(box.kind);
  // The boost always applies; it's only named on screen when the sender chose "juiced".
  const juiced = Boolean(box.gift?.juiced);
  const luck = juiced ? box.gift?.luck ?? 1 : 1;
  const spec = useMemo(() => boxSpec(set, kind, box.size, box.hit, luck, juiced), [set, kind, box.size, box.hit, luck, juiced]);
  const vw = typeof window === "undefined" ? 380 : window.innerWidth;
  const boxW = Math.min(300, Math.round(vw * 0.68));
  const [phase, setPhase] = useState<Phase>(!box.kind ? "choose" : box.unsealed ? "lid" : "sealed");
  const [wrap, setWrap] = useState(box.unsealed ? 0 : 1);
  const [lid, setLid] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [left, setLeft] = useState<string[]>(box.packs);
  const [results, setResults] = useState<PackResult[]>([]);
  const [risen, setRisen] = useState(false);
  const [tear, setTear] = useState<{ x0: number; x1: number; y: number } | null>(null);
  const [opening, setOpening] = useState<{ giftId: string; result: PackResult | null; failed: boolean; finished: boolean } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lightRef = useRef<HTMLDivElement>(null);
  const [sparkRef, emit] = useSparks(!reduced);
  const drag = useRef<{ x: number; y: number; t: number } | null>(null);
  const cards3 = useCards3();
  const [webgl] = useState(() => roomSupported());
  const use3d = cards3 && webgl;
  const stage3d = useRef<BoxStageApi | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Light follows the tilt (and sways on its own when left alone).
  const tiltRef = useRef(tilt);
  tiltRef.current = tilt;
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const st = { x: 0, y: 0 };
    const frame = (now: number) => {
      const time = (now - t0) / 1000;
      const want = drag.current ? tiltRef.current : { x: Math.sin(time * 0.6) * 0.5, y: Math.cos(time * 0.45) * 0.35 };
      st.x += (want.x - st.x) * 0.08; st.y += (want.y - st.y) * 0.08;
      lightRef.current?.style.setProperty("--tx", st.x.toFixed(3));
      lightRef.current?.style.setProperty("--ty", st.y.toFixed(3));
      raf = requestAnimationFrame(frame);
    };
    if (!reduced) raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  const center = () => {
    const r = stageRef.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : { x: vw / 2, y: 300, w: boxW, h: boxW * 0.64 };
  };

  /* 1 — tear the wrap */
  const tearWrap = () => {
    if (phase !== "sealed") return;
    haptic("medium"); rip();
    const c = center();
    for (let i = 0; i < 6; i += 1) setTimeout(() => emit(c.x - c.w / 2 + (c.w * i) / 5, c.y, 9, { shard: true, colors: ["rgba(255,255,255,.75)", "rgba(220,235,255,.6)", "rgba(255,240,210,.6)"], power: 1.2 }), i * 35);
    setWrap(0);
    stage3d.current?.tearWrap();
    setPhase("lid");
    void unsealBoxFn({ data: { boxId: box.id, kind } }).catch(() => null);
    setTimeout(() => setTear(null), 500);
  };

  /* 2 — open the lid */
  const openLid = () => {
    if (phase !== "lid") return;
    setPhase("opening");
    if (use3d) {
      stage3d.current?.openLid();
      setLid(1);
      setTimeout(() => { setPhase("shelf"); setRisen(true); }, reduced ? 50 : 2100);
      return;
    }
    haptic("success"); charge();
    setLid(1);
    const c = center();
    setTimeout(() => { boom(); haptic("success"); emit(c.x, c.y - c.h * 0.35, 60, { colors: ["#ffe9a8", "#ffffff", set.color, "#ffd766"], up: true, power: 1.4 }); }, reduced ? 0 : 650);
    setTimeout(() => { setPhase("shelf"); setTimeout(() => setRisen(true), 40); chime(); }, reduced ? 50 : 1250);
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (phase === "sealed") { const r = e.currentTarget.getBoundingClientRect(); setTear({ x0: e.clientX - r.left, x1: e.clientX - r.left, y: e.clientY - r.top }); }
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTilt({ x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: -((e.clientY - r.top) / r.height - 0.5) * 2 });
    const d = drag.current;
    if (!d) return;
    if (phase === "sealed") {
      setTear((t) => (t ? { ...t, x1: e.clientX - r.left } : t));
      if (Math.abs(e.clientX - d.x) > r.width * 0.42) { drag.current = null; tearWrap(); }
      else if (Math.abs(e.clientX - d.x) % 24 < 3) tick(0.08);
    } else if (phase === "lid" && d.y - e.clientY > 50) { drag.current = null; openLid(); }
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    setTilt({ x: 0, y: 0 });
    if (!d) return;
    const tap = performance.now() - d.t < 300 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10;
    if (phase === "sealed") { if (tap) tearWrap(); else setTear(null); }
    else if (phase === "lid" && tap) openLid();
  };

  /* 3 — open a pack */
  const openPack = async (giftId: string) => {
    haptic("medium");
    stage3d.current?.setVisible(false);
    setOpening({ giftId, result: null, failed: false, finished: false });
    setPhase("pack");
    try {
      const result = await openGiftPackFn({ data: { giftId, kind } });
      setOpening((o) => (o && o.giftId === giftId ? { ...o, result } : o));
      setResults((r) => [...r, result]);
    } catch (e) {
      toast.error((e as Error).message);
      setOpening((o) => (o ? { ...o, failed: true } : o));
    } finally {
      // Opened server-side either way (or failed before): it's no longer on the shelf.
      setLeft((l) => l.filter((id) => id !== giftId));
      void qc.invalidateQueries({ queryKey: ["cards"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
    }
  };
  const finishPack = (packId: string | undefined) => {
    setOpening((o) => (o ? { ...o, finished: true } : o));
    if (packId) void markPackRevealed({ data: { packId } }).catch(() => null);
  };
  const closePack = () => {
    const o = opening;
    setOpening(null);
    if (o && o.result && !o.finished) toast.success("Pack saved. Finish opening it from Packs. Same cards.");
    void qc.invalidateQueries({ queryKey: ["cards", "unfinished"] });
    setPhase(left.length ? "shelf" : "done");
    stage3d.current?.setVisible(true);
  };

  const best = useMemo(() => {
    const cards = results.flatMap((r) => r.cards);
    return [...cards].sort((a, b) => finishRank(b.finish) - finishRank(a.finish) || b.bbScore - a.bbScore);
  }, [results]);
  const bestFinish = best[0]?.finish ?? null;
  const hitFound = box.hit != null && bestFinish != null && finishRank(bestFinish) >= finishRank(box.hit);
  const glow = bestFinish && FINISH_GLOW[bestFinish] ? FINISH_GLOW[bestFinish]! : set.color;
  const opened = box.size - left.length;

  // Shelf layout: 5 per row.
  const cols = 5;
  const slotW = Math.min(62, Math.floor((vw - 40) / cols) - 8);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div ref={lightRef} className="fixed inset-0 z-[115] flex flex-col overflow-hidden text-white" role="dialog" aria-modal="true" aria-label={`${set.name} box`}>
      <div aria-hidden className="absolute inset-0 bg-[#05060a]" />
      {use3d && kind && phase !== "choose" && (
        <Suspense fallback={null}>
          <BoxStage3D set={set} spec={spec} count={left.length} unsealed={box.unsealed} dim={phase === "done"} apiRef={stage3d}
            onTapBox={() => { if (phase === "sealed") tearWrap(); else if (phase === "lid") openLid(); }}
            onTapPack={(i) => { const id = left[i]; if (phase === "shelf" && id) void openPack(id); }}
            onSwipe={(dx, dy) => { if (phase === "sealed" && Math.abs(dx) > 40) tearWrap(); else if (phase === "lid" && -dy > 40) openLid(); }} />
        </Suspense>
      )}
      {!use3d && <div aria-hidden className="absolute inset-0 transition-opacity duration-700" style={{ background: `radial-gradient(circle at 50% 42%, ${set.color}55, transparent 68%)` }} />}
      {!use3d && !reduced && <div aria-hidden className="pointer-events-none absolute left-1/2 top-[40%] h-[160vmax] w-[160vmax] animate-[sheenDrift_44s_linear_infinite] opacity-[0.06]" style={{ background: `conic-gradient(from 0deg, transparent 0deg, ${set.color} 40deg, transparent 90deg, transparent 180deg, #ffffff 215deg, transparent 260deg)` }} />}

      <div className="relative z-[4] flex items-center justify-between px-4 pt-[max(1rem,var(--safe-top))]">
        <div>
          <p className="flex items-center gap-2 font-display text-2xl uppercase leading-none">{set.name}{juiced && <JuicedBadge luck={luck} />}</p>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-white/60">{box.size}-pack {box.gift ? "gift box" : "box"} · {kind ? PACK_KIND_LABEL[kind] : `from ${box.gift?.from ?? "BB Sports"}`}{phase === "shelf" || phase === "done" ? ` · ${left.length} left` : ""}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"><X className="h-4 w-4" /></button>
      </div>

      {phase === "choose" && (
        <div className="relative z-[4] flex flex-1 flex-col items-center justify-center px-5 text-center">
          {box.gift && (
            <>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/55">A gift from {box.gift.from}</p>
              {box.gift.note && <p className="mt-2 max-w-xs text-sm italic text-white/85">“{box.gift.note}”</p>}
            </>
          )}
          <p className="mt-5 font-display text-3xl uppercase leading-none">Pick your sport</p>
          <p className="mt-1 text-[12px] text-white/60">All {box.size} packs open in the sport you pick. You can't change it after.</p>
          <div className="mt-5 grid w-full max-w-sm gap-2.5">
            {KIND_CHOICES.map((c) => (
              <button
                key={c.kind}
                type="button"
                onClick={() => { haptic("medium"); tick(0.1); setKind(c.kind); setPhase("sealed"); }}
                className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.06] p-2.5 text-left transition-transform active:scale-[0.98]"
              >
                <PackThumb spec={boxSpec(set, c.kind, box.size, box.hit, luck, juiced)} width={44} />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl uppercase leading-none">{c.label}</span>
                  <span className="block text-[11px] text-white/55">{c.sub}</span>
                </span>
                <span className="rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide">Pick</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-white/45">{box.size} packs · {boxPromise(box.hit, luck)}{box.hit && luck > 1 ? ` · ${luck}× better odds` : ""}</p>
        </div>
      )}

      {phase !== "done" && phase !== "choose" && (
        <div className={`relative z-[4] flex flex-1 flex-col items-center px-4 ${use3d ? "pointer-events-none justify-end pb-[max(1.25rem,var(--safe-bottom))]" : "justify-center"}`}>
          {/* shelf of packs above the open box */}
          {!use3d && (phase === "shelf" || phase === "pack") && (
            <div className="relative mb-6 grid justify-center gap-2" style={{ gridTemplateColumns: `repeat(${cols}, ${slotW}px)` }}>
              {left.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => phase === "shelf" && void openPack(id)}
                  aria-label={`Open pack ${opened + i + 1}`}
                  className="relative"
                  style={{
                    transform: risen || reduced ? "translateY(0) scale(1) rotate(0deg)" : `translateY(${180 + Math.floor(i / cols) * 40}px) scale(.35) rotate(${(i % 2 ? 1 : -1) * 8}deg)`,
                    opacity: risen || reduced ? 1 : 0,
                    transition: `transform 700ms cubic-bezier(.2,1.25,.35,1) ${i * 45}ms, opacity 300ms ease ${i * 45}ms`,
                  }}
                >
                  <PackThumb spec={spec} width={slotW} className="transition-transform duration-200 active:scale-95" />
                </button>
              ))}
            </div>
          )}

          {!use3d && <div
            ref={stageRef}
            className={`relative ${phase === "sealed" || phase === "lid" ? (reduced ? "" : "animate-[packFloat_3.6s_ease-in-out_infinite]") : ""}`}
            style={{ width: boxW, height: boxW * 0.64, perspective: 1400, touchAction: "none", transform: phase === "shelf" || phase === "pack" ? "scale(.62)" : "none", transition: "transform 700ms cubic-bezier(.2,.8,.2,1)" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => { drag.current = null; setTear(null); setTilt({ x: 0, y: 0 }); }}
          >
            {/* glow behind, shadow below */}
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[170%] w-[150%] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${set.color}77, transparent 65%)` }} />
            <div aria-hidden className="pointer-events-none absolute -bottom-[26%] left-1/2 -z-10 h-[16%] w-[95%] -translate-x-1/2 rounded-[50%] bg-black/80 blur-lg" />
            {/* light pouring up out of the open box */}
            {lid > 0 && !reduced && (
              <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-120%] -z-[1] h-[150%] w-[180%] -translate-x-1/2 bb-pulse" style={{ background: `conic-gradient(from -40deg at 50% 100%, transparent 0deg, ${set.color}66 14deg, #fff2c299 30deg, ${set.color}66 46deg, #ffffff88 58deg, transparent 80deg, transparent 360deg)`, maskImage: "linear-gradient(to top, black 10%, transparent 92%)", WebkitMaskImage: "linear-gradient(to top, black 10%, transparent 92%)", filter: "blur(5px)" }} />
            )}
            <div className="absolute inset-0 flex items-center justify-center">
              <Box3D
                spec={spec}
                width={boxW}
                rx={(phase === "shelf" || phase === "pack" ? -34 : phase === "opening" ? -30 : -14) + tilt.y * 8}
                ry={(phase === "shelf" || phase === "pack" ? -14 : -30) + tilt.x * 14}
                lid={lid}
                wrap={wrap}
                glow={lid > 0 ? "#fff2c2" : null}
                ease={drag.current ? 0 : phase === "opening" ? 1100 : 500}
              />
            </div>
            {/* the tear line while you drag across the wrap */}
            {tear && phase === "sealed" && Math.abs(tear.x1 - tear.x0) > 4 && (
              <svg className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden width="100%" height="100%">
                <line x1={tear.x0} y1={tear.y} x2={tear.x1} y2={tear.y + Math.sin(tear.x1 / 9) * 3} stroke="#ffffff" strokeWidth={2.5} strokeLinecap="round" style={{ filter: "drop-shadow(0 0 6px #ffffff) drop-shadow(0 0 12px #9ad7ff)" }} />
                <circle cx={tear.x1} cy={tear.y} r={5} fill="#fff" style={{ filter: "drop-shadow(0 0 10px #ffffff)" }} />
              </svg>
            )}
          </div>}

          <div className={`relative min-h-[84px] w-full max-w-sm text-center ${use3d ? "[&_button]:pointer-events-auto [text-shadow:0_1px_10px_rgba(0,0,0,0.9)]" : "mt-10"}`}>
            {phase === "sealed" && (
              <>
                <p className="text-sm font-semibold text-white/85">Swipe across the box to tear the wrap</p>
                <button type="button" onClick={tearWrap} className="mt-2 text-[12px] font-semibold uppercase tracking-widest text-white/50">Tear it</button>
              </>
            )}
            {phase === "lid" && (
              <>
                <p className="text-sm font-semibold text-white/85">Tap the box or swipe up to open the lid</p>
                <p className="mt-1 text-[11px] uppercase tracking-widest text-white/50">{box.hit ? `One pack inside is ${hitLabel(box.hit)}` : boxPromise(null, luck)}{box.hit && luck > 1 ? ` · ${luck}× better odds` : ""}</p>
              </>
            )}
            {phase === "shelf" && (
              <>
                <p className="text-[11px] uppercase tracking-widest text-white/60">{hitFound ? `Box hit pulled · ${FINISH_LABEL[bestFinish!]}` : box.hit ? `${hitLabel(box.hit)} is in one of these` : boxPromise(null, luck)}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button type="button" className="h-12 text-base font-bold" disabled={!left.length} onClick={() => left[0] && void openPack(left[0])}>Open next pack</Button>
                  <Button type="button" variant="secondary" className="h-12" onClick={onClose}>Save the rest</Button>
                </div>
                <p className="mt-2 text-[11px] text-white/45">Or tap any pack. Packs you leave stay in the box.</p>
              </>
            )}
          </div>
        </div>
      )}

      {phase === "done" && (
        <div className="relative z-[4] flex flex-1 flex-col items-center overflow-y-auto px-4 pb-[max(1rem,var(--safe-bottom))] pt-4">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.3em] text-white/55"><BoxIcon className="h-3.5 w-3.5" /> Box complete</p>
          <p className="mt-1 font-display text-4xl uppercase leading-none" style={{ color: glow, textShadow: `0 0 24px ${glow}88` }}>{bestFinish ? FINISH_LABEL[bestFinish] : "All opened"}</p>
          <p className="mt-1 text-[12px] text-white/65">{hitFound ? "Box hit pulled" : results.length ? "Best pull this session" : "Every pack in this box is opened"}</p>
          {best.length > 0 && (
            <>
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {best.slice(0, 6).map((c, i) => (
                  <div key={`${c.printId}-${i}`} className="w-[96px] animate-[dealIn_520ms_cubic-bezier(.2,1.1,.4,1)_both]" style={{ animationDelay: `${i * 90}ms` }}>
                    <SetCardArt spec={specFromSetCard(c)} width={96} interactive={i === 0} />
                    <p className="mt-1 truncate text-center text-[10px] font-semibold uppercase">{c.name}</p>
                    <p className="truncate text-center text-[9px] uppercase" style={{ color: FINISH_GLOW[c.finish] ?? "rgba(255,255,255,.6)" }}>{FINISH_LABEL[c.finish]}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {(Object.keys(FOILS) as Finish[]).filter((f) => f !== "base" && best.some((c) => c.finish === f)).sort((x, y) => finishRank(y) - finishRank(x)).map((f) => (
                  <span key={f} className="rounded-full border px-2.5 py-1 text-[11px] font-semibold" style={{ borderColor: `${FINISH_GLOW[f] ?? "#fff"}88`, color: FINISH_GLOW[f] ?? "#fff" }}>{best.filter((c) => c.finish === f).length}× {FINISH_LABEL[f]}</span>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-white/50">{results.reduce((n, r) => n + r.cards.length, 0)} cards from {results.length} pack{results.length === 1 ? "" : "s"}</p>
            </>
          )}
          <Button type="button" className="mt-5 h-12 w-full max-w-sm text-base font-bold" onClick={onClose}>Done</Button>
        </div>
      )}

      <canvas ref={sparkRef} aria-hidden className="pointer-events-none fixed inset-0 z-[5] h-full w-full" />

      {opening && (
        <PackOpening
          set={set}
          sport={kind ?? "nfl_off"}
          result={opening.result}
          failed={opening.failed}
          onClose={closePack}
          onFinished={() => finishPack(opening.result?.packId)}
          {...(left.length > 0 ? { onAgain: () => { const nextId = left[0]!; closePack(); setTimeout(() => void openPack(nextId), 60); }, againLabel: `Open next pack · ${left.length} left` } : { onAgain: closePack, againLabel: "See the box" })}
        />
      )}
    </div>,
    document.body,
  );
}

/** The neon JUICED tag for a juiced gift box (matches the sticker on the box). */
export function JuicedBadge({ luck, large = false }: { luck: number; large?: boolean }) {
  return (
    <span
      className={`inline-flex -rotate-6 items-center gap-1 rounded-md border-2 border-white/90 font-display uppercase leading-none tracking-wide text-white bb-pulse ${large ? "px-2.5 py-1 text-lg" : "px-1.5 py-0.5 text-[11px]"}`}
      style={{ background: "linear-gradient(120deg, #ff3ea5, #ff7a1a 55%, #ffd23f)", boxShadow: "0 0 18px rgba(255,60,170,0.65)" }}
    >
      Juiced{luck > 1 ? <span className={large ? "text-sm" : "text-[9px]"}>{luck}×</span> : null}
    </span>
  );
}

