/** Small cosmetic pieces shared by standings rows, profiles and Bank. */

import { Crown } from "lucide-react";

const TITLE_LABELS: Record<string, string> = {
  title_boardking: "Board King",
  title_locksmith: "Locksmith",
  title_commish: "Acting Commish",
  name_white: "Clean Name",
};

const FRAME_RING: Record<string, string> = {
  frame_steel: "ring-2 ring-slate-300/70",
  frame_flame: "ring-2 ring-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.55)]",
  shield_streak: "ring-2 ring-amber-200/60",
};

export function titleLabel(itemId: string | null | undefined) {
  if (!itemId) return null;
  return TITLE_LABELS[itemId] ?? null;
}

/** The little chip worn next to a name. */
export function TitleChip({ itemId }: { itemId: string | null | undefined }) {
  const label = titleLabel(itemId);
  if (!label) return null;
  return (
    <span className="inline-block rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">
      {label}
    </span>
  );
}

/** Wraps an avatar in the frame the user has equipped. */
export function FrameRing({ frame, children }: { frame: string | null | undefined; children: React.ReactNode }) {
  const ring = frame ? FRAME_RING[frame] : "";
  if (!ring) return <>{children}</>;
  return <span className={`inline-flex rounded-full ${ring}`}>{children}</span>;
}

export function CrownMark({ on }: { on: boolean }) {
  if (!on) return null;
  return <Crown className="h-3.5 w-3.5 text-amber-300" aria-label="Bank crown" />;
}
