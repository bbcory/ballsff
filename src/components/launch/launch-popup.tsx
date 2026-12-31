/**
 * The launch pop-up (mounted in __root). When the site admin switches a launch
 * live (Cards → Packs → Launch), everyone sees it once: a short walkthrough (what's new, Player Card
 * pay, tiers, packs, the five tabs), then the gifts: the free box and the free Player Cards. "Later"/"Not now" hides it on that device; the Packs
 * tab keeps a claim banner until the box is claimed. The admin can preview it
 * any time without it being live. The screens load only when it opens.
 */
import { useOnePopup } from "@/components/use-one-popup";
import { lazy, Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { Gift, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { chime } from "@/lib/card-sound";
import { haptic } from "@/lib/haptics";
import { laterKey, launchShowsOn } from "@/lib/launches";
import { claimLaunchBoxFn, getMyLaunch } from "@/lib/launches.functions";
import type { BoxView } from "@/lib/pack-boxes.server";

// The box opening is the whole card-art engine; it loads only when a box is actually opened.
const BoxOpening = lazy(() => import("@/components/cards/box-opening").then((m) => ({ default: m.BoxOpening })));
const LaunchShowcase = lazy(() => import("./launch-showcase").then((m) => ({ default: m.LaunchShowcase })));

const OPEN = "bb-launch-open";

/** Open the pop-up from anywhere: `box` jumps to the gift, `preview` shows it to the admin while it's off. */
export function openLaunch(opts: { box?: boolean; preview?: boolean } = {}) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(OPEN, { detail: opts }));
}

export const myLaunchQuery = (userId: string | null) =>
  queryOptions({ queryKey: ["launch", userId], queryFn: () => getMyLaunch(), staleTime: 300_000, refetchOnWindowFocus: true });

function readLater(id: string | undefined): boolean {
  if (!id || typeof window === "undefined") return false;
  try { return window.localStorage.getItem(laterKey(id as "cards3")) === "1"; } catch { return false; }
}

export function LaunchPopup() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ ...myLaunchQuery(user?.id ?? null), enabled: Boolean(user) });
  const data = q.data;
  const launch = data?.launch ?? null;
  const [forced, setForced] = useState<{ box: boolean; preview: boolean } | null>(null);
  const [later, setLater] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [opening, setOpening] = useState<BoxView | null>(null);

  useEffect(() => { setLater(readLater(launch?.id)); }, [launch?.id]);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ box?: boolean; preview?: boolean }>).detail ?? {}; setForced({ box: Boolean(d.box), preview: Boolean(d.preview) }); };
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);

  const auto = Boolean(launch && launch.live && !data?.claimed && !later && launchShowsOn(launch, pathname));
  const mine = useOnePopup("launch", auto);
  const show = Boolean(launch) && (Boolean(forced) || (auto && mine)) && !opening;

  useEffect(() => { if (show) { haptic("success"); chime(); } }, [show]);

  if (opening && data?.set) {
    return (
      <Suspense fallback={null}>
        <BoxOpening
          box={opening}
          set={data.set}
          onClose={() => {
            setOpening(null);
            void qc.invalidateQueries({ queryKey: ["cards", "boxes"] });
            void qc.invalidateQueries({ queryKey: ["launch"] });
          }}
        />
      </Suspense>
    );
  }
  if (!show || !launch || !data || typeof document === "undefined") return null;

  const close = () => {
    setForced(null);
    if (launch.live) {
      setLater(true);
      try { window.localStorage.setItem(laterKey(launch.id), "1"); } catch { /* private mode */ }
    }
  };
  const claim = async () => {
    setClaiming(true);
    try {
      const r = await claimLaunchBoxFn();
      qc.setQueryData(myLaunchQuery(user?.id ?? null).queryKey, { ...data, claimed: true, box: r.box, set: r.set ?? data.set });
      void qc.invalidateQueries({ queryKey: ["cards", "boxes"] });
      haptic("success"); chime();
      if (r.already) toast.message("You'd already claimed this box. Here it is.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't claim the box. Try again.");
    } finally {
      setClaiming(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[119] bg-[#07080c] animate-in fade-in duration-300" role="dialog" aria-modal="true" aria-label={`${launch.name} is here`} data-no-pull data-no-tab-swipe>
      <Suspense fallback={<div className="flex h-full items-center justify-center text-white/60"><Loader2 className="h-6 w-6 animate-spin" /></div>}>
        <LaunchShowcase
          launchId={launch.id}
          name={launch.name}
          set={data.set}
          boxSize={launch.boxSize}
          claimed={data.claimed}
          box={data.box}
          claiming={claiming}
          startAtBox={Boolean(forced?.box)}
          preview={!launch.live}
          onClaim={() => void claim()}
          onOpenBox={(b) => { setForced(null); setOpening(b); }}
          onLater={close}
          onGoToCards={() => { close(); void navigate({ to: "/cards", search: { view: "home", u: undefined } }); }}
          freeCards={data.freeCards ?? 0}
          onPickPlayers={() => { close(); void navigate({ to: "/cards", search: { view: "players", u: undefined } }); }}
        />
      </Suspense>
    </div>,
    document.body,
  );
}

/** In Packs and Cards Home: the launch gift, until it's claimed. */
export function LaunchClaimBanner() {
  const { user } = useAuth();
  const q = useQuery({ ...myLaunchQuery(user?.id ?? null), enabled: Boolean(user) });
  const d = q.data;
  const l = d?.launch;
  if (!d || !l || !l.live || d.claimed || l.boxSize <= 0) return null;
  return (
    <button type="button" onClick={() => openLaunch({ box: true })} className="flex w-full items-center gap-3 rounded-2xl border border-primary/50 bg-primary/10 p-3 text-left">
      <Gift className="h-6 w-6 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{l.name} launch gift</span>
        <span className="block font-display text-xl uppercase leading-none">A free {l.boxSize}-pack box</span>
      </span>
      <span className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-[12px] font-bold uppercase tracking-wide text-primary-foreground">Claim</span>
    </button>
  );
}
