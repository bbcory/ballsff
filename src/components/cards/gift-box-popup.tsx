/**
 * "You've received a gift from Cory": shown once per gift box (seen_at), on any screen
 * except the draft room and sign-in screens. Open now runs the box opening right here
 * (pick a sport, tear the wrap, open the lid, packs); Later leaves it under Packs.
 */
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { Gift } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { chime } from "@/lib/card-sound";
import { hitLabel } from "@/lib/pack-boxes";
import { giftBoxPopupFn, markGiftBoxSeenFn } from "@/lib/packs.functions";
import { Box3D } from "./live-box";
import { BoxOpening, JuicedBadge, boxSpec, type OpenBox } from "./box-opening";

const QUIET = /^\/(draft|mock-room|dynasty-mock|mock-draft|login|onboarding|reset-password|start)/;

export function GiftBoxPopup() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["gift-box-popup", user?.id ?? null],
    queryFn: () => giftBoxPopupFn(),
    enabled: Boolean(user),
    staleTime: 60_000,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });
  const [opening, setOpening] = useState<OpenBox | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const box = q.data?.box ?? null;
  const set = q.data?.set ?? null;
  const show = Boolean(box && set && !opening && dismissed !== box.id && !QUIET.test(pathname));

  useEffect(() => {
    if (show) { haptic("success"); chime(); }
  }, [show]);

  if (opening && set) {
    return (
      <BoxOpening
        box={opening}
        set={set}
        onClose={() => {
          setOpening(null);
          void qc.invalidateQueries({ queryKey: ["cards", "boxes"] });
          void qc.invalidateQueries({ queryKey: ["gift-box-popup"] });
        }}
      />
    );
  }
  if (!show || !box || !set || typeof document === "undefined") return null;

  const seen = () => {
    setDismissed(box.id);
    void markGiftBoxSeenFn({ data: { boxId: box.id } }).catch(() => null);
  };
  const juiced = Boolean(box.gift?.juiced);
  const luck = juiced ? box.gift?.luck ?? 1 : 1;
  const from = box.gift?.from ?? "BB Sports";

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm animate-in fade-in duration-300" role="dialog" aria-modal="true" aria-label={`Gift from ${from}`}>
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-primary/50 bg-background text-center shadow-2xl animate-in zoom-in-95 duration-300">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56" style={{ background: `radial-gradient(circle at 50% 40%, ${set.color}66, transparent 70%)` }} />
        <div className="relative px-5 pb-5 pt-6">
          <p className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.3em] text-primary"><Gift className="h-3.5 w-3.5" /> Gift</p>
          <p className="mt-1 font-display text-3xl uppercase leading-none">You've received a gift from {from}</p>
          {juiced && <div className="mt-2"><JuicedBadge luck={luck} large /></div>}
          <div className="mx-auto mt-4 flex h-[150px] items-center justify-center" style={{ perspective: 1200, "--tx": 0.3, "--ty": 0.15 } as CSSProperties}>
            <div className="animate-[packFloat_3.6s_ease-in-out_infinite]">
              <Box3D spec={boxSpec(set, box.kind, box.size, box.hit, luck, juiced)} width={170} rx={-16} ry={-28} wrap={box.unsealed ? 0 : 1} />
            </div>
          </div>
          {box.gift?.note && (
            <p className="mx-auto mt-3 max-w-xs whitespace-pre-line rounded-2xl bg-surface-2 px-4 py-3 text-sm italic text-foreground">“{box.gift.note}”<span className="mt-1 block text-right text-[11px] not-italic text-muted-foreground">— {from}</span></p>
          )}
          <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-[11px] font-semibold">
            <span className="rounded-full border border-border px-2.5 py-1">{box.size} pack{box.size === 1 ? "" : "s"}</span>
            {juiced && luck > 1 && <span className="rounded-full border border-primary/50 px-2.5 py-1 text-primary">{luck}× better odds</span>}
            {box.hit && <span className="rounded-full border border-primary/50 px-2.5 py-1 text-primary">1 {hitLabel(box.hit)}</span>}
            {!box.hit && !juiced && <span className="rounded-full border border-border px-2.5 py-1">Regular packs</span>}
            <span className="rounded-full border border-border px-2.5 py-1">Pick NBA or NFL</span>
          </div>
          <button
            type="button"
            onClick={() => { seen(); haptic("medium"); setOpening(box); }}
            className="mt-5 h-12 w-full rounded-xl bg-primary text-base font-bold text-primary-foreground"
          >
            Open now
          </button>
          <button
            type="button"
            onClick={() => { seen(); toast.success("It's waiting for you under Cards → Packs."); }}
            className="mt-2 h-10 w-full text-sm font-semibold text-muted-foreground"
          >
            Later
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
