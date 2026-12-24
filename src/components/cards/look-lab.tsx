import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cards3LiveQuery, setCards3Live } from "@/lib/cards3.functions";
/**
 * Look Lab — Site Admin only. A test bench for the Cards 3.0 look: one sample
 * Set Card drawn two ways, the look that's live today and the layered test look
 * (card-gl.ts drawFoilLab), so the two can be judged on a real phone before
 * anything changes for members. Nothing here reads or writes data, and no
 * member screen draws with the test look.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Sparkles, X } from "lucide-react";

import { CARD_H, CARD_W, type SetCardArtSpec } from "@/lib/card-art";
import { drawExpansionLab, drawFoilLab, expansionMode, livePixels, LAB_FINISHES, type LabFinish } from "@/lib/card-gl";
import { BULBS_UV, shiftHue, typeArt, withFinishNames } from "@/lib/card-print-types";
import { CARD_TYPE_LABEL, CARD_TYPE_BLURB, type InsertType } from "@/lib/card-types";
import { buildCase, CASE_LABEL, dieCut, LAB_SETS, type CaseKind } from "./look-extras";
import { BinderMount, MomentsMount, RoomMount, ShelfMount } from "./look-extras-view";
import { drawSetPrint, setMasks } from "@/lib/card-print";
import { drawSetPrint3, LOOK_NAME, setMasks3, SET_PATTERN } from "@/lib/card-print3";
import { PRINT_RUN, type CardSetInfo, type Finish } from "@/lib/packs";
import { gyroOn, gyroTilt, requestGyro, useGyro } from "./card-motion";
import { useReducedMotion } from "./card-art-view";
import { LiveCard } from "./live-card";

/** Test openings run on the same 3D stage members get (three.js loads only then). */
const LabStage = lazy(() => import("./stage/lab-stage"));
import { cards4On, setCards4Preview } from "@/lib/cards4";
import { useCards4 } from "./use-cards4";
import { cardRoomTestOn, cards3PreviewOn, setCardRoomTest, setCards3Preview } from "@/lib/cards3";

/** Three art finishes keep their scene and get new effects on top. Black 1/1 is rebuilt from scratch in the foil test shader. */
const ART_FINISHES = ["glass", "nebula", "molten"] as const;
type ArtFinish = (typeof ART_FINISHES)[number];
export type LookFinish = LabFinish | ArtFinish;
const LOOK_FINISHES: readonly LookFinish[] = ["base", "chrome", "prism", "etch", "glass", "nebula", "gold", "molten", "apex", "black"];
const isArt = (f: LookFinish): f is ArtFinish => (ART_FINISHES as readonly string[]).includes(f);

/** The finish each test look would replace. */
const NOW: Record<LookFinish, Finish> = { base: "base", chrome: "holo", prism: "refractor", etch: "ice", gold: "goldfoil", apex: "super", glass: "glass", nebula: "nebula", molten: "molten", black: "black" };
const LABEL: Record<LookFinish, { name: string; was: string; note: string }> = {
  base: { name: "Base", was: "Base", note: "Matte paper. Gloss only on the number, frame and seals." },
  chrome: { name: "Chrome", was: "Holo", note: "A mirror under the ink: cold steel, a hard horizon line and a wide band of light. No color." },
  prism: { name: "Prism", was: "Refractor", note: "A refractor: microscopic circular grooves around the number throw two rainbow arms that sweep round the card as it tilts." },
  etch: { name: "Etch", was: "Cracked Ice", note: "Black chrome engraved by machine, a different pattern for every set. Each groove is a real V: team-color foil on the lit wall, a dark mirror on the other." },
  gold: { name: "Gold", was: "Gold Foil", note: "The whole print re-struck in gold, with fine engraving and black lacquer." },
  apex: { name: "Apex", was: "Superfractor", note: "A turning gold spiral that splits the light into color, god rays from behind the number, starlight in the gold and a ring of light that rolls out every few seconds." },
  glass: { name: "Stained Glass", was: "Stained Glass", note: "The window throws its colors onto the stone below and the beams swing as you tilt. Dust in the light." },
  nebula: { name: "Nebula", was: "Nebula", note: "Aurora ribbons drift through it, a shooting star crosses every few seconds, the number glows." },
  molten: { name: "Molten", was: "Molten", note: "Heat rolls out from the number through the cracks, embers rise, the iron frame runs hot." },
  black: { name: "Black 1/1", was: "Black 1/1", note: "Rebuilt. Black lacquer you can see into, the city in gold leaf, a jewel-cut number, gold-filled fractures, a border of set diamonds and a gilded edge." },
};
type Core = "white" | "black" | "gold";
const CORE: Record<LookFinish, Core> = { base: "white", chrome: "white", prism: "white", etch: "black", gold: "gold", apex: "gold", glass: "black", nebula: "black", molten: "black", black: "gold" };
const CORE_COLORS: Record<Core, [string, string]> = { white: ["#f4f1e8", "#d6d1c3"], black: ["#141418", "#2c2c33"], gold: ["#f1d27a", "#a67c1f"] };

/** Three sample players, so a finish can be judged in more than one team color. */
const SAMPLES = [
  { key: "chase", label: "Chase", sport: "nfl", name: "Ja'Marr Chase", position: "WR", team: "CIN", opponent: "BAL", jersey: "1", teamColor: "#fb4f14", finalScore: "W 34-27", statLine: { rec: 11, rec_yd: 161, rec_td: 2 }, stamp: "rec150" },
  { key: "allen", label: "Allen", sport: "nfl", name: "Josh Allen", position: "QB", team: "BUF", opponent: "MIA", jersey: "17", teamColor: "#00338d", finalScore: "W 31-20", statLine: { pass_yd: 312, pass_td: 3, rush_yd: 54 }, stamp: "td3" },
  { key: "sga", label: "SGA", sport: "nba", name: "Shai Gilgeous-Alexander", position: "G", team: "OKC", opponent: "DEN", jersey: "2", teamColor: "#007ac1", finalScore: "W 121-112", statLine: { pts: 41, reb: 6, ast: 9 }, stamp: "pts40" },
] as const;
export type SampleKey = (typeof SAMPLES)[number]["key"];

export function sampleSpec(set: CardSetInfo | null, finish: LookFinish, who: SampleKey): SetCardArtSpec {
  const now = NOW[finish];
  const run = PRINT_RUN[now] ?? null;
  const p = SAMPLES.find((x) => x.key === who) ?? SAMPLES[0];
  return {
    design: set?.design ?? "pinstripe",
    setName: set?.name ?? "Genesis",
    setNumber: set?.number ?? 1,
    setColor: set?.color ?? "#ff7a1a",
    sport: p.sport,
    name: p.name,
    position: p.position,
    team: p.team,
    opponent: p.opponent,
    jersey: p.jersey,
    teamColor: p.teamColor,
    gameDate: "2026-11-08",
    finalScore: p.finalScore,
    statLine: { ...p.statLine },
    bbScore: 94.2,
    finish: now,
    serial: run ? 17 : null,
    printRun: run,
    stamps: [p.stamp],
    cardType: "base",
  };
}

/** The sample card with the test look: drag it, tilt the phone, or let it sway. */
export function LabCard({ spec, finish, width, live, onFail, holder = "none", clip }: { spec: SetCardArtSpec; finish: LookFinish; width: number; live: boolean; onFail: () => void; holder?: CaseKind; clip?: string | undefined }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const specKey = JSON.stringify(spec);
  const radius = width * 0.056;
  const core = CORE[finish];
  const layers = finish === "black" ? 13 : core === "white" ? 5 : 9;

  useEffect(() => {
    const target = canvasRef.current;
    if (!target) return;
    const [pw, ph] = livePixels(width);
    const tc = spec.teamColor ?? "";
    const team = /^#[0-9a-f]{6}$/i.test(tc) ? tc : "#2f6fd6";
    // Black 1/1's shader is built around the original layout; every other finish prints in its set's 3.0 design.
    // Inserts print their own art (card-print-types) and draw with the insert's scene.
    const insert = spec.cardType && spec.cardType !== "base" ? withFinishNames(LOOK_NAME, () => typeArt(spec)) : null;
    const old = finish === "black" && !insert;
    const printKey = `lab3:p:${old ? "o" : "n"}:${specKey}`;
    const maskKey = `lab3:m:${old ? "o" : "n"}:${specKey}`;
    const print = () => {
      const c = document.createElement("canvas");
      c.width = CARD_W; c.height = CARD_H;
      const g = c.getContext("2d");
      if (insert) return insert.print;
      if (g) (old ? drawSetPrint : drawSetPrint3)(g, spec);
      return c;
    };
    const masks = () => (insert ? insert.masks : old ? setMasks(spec) : setMasks3(spec));
    const tilt = { x: 0.22, y: -0.12 };
    const vel = { x: 0, y: 0 };
    const goal = { x: 0.22, y: -0.12 };
    const art = insert ? expansionMode(spec.finish, spec.cardType) : isArt(finish) ? expansionMode(spec.finish, "base") : null;
    const team2 = shiftHue(team, 35, -0.08);
    const draw = (time: number) => {
      if (insert || isArt(finish)) {
        if (!art) return false;
        return drawExpansionLab(target, pw, ph, { ...art, tilt: [tilt.x, tilt.y], time, sweep: -1, team, team2, bulbs: BULBS_UV }, printKey, print, maskKey, masks);
      }
      return drawFoilLab(target, pw, ph, { finish, tilt: [tilt.x, tilt.y], time, team, pattern: SET_PATTERN[spec.design] }, printKey, print, maskKey, masks);
    };
    const place = () => {
      const el = tiltRef.current;
      if (el) el.style.transform = `rotateY(${tilt.x * 22}deg) rotateX(${-tilt.y * 18}deg)`;
      const sh = shadowRef.current;
      if (sh) sh.style.transform = `translate(${-tilt.x * width * 0.07}px, ${width * 0.08 + tilt.y * width * 0.05}px) scale(${0.96 - Math.abs(tilt.x) * 0.03})`;
    };
    if (!draw(0)) { onFail(); return; }
    place();
    if (!live) return;

    let dragging = false;
    let stopped = false;
    let raf = 0;
    const t0 = performance.now();
    let last = t0;
    const frame = (now: number) => {
      if (stopped) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const time = (now - t0) / 1000;
      if (!dragging) {
        if (gyroOn()) { const g = gyroTilt(); goal.x = g.x; goal.y = g.y; }
        else { goal.x = Math.sin(time * 0.5) * 0.55; goal.y = Math.cos(time * 0.37) * 0.36; }
      }
      const k = dragging ? 60 : 22, c = 2 * Math.sqrt(k);
      vel.x += (k * (goal.x - tilt.x) - c * vel.x) * dt;
      vel.y += (k * (goal.y - tilt.y) - c * vel.y) * dt;
      tilt.x += vel.x * dt; tilt.y += vel.y * dt;
      if (!document.hidden) { draw(time); place(); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const stage = stageRef.current;
    let sx = 0, sy = 0, bx = 0, by = 0;
    const down = (e: PointerEvent) => { dragging = true; sx = e.clientX; sy = e.clientY; bx = tilt.x; by = tilt.y; try { stage?.setPointerCapture(e.pointerId); } catch { /* ok */ } };
    const move = (e: PointerEvent) => {
      if (!dragging || !stage) return;
      const r = stage.getBoundingClientRect();
      goal.x = Math.max(-1, Math.min(1, bx + ((e.clientX - sx) / r.width) * 2.2));
      goal.y = Math.max(-1, Math.min(1, by - ((e.clientY - sy) / r.height) * 2.2));
    };
    const up = () => { dragging = false; };
    stage?.addEventListener("pointerdown", down);
    stage?.addEventListener("pointermove", move);
    stage?.addEventListener("pointerup", up);
    stage?.addEventListener("pointercancel", up);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stage?.removeEventListener("pointerdown", down);
      stage?.removeEventListener("pointermove", move);
      stage?.removeEventListener("pointerup", up);
      stage?.removeEventListener("pointercancel", up);
    };
  }, [specKey, finish, width, live]); // eslint-disable-line react-hooks/exhaustive-deps

  // The holder (top loader, one-touch, slab) is built into the tilting element, around the card's body.
  useEffect(() => {
    const host = tiltRef.current;
    if (!host || holder === "none") return;
    const els = buildCase(host, holder, width, spec, layers);
    return () => els.forEach((x) => x.remove());
  }, [holder, width, specKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Give the canvas memory back when the card leaves (iOS holds it until the canvas is shrunk).
  useEffect(() => {
    const c = canvasRef.current;
    return () => { if (c) { c.width = 1; c.height = 1; } };
  }, []);

  const [c0, c1] = CORE_COLORS[core];
  // Black 1/1: a black body with gilded sheets at the face and the back.
  const sheet = (z: number) => (z === layers ? "#0c0c10" : finish === "black" ? (z <= 2 || z >= layers - 2 ? (z % 2 ? c0 : c1) : z % 2 ? "#141418" : "#2c2c33") : z % 2 ? c0 : c1);
  return (
    <div ref={stageRef} data-no-pull className="relative select-none" style={{ width, aspectRatio: "1000 / 1400", touchAction: live ? "none" : undefined }}>
      {/* The shadow sits on the table and slides the other way as the card tilts. */}
      <div ref={shadowRef} aria-hidden className="pointer-events-none absolute inset-[4%] bg-black/70 blur-xl" style={{ borderRadius: radius, ...(holder === "slab" ? { top: "-14%" } : {}) }} />
      <div className="absolute inset-0" style={{ perspective: 1200 }}>
        <div ref={tiltRef} className="absolute inset-0" style={{ transformStyle: "preserve-3d", willChange: live ? "transform" : undefined }}>
          {/* The card's body: thin sheets behind the face, so a tilt shows a real edge and its core. */}
          {Array.from({ length: layers }, (_, i) => layers - i).map((z) => (
            <div key={z} aria-hidden className="absolute inset-0" style={{ transform: `translateZ(-${z}px)`, background: sheet(z), borderRadius: radius, clipPath: clip }} />
          ))}
          <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" role="img" aria-label={`${spec.name} ${LABEL[finish].name} test card`} style={{ borderRadius: radius, clipPath: clip }} />
        </div>
      </div>
    </div>
  );
}

type Tab = "cards" | "room" | "cases" | "inserts" | "binder" | "shelf" | "moments";
const TABS: Array<{ key: Tab; label: string }> = [
  { key: "cards", label: "Cards" }, { key: "room", label: "Room" }, { key: "cases", label: "Cases" }, { key: "inserts", label: "Inserts" },
  { key: "binder", label: "Binder" }, { key: "shelf", label: "Shelf" }, { key: "moments", label: "Moments" },
];
const CASES: CaseKind[] = ["none", "toploader", "onetouch", "slab"];
const INSERTS: InsertType[] = ["city", "boom", "milestone", "rookie", "duo", "holiday"];
const INSERT_FINISHES: LookFinish[] = ["base", "chrome", "prism", "etch", "gold"];

/** A lab set as the opening and box tests take it. */
function labSet(i: number, live: CardSetInfo | null): CardSetInfo {
  const s = LAB_SETS[i] ?? LAB_SETS[0]!;
  return { id: `lab-${s.design}`, number: s.number, name: s.name, design: s.design, color: s.color, tagline: live?.tagline ?? "", startsOn: "", endsOn: "", approved: true, legacy: false };
}

function LookLab({ set, onClose }: { set: CardSetInfo | null; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("cards");
  const [setIdx, setSetIdx] = useState(() => Math.max(0, LAB_SETS.findIndex((x) => x.design === set?.design)));
  const labS = labSet(setIdx, set);
  const [finish, setFinish] = useState<LookFinish>("chrome");
  const [view, setView] = useState<"lab" | "now">("lab");
  const [failed, setFailed] = useState(false);
  const [opening, setOpening] = useState<CardSetInfo | null>(null);
  const [boxing, setBoxing] = useState<CardSetInfo | null>(null);
  const [section, setSection] = useState(false);
  const [holder, setHolder] = useState<CaseKind>("slab");
  const [insert, setInsert] = useState<InsertType>("boom");
  const [zoom, setZoom] = useState<{ spec: SetCardArtSpec; finish: LookFinish } | null>(null);
  useEffect(() => { setSection(cards3PreviewOn()); }, []);
  const [width, setWidth] = useState(300);
  const reduced = useReducedMotion();
  const gyro = useGyro(!reduced);
  const [who, setWho] = useState<SampleKey>("chase");
  const spec = sampleSpec(labS, finish, who);
  const info = LABEL[finish];
  const insertFinish: LookFinish = INSERT_FINISHES.includes(finish) ? finish : "base";
  const insertSpec: SetCardArtSpec = { ...sampleSpec(labS, insertFinish, who), cardType: insert };

  useEffect(() => {
    const fit = () => setWidth(Math.max(200, Math.min(330, window.innerWidth - 96, Math.round((window.innerHeight - 380) / 1.4))));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  if (typeof document === "undefined") return null;
  const seg = (v: "lab" | "now", label: string) => (
    <button type="button" onClick={() => setView(v)} aria-pressed={view === v} className={`h-9 flex-1 rounded-full text-[12px] font-bold uppercase tracking-wide ${view === v ? "bg-primary text-primary-foreground" : "text-white/60"}`}>{label}</button>
  );
  const chip = (on: boolean) => `h-9 shrink-0 rounded-full px-3.5 text-[12px] font-bold uppercase tracking-wide ${on ? "bg-white text-black" : "bg-white/10 text-white/70"}`;
  const row = "-mx-4 mt-2 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
  const finishRow = (list: readonly LookFinish[]) => (
    <div className={row}>
      {list.map((f) => (<button key={f} type="button" onClick={() => setFinish(f)} aria-pressed={finish === f} className={chip(finish === f)}>{LABEL[f].name}</button>))}
    </div>
  );
  const fullScene = tab === "binder" || tab === "shelf" || tab === "moments" || tab === "room";
  return createPortal(
    <div className="fixed inset-0 z-[115] flex flex-col overflow-y-auto text-white" role="dialog" aria-modal="true" aria-label="Look Lab" style={{ WebkitUserSelect: "none", userSelect: "none", WebkitTouchCallout: "none" }}>
      <div aria-hidden className="fixed inset-0 bg-[#07080c]" />
      <div aria-hidden className="pointer-events-none fixed inset-0" style={{ background: "radial-gradient(70% 45% at 50% 30%, rgba(255,226,170,0.10), transparent 70%)" }} />
      <div className={`relative mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-[max(1rem,var(--safe-top))] ${fullScene ? "" : "pb-[max(1.5rem,var(--safe-bottom))]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-primary">Site Admin only</p>
            <p className="font-display text-3xl uppercase leading-none">Look Lab</p>
            <p className="mt-1 text-[12px] text-white/60">Cards 3.0 on made-up cards. Nothing here is live.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close Look Lab" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10"><X className="h-4 w-4" /></button>
        </div>

        <div className={row}>
          {TABS.map((t) => (<button key={t.key} type="button" onClick={() => setTab(t.key)} aria-pressed={tab === t.key} className={`h-9 shrink-0 rounded-full px-3.5 text-[12px] font-bold uppercase tracking-wide ${tab === t.key ? "bg-primary text-primary-foreground" : "bg-white/10 text-white/70"}`}>{t.label}</button>))}
        </div>
        {tab !== "shelf" && tab !== "moments" && (
          <div className={row}>
            <span className="flex shrink-0 items-center text-[10px] font-bold uppercase tracking-widest text-white/40">Set</span>
            {LAB_SETS.map((x, i) => (
              <button key={x.design} type="button" onClick={() => setSetIdx(i)} aria-pressed={setIdx === i} className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-bold uppercase tracking-wide ${setIdx === i ? "bg-white text-black" : "bg-white/10 text-white/70"}`}>
                <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />{x.name}
              </button>
            ))}
          </div>
        )}

        {tab === "cards" && (
          <>
            <div className="mt-2 flex gap-1 rounded-full bg-white/10 p-1">
              {seg("lab", "3.0 test")}
              {seg("now", "Live now")}
            </div>
            <div className="flex flex-1 items-center justify-center py-5">
              {opening || boxing ? null : view === "lab" && !failed ? (
                <LabCard key={`${finish}-${who}-${setIdx}`} spec={spec} finish={finish} width={width} live={!reduced} onFail={() => setFailed(true)} />
              ) : view === "lab" ? (
                <p className="max-w-[260px] text-center text-sm text-white/70">This device couldn't draw the test look. The live cards are not affected.</p>
              ) : (
                <LiveCard key={`now-${finish}-${who}`} kind="set" spec={{ ...spec, design: set?.design ?? spec.design }} width={width} />
              )}
            </div>
            <div className="text-center">
              <p className="font-display text-2xl uppercase leading-none">{view === "lab" ? `${labS.name} · ${info.name}` : info.was}</p>
              <p className="mt-1 text-[12px] text-white/60">{view === "lab" ? info.note : `What ${info.was} looks like in the app today.`}</p>
            </div>
            {finishRow(LOOK_FINISHES)}
            <div className="mt-2 flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">Sample</span>
              {SAMPLES.map((p) => (
                <button key={p.key} type="button" onClick={() => setWho(p.key)} aria-pressed={who === p.key} className={`h-8 rounded-full px-3 text-[11px] font-bold uppercase tracking-wide ${who === p.key ? "bg-primary text-primary-foreground" : "bg-white/10 text-white/70"}`}>{p.label}</button>
              ))}
            </div>
            {gyro === "needs-tap" && (
              <button type="button" onClick={() => void requestGyro()} className="mt-3 h-10 rounded-full border border-primary/60 text-[12px] font-bold uppercase tracking-wide text-primary">Tilt with my phone</button>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setOpening(labS)} className="h-11 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">Open a {labS.name} pack</button>
              <button type="button" onClick={() => setBoxing(labS)} className="h-11 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">Break a box</button>
            </div>
            <button type="button" onClick={() => { const next = !section; setCards3Preview(next); setSection(next); }} aria-pressed={section} className={`mt-2 flex h-11 items-center justify-between rounded-full px-4 text-[12px] font-bold uppercase tracking-wide ${section ? "bg-white text-black" : "bg-white/10 text-white/80"}`}>
              <span>New Cards section (only you)</span><span>{section ? "On" : "Off"}</span>
            </button>
            <EveryoneSwitch />
            <Cards4Switch />
            <RoomTestSwitch />
            <div className="mt-4 space-y-1.5 rounded-2xl bg-white/5 p-3 text-[12px] leading-relaxed text-white/65">
              <p><span className="font-semibold text-white">Drag the card or tilt your phone.</span> Switch sets above: every set is its own design now (frame, number, type, skyline, back, pack and box), and every card prints its 3.0 finish name.</p>
              <p><span className="font-semibold text-white">The opening</span> runs in the Break Room. Tear the pack with your finger, read the edges, and watch for the tell before a big card. Turn Sound on in Cards settings to hear it.</p>
              <p>The other tabs: Cases (top loader, one-touch, slab), Inserts (die-cut), Binder, the store Shelf and the Moments wall. Nothing is spent or added anywhere.</p>
            </div>
          </>
        )}

        {tab === "cases" && (
          <>
            <div className="flex flex-1 items-center justify-center py-8">
              {!failed && <LabCard key={`case-${holder}-${finish}-${who}-${setIdx}`} spec={spec} finish={finish} width={Math.round(width * 0.82)} live={!reduced} holder={holder} onFail={() => setFailed(true)} />}
            </div>
            <div className="text-center">
              <p className="font-display text-2xl uppercase leading-none">{CASE_LABEL[holder]}</p>
              <p className="mt-1 text-[12px] text-white/60">{holder === "slab" ? "Sealed with a grade label: set, player, finish and serial." : holder === "onetouch" ? "Thick acrylic, a black gasket and a magnetic seam." : holder === "toploader" ? "Rigid and clear, open at the top." : "No holder."}</p>
            </div>
            <div className={row}>
              {CASES.map((k) => (<button key={k} type="button" onClick={() => setHolder(k)} aria-pressed={holder === k} className={chip(holder === k)}>{CASE_LABEL[k]}</button>))}
            </div>
            {finishRow(LOOK_FINISHES)}
          </>
        )}

        {tab === "inserts" && (
          <>
            <div className="flex flex-1 items-center justify-center py-6">
              {!failed && <LabCard key={`ins-${insert}-${insertFinish}-${who}-${setIdx}`} spec={insertSpec} finish={insertFinish} width={width} live={!reduced} clip={dieCut(insert)} onFail={() => setFailed(true)} />}
            </div>
            <div className="text-center">
              <p className="font-display text-2xl uppercase leading-none">{CARD_TYPE_LABEL[insert]} · die-cut</p>
              <p className="mt-1 text-[12px] text-white/60">{CARD_TYPE_BLURB[insert]}</p>
            </div>
            <div className={row}>
              {INSERTS.map((k) => (<button key={k} type="button" onClick={() => setInsert(k)} aria-pressed={insert === k} className={chip(insert === k)}>{CARD_TYPE_LABEL[k]}</button>))}
            </div>
            {finishRow(INSERT_FINISHES)}
          </>
        )}

        {tab === "room" && (
          <div className="relative -mx-4 mt-2 min-h-[620px] flex-1">
            <RoomMount set={setIdx} />
          </div>
        )}

        {tab === "binder" && (
          <div className="relative -mx-4 mt-2 min-h-[560px] flex-1">
            <BinderMount set={setIdx} color={labS.color} onOpen={(slot) => setZoom({ spec: slot.spec, finish: slot.finish })} />
          </div>
        )}

        {tab === "shelf" && (
          <div className="relative -mx-4 mt-2 min-h-[560px] flex-1">
            <ShelfMount onPick={(i, kind) => { const x = labSet(i, set); setSetIdx(i); if (kind === "pack") setOpening(x); else setBoxing(x); }} />
            <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[11px] font-semibold uppercase tracking-wide text-white/60">Tap a pack to open it · tap a box to break it</p>
          </div>
        )}

        {tab === "moments" && (
          <div className="relative -mx-4 mt-2 min-h-[600px] flex-1">
            <MomentsMount />
          </div>
        )}

        {opening && <Suspense fallback={null}><LabStage set={opening} kind="pack" onClose={() => setOpening(null)} /></Suspense>}
        {boxing && <Suspense fallback={null}><LabStage set={boxing} kind="box" onClose={() => setBoxing(null)} /></Suspense>}
        {zoom && (
          <div className="fixed inset-0 z-[117] flex flex-col items-center justify-center gap-4 bg-black/85 px-4" role="dialog" aria-modal="true" aria-label="Card">
            <LabCard key={`zoom-${zoom.spec.name}-${zoom.finish}`} spec={zoom.spec} finish={zoom.finish} width={width} live={!reduced} holder="toploader" onFail={() => setZoom(null)} />
            <p className="font-display text-2xl uppercase leading-none">{zoom.spec.name} · {LABEL[zoom.finish].name}</p>
            <button type="button" onClick={() => setZoom(null)} className="h-11 w-40 rounded-full bg-white/10 text-[13px] font-bold uppercase tracking-wide">Back to binder</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** The Look Lab button shown to the site admin in the Packs tab. */
export function LookLabEntry({ set }: { set: CardSetInfo | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3 py-2 text-left" aria-label="Open Look Lab">
        <span className="min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-primary">Look Lab</span>
          <span className="block truncate text-[11px] text-muted-foreground">Cards 3.0 test. Only you.</span>
        </span>
        <Sparkles className="h-4 w-4 shrink-0 text-primary" />
      </button>
      {open && <LookLab set={set} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Cards 3.0 for every member (site setting). Asks before switching it on. */
function EveryoneSwitch() {
  const qc = useQueryClient();
  const live = useQuery(cards3LiveQuery(true));
  const on = Boolean(live.data?.live);
  const [busy, setBusy] = useState(false);
  const flip = async () => {
    if (!on && !window.confirm("Turn Cards 3.0 on for everyone? Every member gets the new Cards section, the Card Room and the 3D openings right away.")) return;
    setBusy(true);
    try { await setCards3Live({ data: { live: !on } }); await qc.invalidateQueries({ queryKey: ["cards3", "live"] }); } catch (e) { window.alert((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <button type="button" disabled={busy || live.isLoading} onClick={() => void flip()} aria-pressed={on} className={`mt-2 flex h-11 items-center justify-between rounded-full px-4 text-[12px] font-bold uppercase tracking-wide ${on ? "bg-primary text-primary-foreground" : "bg-white/10 text-white/80"}`}>
      <span>Cards 3.0 for everyone</span><span>{on ? "Live" : "Off"}</span>
    </button>
  );
}

/** The Card Room as your Cards Home, on this device only (a test; members never see it). */
/** Cards 4 on this device: the new look, or exactly what members see. */
function Cards4Switch() {
  const on = useCards4();
  return (
    <button type="button" onClick={() => setCards4Preview(!cards4On())} aria-pressed={on} className={`mt-2 flex h-11 items-center justify-between rounded-full px-4 text-[12px] font-bold uppercase tracking-wide ${on ? "bg-white text-black" : "bg-white/10 text-white/80"}`}>
      <span>New cards look (only you see it)</span><span>{on ? "On" : "Off"}</span>
    </button>
  );
}

function RoomTestSwitch() {
  const [on, setOn] = useState(() => cardRoomTestOn());
  return (
    <button type="button" onClick={() => { setCardRoomTest(!on); setOn(!on); }} aria-pressed={on} className={`mt-2 flex h-11 items-center justify-between rounded-full px-4 text-[12px] font-bold uppercase tracking-wide ${on ? "bg-white text-black" : "bg-white/10 text-white/80"}`}>
      <span>Card Room (testing, only you)</span><span>{on ? "On" : "Off"}</span>
    </button>
  );
}
