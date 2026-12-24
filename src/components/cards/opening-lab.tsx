/**
 * The test opening (Site Admin → Look Lab → Test the opening). Mounts the Break
 * Table (break-table.ts) with a made-up pack so the new opening can be run as
 * many times as you like. It never calls the pack functions: no pack is spent,
 * nothing is rolled on the server and nothing is added to a collection.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import { drawMultiplierCard, type PackArtSpec, type SetCardArtSpec } from "@/lib/card-art";
import { multiplierCardFace } from "@/lib/card4";
import { PRINT_RUN, finishRank, rollFinish, type CardSetInfo, type Finish } from "@/lib/packs";
import { BreakTable, type TableCard, type TableFinish, type TableStage } from "./break-table";
import { gyroOn, gyroTilt, requestGyro, useGyro } from "./card-motion";
import { useReducedMotion } from "./card-art-view";

const NOW: Record<TableFinish, Finish> = { base: "base", chrome: "holo", prism: "refractor", etch: "ice", glass: "glass", nebula: "nebula", gold: "goldfoil", molten: "molten", apex: "super", black: "black" };
export const NAME: Record<TableFinish, string> = { base: "Base", chrome: "Chrome", prism: "Prism", etch: "Etch", glass: "Stained Glass", nebula: "Nebula", gold: "Gold", molten: "Molten", apex: "Apex", black: "Black 1/1" };
/** A live finish → the test finish that would replace it (a pulled Moment shows as Gold here). */
export const FROM_LIVE: Record<Finish, TableFinish> = { base: "base", holo: "chrome", refractor: "prism", ice: "etch", glass: "glass", nebula: "nebula", goldfoil: "gold", molten: "molten", super: "apex", moment: "gold", black: "black" };

export const BEST = ["random", "etch", "glass", "nebula", "gold", "molten", "apex", "black"] as const;
export type Best = (typeof BEST)[number];

const PLAYERS = [
  { name: "Ja'Marr Chase", position: "WR", team: "CIN", opponent: "BAL", jersey: "1", teamColor: "#fb4f14", finalScore: "W 34-27", statLine: { rec: 11, rec_yd: 161, rec_td: 2 } },
  { name: "Josh Allen", position: "QB", team: "BUF", opponent: "MIA", jersey: "17", teamColor: "#00338d", finalScore: "W 31-20", statLine: { pass_yd: 312, pass_td: 3, rush_yd: 54 } },
  { name: "Saquon Barkley", position: "RB", team: "PHI", opponent: "DAL", jersey: "26", teamColor: "#004c54", finalScore: "W 27-17", statLine: { rush_yd: 176, rush_td: 2, rec: 4 } },
  { name: "Justin Jefferson", position: "WR", team: "MIN", opponent: "GB", jersey: "18", teamColor: "#4f2683", finalScore: "W 24-21", statLine: { rec: 9, rec_yd: 148, rec_td: 1 } },
] as const;

/** A made-up pack: the Multiplier, then three cards, lowest finish first, best last. `best` forces the top card's finish. */
export function testPack(set: CardSetInfo | null, best: Best): TableCard[] {
  const order = [...PLAYERS].sort(() => Math.random() - 0.5).slice(0, 3);
  const finishes: TableFinish[] = order.map(() => FROM_LIVE[rollFinish(Math.random)]);
  if (best !== "random") { finishes[0] = Math.random() < 0.7 ? "base" : "chrome"; finishes[1] = Math.random() < 0.6 ? "base" : "prism"; finishes[2] = best; }
  finishes.sort((a, b) => finishRank(NOW[a]) - finishRank(NOW[b]));
  const setColor = set?.color ?? "#ff7a1a";
  const design = set?.design ?? "pinstripe";
  const cards = order.map((p, i): TableCard => {
    const finish = finishes[i] ?? "base";
    const live = NOW[finish];
    const run = PRINT_RUN[live] ?? null;
    const spec: SetCardArtSpec = {
      design: set?.design ?? "pinstripe",
      setName: set?.name ?? "Genesis",
      setNumber: set?.number ?? 1,
      setColor: set?.color ?? "#ff7a1a",
      sport: "nfl",
      name: p.name,
      position: p.position,
      team: p.team,
      opponent: p.opponent,
      jersey: p.jersey,
      teamColor: p.teamColor,
      gameDate: "2026-11-08",
      finalScore: p.finalScore,
      statLine: { ...p.statLine },
      bbScore: 90,
      finish: live,
      serial: run ? 1 + Math.floor(Math.random() * run) : null,
      printRun: run,
      stamps: [],
      cardType: "base",
    };
    return { spec, finish, label: NAME[finish] };
  });
  const first = cards[0];
  if (!first) return cards;
  // The Multiplier comes out first, as in a real pack. It borrows the first card's details for its back.
  const multiplier: TableCard = { spec: first.spec, finish: "base", label: "Multiplier · Receiving Yards ×1.25", paint: (g) => drawMultiplierCard(g, { sport: "nfl", stat: "rec_yd", finish: "base", strength: 1.25, setColor, design }),
    face: multiplierCardFace({ sport: "nfl", stat: "rec_yd", finish: "base", strength: 1.25, setColor, design }),
    back: { big: "×1.25", title: "Multiplier", sub: "Receiving yards · next game", lines: ["Put it on one of your Player Cards. In his next game, his receiving yards earn 1.25 times the Card XP.", "One game, then it's used. It doesn't change fantasy scoring."] } };
  return [multiplier, ...cards];
}

/** In the Card Room: draw inline over the room (no portal, no backdrop) and dim the room with onMood. */
export interface InRoom { onMood: (dim: number, color: string) => void; onHit?: ((color: string, strength: number) => void) | undefined }

export function OpeningLab({ set, onClose, inRoom }: { set: CardSetInfo | null; onClose: () => void; inRoom?: InRoom | undefined }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<BreakTable | null>(null);
  const [best, setBest] = useState<Best>("random");
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState<TableStage>("drop");
  const reduced = useReducedMotion();
  const gyro = useGyro(true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const pack: PackArtSpec = { design: set?.design ?? "pinstripe", setName: set?.name ?? "Genesis", setNumber: set?.number ?? 1, setColor: set?.color ?? "#ff7a1a", tagline: set?.tagline ?? "", sport: "nfl", kind: "nfl_off" };
    setStage("drop");
    const table = new BreakTable(root, { pack, cards: testPack(set, best), setColor: set?.color ?? "#ff7a1a", tilt: () => (gyroOn() ? gyroTilt() : null), onStage: setStage, backdrop: inRoom ? "none" : "room", onMood: inRoom?.onMood, onHit: inRoom?.onHit });
    tableRef.current = table;
    if (reduced) table.skip();
    return () => { tableRef.current = null; table.destroy(); };
  }, [run, best, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  if (typeof document === "undefined") return null;
  const chip = "pointer-events-auto h-8 shrink-0 rounded-full px-3 text-[11px] font-bold uppercase tracking-wide";
  const body = (
    <div className={`${inRoom ? "absolute" : "fixed"} inset-0 z-[116] overflow-hidden text-white`} role="dialog" aria-modal="true" aria-label="Test opening" data-no-pull data-no-tab-swipe>
      <div ref={rootRef} className={`absolute inset-0 ${inRoom ? "" : "bg-[#07080c]"}`} />
      {inRoom ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/85 via-black/50 to-transparent px-3 pb-6 pt-2">
          <div className="flex items-center gap-1.5">
            <div className="-ml-3 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pl-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {BEST.map((b) => (
                <button key={b} type="button" onClick={() => { setBest(b); setRun((n) => n + 1); }} aria-pressed={best === b} className={`${chip} h-7 ${best === b ? "bg-white text-black" : "bg-white/10 text-white/70"}`}>{b === "random" ? "Real odds" : NAME[b]}</button>
              ))}
              {gyro === "needs-tap" && <button type="button" onClick={() => void requestGyro()} className={`${chip} h-7 border border-primary/60 text-primary`}>Tilt</button>}
            </div>
            {stage !== "spread" && <button type="button" onClick={() => tableRef.current?.skip()} className={`${chip} h-7 bg-white/15`}>Skip</button>}
            <button type="button" onClick={onClose} aria-label="Close test opening" className="pointer-events-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15"><X className="h-4 w-4" /></button>
          </div>
        </div>
      ) : (
      <div className="pointer-events-none absolute inset-x-0 top-0 px-3 pt-[max(0.75rem,var(--safe-top))]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-primary">Look Lab · test opening</p>
          <div className="flex items-center gap-1.5">
            {stage !== "spread" && <button type="button" onClick={() => tableRef.current?.skip()} className={`${chip} bg-white/10`}>Skip</button>}
            <button type="button" onClick={onClose} aria-label="Close test opening" className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-white/10"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="-mx-3 mt-2 flex items-center gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-white/40">Best card</span>
          {BEST.map((b) => (
            <button key={b} type="button" onClick={() => { setBest(b); setRun((n) => n + 1); }} aria-pressed={best === b} className={`${chip} ${best === b ? "bg-white text-black" : "bg-white/10 text-white/70"}`}>{b === "random" ? "Real odds" : NAME[b]}</button>
          ))}
        </div>
        {gyro === "needs-tap" && <button type="button" onClick={() => void requestGyro()} className={`${chip} mt-1 border border-primary/60 text-primary`}>Tilt with my phone</button>}
      </div>
      )}
      {stage === "spread" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex gap-2 px-4 pb-[max(1rem,var(--safe-bottom))]">
          <button type="button" onClick={() => setRun((n) => n + 1)} className="pointer-events-auto h-11 flex-1 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">Open another</button>
          <button type="button" onClick={onClose} className="pointer-events-auto h-11 flex-1 rounded-full bg-white/10 text-[13px] font-bold uppercase tracking-wide">Done</button>
        </div>
      )}
    </div>
  );
  return inRoom ? body : createPortal(body, document.body);
}
