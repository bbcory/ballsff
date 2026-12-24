/**
 * Look Lab: a test pack or a test box opened on the opening stage, full screen,
 * exactly as members see a real one — made-up cards, nothing saved.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import type { CardSetInfo } from "@/lib/packs";
import type { TableStage } from "../break-table";
import { gyroOn, gyroTilt, requestGyro, useGyro } from "../card-motion";
import { BEST, NAME, testPack, type Best } from "../opening-lab";
import { useReducedMotion } from "../card-art-view";
import { packSpec } from "../set-card-art";
import { RoomBox } from "../room/room-box";
import { holdFor, RoomOpening } from "../room/room-opening";
import { loadOpeningArt, type OpeningArt } from "./opening-art";
import { OpeningStage } from "./opening-stage";

type Lab = { set: CardSetInfo; kind: "pack" | "box" };

export default function LabStage({ set, kind, onClose }: Lab & { onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const gyro = useGyro(true);
  const [best, setBest] = useState<Best>("random");
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState<TableStage | "box" | "picking">(kind === "box" ? "box" : "drop");
  const [cap, setCap] = useState({ title: "", sub: "" });
  const skipRef = useRef<() => void>(() => undefined);

  const [art, setArt] = useState<OpeningArt | null | undefined>(undefined);
  useEffect(() => { void loadOpeningArt().then(setArt); }, []);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || art === undefined) return;
    const st = new OpeningStage(root, { setColor: set.color, art });
    const host = st.openingHost();
    const spec = packSpec(set, "nfl_off");
    let pack: RoomOpening | null = null;
    let box: RoomBox | null = null;
    const openPack = () => {
      pack?.destroy();
      pack = new RoomOpening(host, {
        pack: spec, cards: testPack(set, best), setColor: set.color, reduced, holdDist: holdFor(root ? root.clientWidth / Math.max(1, root.clientHeight) : 0.5),
        tilt: () => (gyroOn() ? gyroTilt() : null),
        onStage: setStage,
        onCaption: (title, sub) => setCap({ title, sub }),
      });
      skipRef.current = () => pack?.skip();
    };
    if (kind === "pack") openPack();
    else {
      let step: "sealed" | "lid" | "packs" = "sealed";
      let left = 10;
      setCap({ title: "Tear the wrap", sub: "Swipe across the box" });
      box = new RoomBox(host, {
        spec: { ...spec, size: 10, hitLabel: "Gold or better" }, count: left, unsealed: false,
        onSwipe: () => { if (step === "sealed") { step = "lid"; box?.tearWrap(); setCap({ title: "Open the lid", sub: "Tap the box" }); } },
        onTapBox: () => {
          if (step === "sealed") { step = "lid"; box?.tearWrap(); setCap({ title: "Open the lid", sub: "Tap the box" }); return; }
          if (step === "lid") { step = "packs"; setCap({ title: "", sub: "" }); box?.openLid(() => { setStage("picking"); setCap({ title: "Pick a pack", sub: `${left} packs · tap one` }); }); }
        },
        onTapPack: () => {
          if (step !== "packs" || pack) return;
          left -= 1;
          box?.showPacksIfRisen(left);
          box?.setVisible(false);
          openPack();
        },
      });
      skipRef.current = () => pack?.skip();
      // back to the box when a pack is done
      const back = () => { pack?.destroy(); pack = null; box?.setVisible(true); box?.resume(); setStage("picking"); setCap({ title: "Pick a pack", sub: `${left} packs · tap one` }); };
      backRef.current = back;
    }
    return () => { pack?.destroy(); box?.destroy(); st.destroy(); };
  }, [run, best, art]); // eslint-disable-line react-hooks/exhaustive-deps
  const backRef = useRef<() => void>(() => undefined);

  const chip = "pointer-events-auto h-8 shrink-0 rounded-full px-3 text-[11px] font-bold uppercase tracking-wide";
  const spread = stage === "spread";
  return createPortal(
    <div className="fixed inset-0 z-[130] bg-black text-white" role="dialog" aria-modal="true" aria-label="Test opening">
      <div ref={rootRef} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-1.5 px-3 pt-[max(0.6rem,var(--safe-top))]">
        <div className="-ml-3 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pl-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {BEST.map((b) => (
            <button key={b} type="button" onClick={() => { setBest(b); setRun((n) => n + 1); }} aria-pressed={best === b} className={`${chip} ${best === b ? "bg-white text-black" : "bg-white/10 text-white/70 backdrop-blur"}`}>{b === "random" ? "Real odds" : NAME[b]}</button>
          ))}
          {gyro === "needs-tap" && <button type="button" onClick={() => void requestGyro()} className={`${chip} border border-primary/60 text-primary`}>Tilt</button>}
        </div>
        {!spread && stage !== "box" && stage !== "picking" && <button type="button" onClick={() => skipRef.current()} className={`${chip} bg-white/15 backdrop-blur`}>Skip</button>}
        <button type="button" onClick={onClose} aria-label="Close" className="pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 backdrop-blur"><X className="h-4 w-4" /></button>
      </div>
      {!spread && (cap.title || cap.sub) && (
        <div className="pointer-events-none absolute inset-x-5 bottom-[max(1.5rem,var(--safe-bottom))] flex flex-col items-center gap-1 text-center">
          {cap.title && <p className="font-display text-[32px] uppercase leading-none tracking-wide [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">{cap.title}</p>}
          {cap.sub && <p className="max-w-[320px] text-[12px] font-semibold leading-snug text-white/80 [text-shadow:0_1px_8px_rgba(0,0,0,0.95)]">{cap.sub}</p>}
        </div>
      )}
      {spread && (
        <div className="absolute inset-x-0 bottom-0 px-4 pb-[max(1rem,var(--safe-bottom))]">
          <div className="mb-3 text-center">
            <p className="font-display text-[28px] uppercase leading-none [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">{cap.title}</p>
            {cap.sub && <p className="mt-1 text-[12px] font-semibold text-white/80">{cap.sub}</p>}
          </div>
          <div className="flex gap-2">
            {kind === "box"
              ? <button type="button" onClick={() => backRef.current()} className="h-11 flex-1 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">Back to the box</button>
              : <button type="button" onClick={() => setRun((n) => n + 1)} className="h-11 flex-1 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">Open another</button>}
            <button type="button" onClick={onClose} className="h-11 flex-1 rounded-full bg-white/10 text-[13px] font-bold uppercase tracking-wide">Done</button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
