/**
 * The Card Room screen (Cards 3.0 preview): mounts RoomHub and draws the UI over
 * it — a hint to look around, and when you've walked to something, a panel
 * with what's there and the button that opens its screen. Loaded lazily
 * (room-lazy.tsx) so three.js only downloads when the room is shown.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";

import { RoomHub, STATION_LABEL, type RoomData, type Station } from "./room-hub";

export interface RoomAction {
  /** One line about what's here right now. */
  sub: string;
  /** The button that opens the screen. */
  primary: string;
  onPrimary: () => void;
}

const HINT_KEY = "bb-room-hint";

export default function CardRoom({ data, action, onFail, reduced = false }: { data: RoomData; action: (s: Station) => RoomAction; onFail?: () => void; reduced?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const hubRef = useRef<RoomHub | null>(null);
  const [station, setStation] = useState<Station | null>(null);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let hub: RoomHub | null = null;
    try {
      hub = new RoomHub(root, { ...data }, {
        reduced,
        onStation: (s) => setStation(s),
      });
    } catch {
      onFail?.();
      return;
    }
    hubRef.current = hub;
    try { if (!localStorage.getItem(HINT_KEY)) setHint(true); } catch { /* ok */ }
    const fit = () => hub?.resize();
    window.addEventListener("resize", fit);
    return () => { window.removeEventListener("resize", fit); hubRef.current = null; hub?.destroy(); };
    // The room is built once; badges and the TV update below without a rebuild.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    hubRef.current?.update({ packReady: data.packReady, trades: data.trades, liveDrops: data.liveDrops, rankings: data.rankings, me: data.me });
  }, [data.packReady, data.trades, data.liveDrops, JSON.stringify(data.rankings), JSON.stringify(data.me)]); // eslint-disable-line react-hooks/exhaustive-deps

  const dismissHint = () => { setHint(false); try { localStorage.setItem(HINT_KEY, "1"); } catch { /* ok */ } };
  const act = station ? action(station) : null;

  return (
    <div className="absolute inset-0 select-none" data-no-pull data-no-tab-swipe style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none" }} onPointerDown={() => { if (hint) dismissHint(); }}>
      <div ref={ref} className="absolute inset-0" />
      {hint && !station && (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] flex justify-center">
          <span className="rounded-full bg-black/60 px-4 py-2 text-[12px] font-bold uppercase tracking-wide text-white backdrop-blur">Swipe to look around · tap anything</span>
        </div>
      )}
      {station && act && (
        <div className="absolute inset-x-3 bottom-[calc(4.75rem+var(--safe-bottom))] rounded-2xl border border-white/15 bg-black/70 p-3 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { setStation(null); hubRef.current?.back(); }} aria-label="Back to the room" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10"><ArrowLeft className="h-4 w-4" /></button>
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl uppercase leading-none">{STATION_LABEL[station]}</p>
              <p className="mt-0.5 truncate text-[12px] text-white/70">{act.sub}</p>
            </div>
          </div>
          <button type="button" onClick={act.onPrimary} className="mt-2.5 flex h-11 w-full items-center justify-center gap-1 rounded-full bg-primary text-[13px] font-bold uppercase tracking-wide text-primary-foreground">
            {act.primary} <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
