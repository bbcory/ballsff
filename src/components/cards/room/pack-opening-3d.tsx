/**
 * A real pack, opened in 3D on the opening stage (Cards 3.0): a dark table with
 * LED strips that come on as the pack lands. PackOpening renders this in place
 * of its flat pack and reveal steps when Cards 3.0 is on; the summary
 * afterwards is still PackOpening's own, drawn over the dimmed stage.
 */
import { useEffect, useRef, useState } from "react";

import { drawMultiplierCard } from "@/lib/card-art";
import { multiplierCardFace, ready } from "@/lib/card4";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { finishRank, type CardSetInfo, type PackKind } from "@/lib/packs";
import { faceOf, type TableCard, type TableStage } from "../break-table";
import { loadOpeningArt } from "../stage/opening-art";
import { gyroOn, gyroTilt, useGyro } from "../card-motion";
import { LAB_SETS, labSpec } from "../look-extras";
import { FROM_LIVE, NAME } from "../opening-lab";
import type { PackResult } from "../pack-opening";
import { packSpec, specFromMultiplier, specFromSetCard } from "../set-card-art";
import type { RoomData } from "./room-hub";
import { holdFor, RoomOpening, type OpeningHost } from "./room-opening";
import { OpeningStage } from "../stage/opening-stage";

/** A room with only what an opening needs: your set, your name, your teams. */
export function basicRoomData(set: Pick<CardSetInfo, "design" | "name" | "number" | "color">, name: string, teams: RoomData["teams"]): RoomData {
  const idx = Math.max(0, LAB_SETS.findIndex((x) => x.design === set.design));
  return {
    set: { design: set.design, name: set.name, number: set.number, color: set.color },
    shelf: LAB_SETS.map((x) => ({ ...x })),
    packReady: false,
    trades: 0,
    liveDrops: 0,
    showcase: [],
    moments: [],
    rankings: [],
    binder: { specs: Array.from({ length: 9 }, (_, i) => ({ ...labSpec(idx, i, "base"), setName: set.name, setNumber: set.number, setColor: set.color, design: set.design })), owned: [true, true, false, true, true, true, false, true, true] },
    me: { name, level: 1, points: 0, streak: 0, rank: null, binderValue: null, cards: 0 },
    teams,
    laptop: { kind: "scores", games: [] },
  };
}

/** The pack's cards in the order they come out: the Multiplier first, then worst to best. */
export function tableCardsFor(result: PackResult, set: CardSetInfo): TableCard[] {
  type Opened = PackResult["cards"][number];
  const special = (c: Opened) => (c.cardType && c.cardType !== "base" ? 1 : 0);
  const cards = [...result.cards].sort((a, b) => finishRank(a.finish) - finishRank(b.finish) || special(a) - special(b) || a.bbScore - b.bbScore);
  const out: TableCard[] = cards.map((c) => {
    const finish = FROM_LIVE[c.finish];
    const insert = c.cardType && c.cardType !== "base" ? `${CARD_TYPE_LABEL[c.cardType] ?? ""} · ` : "";
    const name = c.finish === "moment" ? "Moment" : NAME[finish];
    return { spec: specFromSetCard(c), finish, label: `${insert}${name}${c.duplicate ? " · Spare" : ""}` };
  });
  const m = result.multiplier;
  const first = out[0];
  if (m && first) {
    const ms = specFromMultiplier(m, set);
    out.unshift({
      spec: first.spec,
      finish: "base",
      label: `Multiplier · ×${m.strength}`,
      paint: (g) => drawMultiplierCard(g, ms),
      face: multiplierCardFace(ms),
      back: { big: `×${m.strength}`, title: "Multiplier", sub: "Next game only", lines: ["Put it on one of your Player Cards. In his next game, that stat earns more Card XP.", "One game, then it's used. It doesn't change fantasy scoring."] },
    });
  }
  return out;
}

/** The promise's answer, or `or` if it takes longer than `ms`. */
function within<T, O>(p: Promise<T>, ms: number, or: O): Promise<T | O> { return Promise.race([p, new Promise<O>((r) => setTimeout(() => r(or), ms))]); }

export interface Opening3DApi { skip: () => void }

export default function PackOpening3D({ set, sport, result, summary, onDone, apiRef, reduced = false }: {
  set: CardSetInfo;
  sport: PackKind;
  result: PackResult | null;
  /** The summary is up: keep the room behind it, dimmed. */
  summary: boolean;
  /** Every card is out and laid on the mat. */
  onDone: () => void;
  apiRef?: { current: Opening3DApi | null } | undefined;
  reduced?: boolean | undefined;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<OpeningHost | null>(null);
  const [stage, setStage] = useState<TableStage>("drop");
  const [cap, setCap] = useState({ title: "", sub: "" });
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useGyro(true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let stage: OpeningStage | null = null, gone = false;
    // the pack's art is usually here already (the shell fetches it in idle time); a slow phone gets the earlier look, never a wait
    void within(loadOpeningArt(), 2500, null).then((art) => {
      if (gone) return;
      stage = new OpeningStage(root, { setColor: set.color, art });
      setHost(stage.openingHost());
    });
    return () => { gone = true; setHost(null); stage?.destroy(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The pack drops as soon as the stage is up; its cards join when the server has opened it.
  const openingRef = useRef<RoomOpening | null>(null);
  useEffect(() => {
    if (!host) return;
    const o = new RoomOpening(host, {
      pack: packSpec(set, sport),
      cards: reduced && result ? tableCardsFor(result, set) : [],
      setColor: set.color,
      reduced,
      holdDist: holdFor(rootRef.current ? rootRef.current.clientWidth / Math.max(1, rootRef.current.clientHeight) : 0.5),
      tilt: () => (gyroOn() ? gyroTilt() : null),
      onStage: (s) => {
        setStage(s);
        if (s === "spread") setTimeout(() => doneRef.current(), reduced ? 200 : 1300);
      },
      onCaption: (title, sub) => setCap({ title, sub }),
    });
    openingRef.current = o;
    if (apiRef) apiRef.current = { skip: () => o.skip() };
    return () => { if (apiRef) apiRef.current = null; openingRef.current = null; o.destroy(); };
  }, [host]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!result || !host) return;
    let gone = false;
    const cards = tableCardsFor(result, set);
    void within(Promise.all(cards.map((c) => ready(faceOf(c)))), 3000, null).then(() => { if (!gone) openingRef.current?.setCards(cards); });
    return () => { gone = true; };
  }, [result, host]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="absolute inset-0">
      <div ref={rootRef} className="absolute inset-0" />
      {/* the summary sits over the room: dim it */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-500" style={{ opacity: summary ? 1 : 0 }} />
      {!summary && (
        <div className="pointer-events-none absolute inset-x-5 bottom-[max(1.5rem,var(--safe-bottom))] flex flex-col items-center gap-1 text-center text-white">
          {stage !== "spread" && (
            <>
              {cap.title && <p className="font-display text-[32px] uppercase leading-none tracking-wide [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">{cap.title}</p>}
              {cap.sub && <p className="max-w-[320px] text-[12px] font-semibold leading-snug text-white/80 [text-shadow:0_1px_8px_rgba(0,0,0,0.95)]">{cap.sub}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
