/**
 * React mounts for the Look Lab extras (look-extras.ts): the store shelf, the
 * binder and the Moments wall. Each builds its scene once into a div and tears
 * it down on unmount. Site admin only, made-up data, nothing is read or written.
 */
import { useEffect, useRef, useState } from "react";

import type { MomentArtSpec } from "@/lib/card-art";
import { binderSlots, BinderView, buildMomentsWall, LAB_SETS, labSpec, paintShelf, type BinderSlot, type ShelfHit } from "./look-extras";
import { CardRoomLazy } from "./room/room-lazy";
import { useAuth } from "@/lib/auth";
import { favoriteIdentities } from "@/lib/team-identity";
import { STATION_LABEL, type RoomData } from "./room/room-hub";

/** The store wall: tap a hanging pack to open one, or a box on the shelf to break it. */
export function ShelfMount({ onPick }: { onPick: (set: number, kind: "pack" | "box") => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hits = useRef<ShelfHit[]>([]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    hits.current = paintShelf(c, Math.max(280, r.width), Math.max(380, r.height));
    return () => { c.width = 1; c.height = 1; };
  }, []);
  return (
    <canvas
      ref={ref}
      className="block h-full w-full select-none"
      role="img"
      aria-label="Store shelf: packs and boxes for all six sets"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        const hit = [...hits.current].reverse().find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
        if (hit) onPick(hit.set, hit.kind);
      }}
    />
  );
}

export function BinderMount({ set, color, onOpen }: { set: number; color: string; onOpen: (slot: BinderSlot) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const viewRef = useRef<BinderView | null>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const v = new BinderView(root, binderSlots(set), color, (s) => openRef.current(s));
    viewRef.current = v;
    return () => { viewRef.current = null; v.destroy(); };
  }, [set, color]);
  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="absolute inset-0 select-none" data-no-pull data-no-tab-swipe style={{ touchAction: "pan-y" }} />
      <div className="pointer-events-none absolute inset-x-0 bottom-9 flex justify-between px-3">
        <button type="button" onClick={() => viewRef.current?.turn(-1)} aria-label="Previous page" className="pointer-events-auto h-10 w-10 rounded-full bg-white/10 text-lg">‹</button>
        <button type="button" onClick={() => viewRef.current?.turn(1)} aria-label="Next page" className="pointer-events-auto h-10 w-10 rounded-full bg-white/10 text-lg">›</button>
      </div>
    </div>
  );
}

export function MomentsMount() {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<{ spec: MomentArtSpec; url: string } | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    return buildMomentsWall(root, (spec, c) => { let url = ""; try { url = c.toDataURL("image/png"); } catch { url = ""; } setZoom({ spec, url }); });
  }, []);
  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="absolute inset-0 select-none" />
      {zoom && (
        <button type="button" onClick={() => setZoom(null)} className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 p-5" aria-label="Close Moment">
          {zoom.url && <img decoding="async" src={zoom.url} alt={`${zoom.spec.name}: ${zoom.spec.headline}`} className="w-full max-w-md rounded-xl shadow-2xl" draggable={false} />}
          <span className="font-display text-2xl uppercase leading-none text-white">{zoom.spec.headline}</span>
          <span className="text-[12px] text-white/70">{zoom.spec.name} · {zoom.spec.milestone} · {zoom.spec.copyNo}/{zoom.spec.copies}</span>
        </button>
      )}
    </div>
  );
}

/** The Card Room with made-up data, for the Look Lab (the real one is Cards Home in the 3.0 preview). */
const LAB_SUB: Record<string, string> = { table: "Today's free pack is on the table.", case: "Your best Player Cards, on display.", shelf: "Packs and boxes from the store.", moments: "The latest Moment drops, framed.", tv: "The best binders in the app, live.", binder: "Your binder and your trades.", laptop: "Your closest fantasy matchup.", teams: "Your teams decorate the room." };

export function RoomMount({ set }: { set: number }) {
  const { profile } = useAuth();
  const [note, setNote] = useState("");
  useEffect(() => { if (!note) return; const id = window.setTimeout(() => setNote(""), 2200); return () => window.clearTimeout(id); }, [note]);
  const s = LAB_SETS[set] ?? LAB_SETS[0]!;
  const card = (name: string, team: string, color: string, jersey: string, tier: "gold" | "silver" | "platinum") => ({ sport: "nfl" as const, name, position: "WR", team, jersey, tier, progress: 0.4, xp: 1200, mint: 12, minted: 300, season: "2026", games: 9, bestScore: 94, moments: [] as never[], teamColor: color });
  const moment = (name: string, headline: string, rarity: "historic" | "signature" | "highlight") => ({ sport: "nfl" as const, name, position: "WR", team: "CIN", opponent: "BAL", gameDate: "2026-11-08", finalScore: "W 34-27", rarity, bbScore: 96.4, milestone: "Career high", headline, statLine: { rec: 11, rec_yd: 161, rec_td: 2 }, copyNo: 1, copies: 5 });
  const [data] = useState<RoomData>(() => ({
    set: s, shelf: LAB_SETS.map((x) => ({ ...x })), packReady: true, trades: 2, liveDrops: 1,
    showcase: [card("Ja'Marr Chase", "CIN", "#fb4f14", "1", "platinum"), card("Josh Allen", "BUF", "#00338d", "17", "gold"), card("Saquon Barkley", "PHI", "#004c54", "26", "silver")],
    moments: [{ spec: moment("Ja'Marr Chase", "The 70-yard walk-off", "historic"), live: true }, { spec: moment("Josh Allen", "Hurdle at the goal line", "signature"), live: false }, { spec: moment("Saquon Barkley", "The reverse hurdle", "highlight"), live: false }],
    rankings: [{ rank: 1, name: "Jordan", value: 18450 }, { rank: 2, name: "Jake", value: 12030 }, { rank: 3, name: "Marcus", value: 9940 }, { rank: 4, name: "Tyler", value: 7710 }, { rank: 5, name: "Devin", value: 5120 }],
    me: { name: profile?.display_name || profile?.username || "You", level: 12, points: 4520, streak: 6, rank: 1, binderValue: 18450, cards: 214 },
    teams: favoriteIdentities(profile?.favorite_teams, profile?.favorite_nfl_team).length ? favoriteIdentities(profile?.favorite_teams, profile?.favorite_nfl_team) : favoriteIdentities({ nba: "Thunder" }, "Bengals"),
    binder: { specs: Array.from({ length: 9 }, (_, i) => labSpec(set, i, "base")), owned: [true, true, false, true, true, true, false, true, true] },
    laptop: { kind: "team", league: "Test League", week: 11, mine: { name: "Your Team", score: 112.4 }, them: { name: "Their Team", score: 98.7 }, chance: 71, live: true, top: "Ja'Marr Chase 24.6" },
  }));
  return (
    <div className="relative h-full w-full overflow-hidden rounded-none">
      <CardRoomLazy key={set} data={data} onFail={() => setNote("This device couldn't draw the room.")} action={(st) => ({ sub: LAB_SUB[st] ?? "", primary: `Open ${STATION_LABEL[st]}`, onPrimary: () => setNote(`In Cards this opens ${STATION_LABEL[st]}.`), ...(st === "table" ? { opens: { label: "Open a test pack", kind: "pack" as const } } : st === "shelf" ? { opens: { label: "Break a test box", kind: "box" as const } } : st === "binder" ? { primary: "Open binder", extra: [{ label: "Trades · 2 waiting", onClick: () => setNote("In Cards this opens Trades.") }, { label: "My fantasy team", onClick: () => setNote("In Cards this opens your matchup.") }] } : st === "laptop" ? { sub: "Your closest fantasy matchup (live scores when you're in no league).", primary: "Open my matchup" } : {}) })} />
      {note && <button type="button" onClick={() => setNote("")} className="absolute inset-x-6 top-3 rounded-full bg-black/70 px-3 py-2 text-center text-[12px] font-semibold text-white">{note}</button>}
    </div>
  );
}
