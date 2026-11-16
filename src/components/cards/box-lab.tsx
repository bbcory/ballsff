/**
 * The test box break (Site Admin → Look Lab → Test a box). A made-up 10-pack
 * box on the Break Table: slice the wrap, lift the lid, pull packs one at a
 * time and open each with the test opening. One pack carries the box hit.
 * Nothing is bought, rolled on the server or added to a collection.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import type { PackArtSpec } from "@/lib/card-art";
import type { BoxArtSpec } from "@/lib/card-print";
import type { CardSetInfo } from "@/lib/packs";
import { BoxTable } from "./box-table";
import { BreakTable, type TableCard, type TableStage } from "./break-table";
import { gyroOn, gyroTilt, useGyro } from "./card-motion";
import { useReducedMotion } from "./card-art-view";
import { testPack, type InRoom } from "./opening-lab";

const SIZE = 10;

export function BoxLab({ set, onClose, inRoom }: { set: CardSetInfo | null; onClose: () => void; inRoom?: InRoom | undefined }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<BreakTable | null>(null);
  const cardsRef = useRef<TableCard[]>([]);
  const [packs, setPacks] = useState<boolean[]>(() => Array.from({ length: SIZE }, () => true));
  const [hit, setHit] = useState(() => Math.floor(Math.random() * SIZE));
  const [mode, setMode] = useState<"box" | "pack">("box");
  const [slot, setSlot] = useState(-1);
  const [opened, setOpened] = useState(false);
  const [stage, setStage] = useState<TableStage>("drop");
  const [pulls, setPulls] = useState<string[]>([]);
  const [run, setRun] = useState(0);
  const reduced = useReducedMotion();
  useGyro(true);
  const left = packs.filter(Boolean).length;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const color = set?.color ?? "#ff7a1a";
    const pack: PackArtSpec = { design: set?.design ?? "pinstripe", setName: set?.name ?? "Genesis", setNumber: set?.number ?? 1, setColor: color, tagline: set?.tagline ?? "", sport: "nfl", kind: "nfl_off" };
    const tilt = () => (gyroOn() ? gyroTilt() : null);
    if (mode === "box") {
      const box: BoxArtSpec = { ...pack, size: SIZE, hitLabel: "Stained Glass or better" };
      inRoom?.onMood(0.72, color);
      const scene = new BoxTable(root, { box, pack, packs, open: opened, setColor: color, tilt, onPick: (i) => { setOpened(true); setSlot(i); setMode("pack"); }, backdrop: inRoom ? "none" : "room" });
      return () => scene.destroy();
    }
    const cards = testPack(set, slot === hit ? "glass" : "random");
    cardsRef.current = cards;
    setStage("drop");
    const table = new BreakTable(root, { pack, cards, setColor: color, tilt, onStage: setStage, backdrop: inRoom ? "none" : "room", onMood: inRoom?.onMood, onHit: inRoom?.onHit });
    tableRef.current = table;
    if (reduced) table.skip();
    return () => { tableRef.current = null; table.destroy(); };
  }, [mode, slot, run, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  const backToBox = () => {
    const best = cardsRef.current[cardsRef.current.length - 1];
    if (best) setPulls((p) => [...p, best.label]);
    setPacks((p) => p.map((there, i) => (i === slot ? false : there)));
    setMode("box");
  };
  const newBox = () => { setPacks(Array.from({ length: SIZE }, () => true)); setHit(Math.floor(Math.random() * SIZE)); setPulls([]); setOpened(false); setSlot(-1); setMode("box"); setRun((n) => n + 1); };

  if (typeof document === "undefined") return null;
  const chip = "pointer-events-auto h-8 shrink-0 rounded-full px-3 text-[11px] font-bold uppercase tracking-wide";
  const hits = pulls.filter((l) => l !== "Base" && l !== "Chrome" && l !== "Prism");
  const body = (
    <div className={`${inRoom ? "absolute" : "fixed"} inset-0 z-[116] overflow-hidden text-white`} role="dialog" aria-modal="true" aria-label="Test box" data-no-pull data-no-tab-swipe>
      <div ref={rootRef} className={`absolute inset-0 ${inRoom ? "" : "bg-[#07080c]"}`} />
      <div className={`pointer-events-none absolute inset-x-0 top-0 px-3 ${inRoom ? "bg-gradient-to-b from-black/85 via-black/50 to-transparent pb-6 pt-2" : "pt-[max(0.75rem,var(--safe-top))]"}`}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-primary">{inRoom ? "Test box" : "Look Lab · test box"}</p>
          <div className="flex items-center gap-1.5">
            {mode === "pack" && stage !== "spread" && <button type="button" onClick={() => tableRef.current?.skip()} className={`${chip} bg-white/10`}>Skip</button>}
            <button type="button" onClick={onClose} aria-label="Close test box" className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-white/10"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <div className={`flex items-center gap-2 rounded-2xl bg-black/45 px-3 text-[11px] font-semibold ${inRoom ? "mt-1.5 py-1.5" : "mt-2 py-2"}`}>
          <span className="font-display text-xl leading-none">{mode === "pack" ? left - 1 : left}</span>
          <span className="uppercase tracking-wide text-white/60">packs left</span>
          <span className="ml-auto truncate text-right text-white/80">{hits.length ? `Hits: ${hits.join(" · ")}` : "No hits yet"}</span>
        </div>
      </div>
      {mode === "pack" && stage === "spread" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-[max(1rem,var(--safe-bottom))]">
          <button type="button" onClick={backToBox} className="pointer-events-auto h-11 w-full rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">{left - 1 > 0 ? "Back to the box" : "Finish the box"}</button>
        </div>
      )}
      {mode === "box" && left === 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex gap-2 px-4 pb-[max(1rem,var(--safe-bottom))]">
          <button type="button" onClick={newBox} className="pointer-events-auto h-11 flex-1 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">Open another box</button>
          <button type="button" onClick={onClose} className="pointer-events-auto h-11 flex-1 rounded-full bg-white/10 text-[13px] font-bold uppercase tracking-wide">Done</button>
        </div>
      )}
    </div>
  );
  return inRoom ? body : createPortal(body, document.body);
}
