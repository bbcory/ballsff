/** Small cosmetic pieces shared by standings rows, profiles and Bank. */

import { Crown } from "lucide-react";

const TITLE_LABELS: Record<string, string> = {
  title_boardking: "Board King",
  title_locksmith: "Locksmith",
  title_commish: "Acting Commish",
  name_white: "Clean Name",
  name_gold: "Gold Name",
  name_ice: "Ice Name",
  title_sharp: "Sharp",
  title_stacked: "Stacked",
  title_legend: "Legend",
  title_waiverhawk: "Waiver Hawk",
  title_tradeshark: "Trade Shark",
  title_dynasty: "Dynasty Builder",
  name_flame: "Flame Name",
};

const FRAME_RING: Record<string, string> = {
  frame_steel: "ring-2 ring-slate-300/70",
  frame_gold: "ring-2 ring-amber-300/80",
  frame_flame: "ring-2 ring-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.55)]",
  frame_pulse: "ring-2 ring-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.5)]",
  frame_foil: "ring-2 ring-cyan-300/80 shadow-[0_0_10px_rgba(103,232,249,0.5)]",
  frame_diamond: "ring-2 ring-indigo-300 shadow-[0_0_14px_rgba(165,180,252,0.7)]",
  shield_streak: "ring-2 ring-amber-200/60",
  frame_neon: "ring-2 ring-lime-300 shadow-[0_0_12px_rgba(190,242,100,0.6)]",
  frame_court: "ring-[3px] ring-amber-700/80",
  frame_galaxy: "ring-2 ring-fuchsia-400 shadow-[0_0_16px_rgba(232,121,249,0.7),0_0_28px_rgba(99,102,241,0.45)]",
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
