/**
 * The Card Room screen (Cards 3.0 preview): mounts RoomHub and draws the UI over
 * it — a hint to look around, and when you've walked to something, a panel
 * with what's there and the button that opens its screen. Loaded lazily
 * (room-lazy.tsx) so three.js only downloads when the room is shown.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, X } from "lucide-react";

import type { CardSetInfo } from "@/lib/packs";
import { BoxLab } from "../box-lab";
import { BEST, NAME, testPack, type Best } from "../opening-lab";
import { gyroOn, gyroTilt, requestGyro, useGyro } from "../card-motion";
import type { TableStage } from "../break-table";
import { RoomOpening } from "./room-opening";
import { RoomHub, STATION_LABEL, type RoomData, type Station } from "./room-hub";
import { acquireRoom, releaseRoom } from "./room-cache";

export interface RoomAction {
  /** One line about what's here right now. */
  sub: string;
  /** The button that opens the screen. */
  primary: string;
  onPrimary: () => void;
  /** Open a test pack or box right here on the table (Cards 3.0 test opening). */
  opens?: { label: string; kind: "pack" | "box" } | undefined;
  /** A second screen from the same spot (the desk: binder, then trades). */
  extra?: Array<{ label: string; onClick: () => void }> | undefined;
}

const HINT_KEY = "bb-room-hint";

export default function CardRoom({ data, action, onFail, reduced = false, roomKey = "room" }: { data: RoomData; action: (s: Station) => RoomAction; onFail?: () => void; reduced?: boolean; roomKey?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const hubRef = useRef<RoomHub | null>(null);
  const [station, setStation] = useState<Station | null>(null);
  const [hint, setHint] = useState(false);
  const [opening, setOpening] = useState<"pack" | "box" | null>(null);
  const [overlay, setOverlay] = useState(false);
  const [ready, setReady] = useState(false);
  const set: CardSetInfo = { id: `room-${data.set.design}`, number: data.set.number, name: data.set.name, design: data.set.design, color: data.set.color, tagline: "", startsOn: "", endsOn: "", approved: true, legacy: false };
  const startOpening = (kind: "pack" | "box") => {
    setStation(null);
    setOpening(kind);
    hubRef.current?.setOpening(true);
    // let the camera settle over the mat and the lights go down before the pack lands
    window.setTimeout(() => setOverlay(true), reduced ? 0 : 1300);
  };
  const endOpening = () => { setOverlay(false); setOpening(null); hubRef.current?.setOpening(false); };
  const onMood = (dim: number, color: string) => hubRef.current?.setMood(dim, color);
  const onHit = (color: string, strength: number) => hubRef.current?.pulse(color, strength);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let hub: RoomHub | null = null;
    try {
      hub = acquireRoom(roomKey, { ...data }, root, {
        reduced,
        onStation: (s) => setStation(s),
        onReady: () => setReady(true),
      });
    } catch {
      onFail?.();
      return;
    }
    hubRef.current = hub;
    try { if (!localStorage.getItem(HINT_KEY)) setHint(true); } catch { /* ok */ }
    const fit = () => hub?.resize();
    window.addEventListener("resize", fit);
    return () => { window.removeEventListener("resize", fit); hubRef.current = null; if (hub) releaseRoom(hub, root); };
    // The room is built once; badges and the TV update below without a rebuild.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    hubRef.current?.update({ packReady: data.packReady, trades: data.trades, liveDrops: data.liveDrops, rankings: data.rankings, me: data.me, laptop: data.laptop });
  }, [data.packReady, data.trades, data.liveDrops, JSON.stringify(data.rankings), JSON.stringify(data.me), JSON.stringify(data.laptop)]); // eslint-disable-line react-hooks/exhaustive-deps

  const dismissHint = () => { setHint(false); try { localStorage.setItem(HINT_KEY, "1"); } catch { /* ok */ } };
  const act = station ? action(station) : null;

  return (
    <div className="absolute inset-0 select-none" data-no-pull data-no-tab-swipe style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none" }} onPointerDown={() => { if (hint) dismissHint(); }}>
      <div ref={ref} className="absolute inset-0" />
      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="bb-pulse text-[12px] font-bold uppercase tracking-[0.3em] text-white/50">Card Room</span>
        </div>
      )}
      {hint && ready && !station && !opening && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
          <span className="rounded-full bg-black/65 px-4 py-2 text-[12px] font-bold uppercase tracking-wide text-white backdrop-blur">Tap anything in the room</span>
        </div>
      )}
      {opening && overlay && hubRef.current && (opening === "pack" ? <RoomPack hub={hubRef.current} set={set} reduced={reduced} onClose={endOpening} /> : <BoxLab set={set} inRoom={{ onMood, onHit }} onClose={endOpening} />)}
      {station && act && !opening && (
        <div className="absolute inset-x-3 bottom-3 rounded-2xl border border-white/15 bg-black/75 p-3 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { setStation(null); hubRef.current?.back(); }} aria-label="Back to the room" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10"><ArrowLeft className="h-4 w-4" /></button>
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl uppercase leading-none">{STATION_LABEL[station]}</p>
              <p className="mt-0.5 truncate text-[12px] text-white/70">{act.sub}</p>
            </div>
          </div>
          {act.opens && (
            <button type="button" onClick={() => startOpening(act.opens!.kind)} className="mt-2.5 flex h-11 w-full items-center justify-center gap-1 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">
              {act.opens.label} <ChevronRight className="h-4 w-4" />
            </button>
          )}
          <button type="button" onClick={act.onPrimary} className={`mt-2 flex h-11 w-full items-center justify-center gap-1 rounded-full text-[13px] font-bold uppercase tracking-wide ${act.opens ? "bg-white/10 text-white" : "bg-primary text-primary-foreground"}`}>
            {act.primary} <ChevronRight className="h-4 w-4" />
          </button>
          {act.extra && act.extra.length > 0 && (
            <div className="mt-2 flex gap-2">
              {act.extra.map((x) => (
                <button key={x.label} type="button" onClick={x.onClick} className="flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-full bg-white/10 px-2 text-[12px] font-bold uppercase tracking-wide text-white">
                  <span className="truncate">{x.label}</span> <ChevronRight className="h-4 w-4 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** A test pack opened in 3D on the room's table (room-opening.ts), with its few controls over it. */
function RoomPack({ hub, set, reduced, onClose }: { hub: RoomHub; set: CardSetInfo; reduced: boolean; onClose: () => void }) {
  const ref = useRef<RoomOpening | null>(null);
  const [best, setBest] = useState<Best>("random");
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState<TableStage>("drop");
  const [cap, setCap] = useState<{ title: string; sub: string }>({ title: "", sub: "" });
  const gyro = useGyro(true);
  useEffect(() => {
    const pack = { design: set.design, setName: set.name, setNumber: set.number, setColor: set.color, tagline: "", sport: "nfl" as const, kind: "nfl_off" as const };
    const o = new RoomOpening(hub.openingHost(), { pack, cards: testPack(set, best), setColor: set.color, reduced, tilt: () => (gyroOn() ? gyroTilt() : null), onStage: setStage, onCaption: (title, sub) => setCap({ title, sub }) });
    ref.current = o;
    return () => { ref.current = null; o.destroy(); };
  }, [run, best]); // eslint-disable-line react-hooks/exhaustive-deps
  const chip = "pointer-events-auto h-7 shrink-0 rounded-full px-3 text-[11px] font-bold uppercase tracking-wide";
  return (
    <div className="pointer-events-none absolute inset-0 z-10 text-white">
      <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-2">
        <div className="flex items-center gap-1.5">
          <div className="-ml-3 flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pl-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {BEST.map((b) => (
              <button key={b} type="button" onClick={() => { setBest(b); setRun((n) => n + 1); }} aria-pressed={best === b} className={`${chip} ${best === b ? "bg-white text-black" : "bg-white/10 text-white/70"}`}>{b === "random" ? "Real odds" : NAME[b]}</button>
            ))}
            {gyro === "needs-tap" && <button type="button" onClick={() => void requestGyro()} className={`${chip} border border-primary/60 text-primary`}>Tilt</button>}
          </div>
          {stage !== "spread" && <button type="button" onClick={() => ref.current?.skip()} className={`${chip} bg-white/15`}>Skip</button>}
          <button type="button" onClick={onClose} aria-label="Close" className="pointer-events-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15"><X className="h-4 w-4" /></button>
        </div>
      </div>
      {(cap.title || cap.sub) && stage !== "spread" && (
        <div className="absolute inset-x-5 bottom-5 flex flex-col items-center gap-1 text-center">
          {cap.title && <p className="font-display text-[30px] uppercase leading-none tracking-wide [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">{cap.title}</p>}
          {cap.sub && <p className="max-w-[300px] text-[12px] font-semibold leading-snug text-white/80 [text-shadow:0_1px_8px_rgba(0,0,0,0.95)]">{cap.sub}</p>}
        </div>
      )}
      {stage === "spread" && (
        <div className="absolute inset-x-0 bottom-0 px-4 pb-4">
          <div className="mb-3 text-center">
            <p className="font-display text-[28px] uppercase leading-none [text-shadow:0_2px_14px_rgba(0,0,0,0.95)]">{cap.title}</p>
            {cap.sub && <p className="mt-1 text-[12px] font-semibold text-white/80">{cap.sub}</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setRun((n) => n + 1)} className="pointer-events-auto h-11 flex-1 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">Open another</button>
            <button type="button" onClick={onClose} className="pointer-events-auto h-11 flex-1 rounded-full bg-white/10 text-[13px] font-bold uppercase tracking-wide">Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
