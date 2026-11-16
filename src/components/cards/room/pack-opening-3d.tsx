/**
 * A real pack, opened in 3D on the Card Room's table (Cards 3.0). PackOpening
 * renders this in place of its flat pack and reveal steps when Cards 3.0 is on;
 * the summary afterwards is still PackOpening's own, drawn over the dimmed room.
 *
 * The room comes from room-cache.ts: if Cards Home already built it, it's
 * borrowed full screen and handed back afterwards; if not, a plain room is
 * built (your set, your teams) while the pack is fetched.
 */
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/lib/auth";
import { drawMultiplierCard } from "@/lib/card-art";
import { CARD_TYPE_LABEL } from "@/lib/card-types";
import { finishRank, type CardSetInfo, type PackKind } from "@/lib/packs";
import { favoriteIdentities } from "@/lib/team-identity";
import type { TableCard, TableStage } from "../break-table";
import { gyroOn, gyroTilt, useGyro } from "../card-motion";
import { LAB_SETS, labSpec } from "../look-extras";
import { FROM_LIVE, NAME } from "../opening-lab";
import type { PackResult } from "../pack-opening";
import { packSpec, specFromMultiplier, specFromSetCard } from "../set-card-art";
import { acquireRoom, releaseRoom } from "./room-cache";
import type { RoomData, RoomHub } from "./room-hub";
import { RoomOpening } from "./room-opening";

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
      back: { big: `×${m.strength}`, title: "Multiplier", sub: "Next game only", lines: ["Put it on one of your Player Cards. In his next game, that stat earns more Card XP.", "One game, then it's used. It doesn't change fantasy scoring."] },
    });
  }
  return out;
}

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
  const { user, profile } = useAuth();
  const rootRef = useRef<HTMLDivElement>(null);
  const [hub, setHub] = useState<RoomHub | null>(null);
  const [stage, setStage] = useState<TableStage>("drop");
  const [cap, setCap] = useState({ title: "", sub: "" });
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useGyro(true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const name = profile?.display_name || profile?.username || "You";
    const teams = favoriteIdentities(profile?.favorite_teams, profile?.favorite_nfl_team);
    const h = acquireRoom(`${user?.id ?? "anon"}:${set.design}:${set.number}`, basicRoomData(set, name, teams), root, { onStation: () => undefined, reduced }, true);
    h.setOpening(true, true);
    setHub(h);
    return () => { h.setOpening(false, true); releaseRoom(h, root); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!hub || !result) return;
    const o = new RoomOpening(hub.openingHost(), {
      pack: packSpec(set, sport),
      cards: tableCardsFor(result, set),
      setColor: set.color,
      reduced,
      tilt: () => (gyroOn() ? gyroTilt() : null),
      onStage: (s) => {
        setStage(s);
        if (s === "spread") setTimeout(() => doneRef.current(), reduced ? 200 : 1300);
      },
      onCaption: (title, sub) => setCap({ title, sub }),
    });
    if (apiRef) apiRef.current = { skip: () => o.skip() };
    return () => { if (apiRef) apiRef.current = null; o.destroy(); };
  }, [hub, result]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="absolute inset-0">
      <div ref={rootRef} className="absolute inset-0" />
      {/* the summary sits over the room: dim it */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-500" style={{ opacity: summary ? 1 : 0 }} />
      {!summary && (
        <div className="pointer-events-none absolute inset-x-5 bottom-[max(1.5rem,var(--safe-bottom))] flex flex-col items-center gap-1 text-center text-white">
          {!result ? (
            <p className="bb-pulse text-[12px] font-bold uppercase tracking-[0.3em] text-white/60">Getting your pack…</p>
          ) : stage !== "spread" && (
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
