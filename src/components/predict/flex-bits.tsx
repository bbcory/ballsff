/** Small cosmetic pieces shared by standings rows, profiles and Bank. */

import { Crown } from "lucide-react";

const TITLE_LABELS: Record<string, string> = {
  title_boardking: "Board King",
  title_locksmith: "Locksmith",
  title_commish: "Acting Commish",
  name_white: "Clean Name",
  name_gold: "Gold Name",
  name_ice: "Ice Name",
  title_lv_firstround: "First-Rounder",
  title_lv_starter: "Starter",
  title_lv_allstar: "All-Star",
  title_lv_mvp: "MVP",
  title_lv_hof: "Hall of Famer",
  name_lv_pro: "Pro Steel",
  name_lv_mvp: "MVP Gold",
  title_sharp: "Sharp",
  title_stacked: "Stacked",
  title_legend: "Legend",
  title_waiverhawk: "Waiver Hawk",
  title_tradeshark: "Trade Shark",
  title_dynasty: "Dynasty Builder",
  name_flame: "Flame Name",
  // Player Card tier rewards (never sold): a Diamond or Eclipse Player Card.
  title_card_diamond: "Diamond Collector",
  title_card_eclipse: "Eclipse Collector",
  // Won a Gameday ranked season (never sold).
  title_gd_champ_nfl: "Football Champion",
  title_gd_champ_nba: "Basketball Champion",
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
  // BB Level rewards (never sold).
  frame_lv_bronze: "ring-2 ring-orange-700/90 shadow-[0_0_8px_rgba(194,120,62,0.45)]",
  frame_lv_silver: "ring-2 ring-slate-200 shadow-[0_0_10px_rgba(226,232,240,0.55)]",
  frame_lv_gold: "ring-[3px] ring-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.65)]",
  frame_lv_platinum: "ring-[3px] ring-sky-100 shadow-[0_0_14px_rgba(186,230,253,0.7),0_0_24px_rgba(148,163,184,0.45)]",
  frame_lv_diamond: "ring-[3px] ring-cyan-200 shadow-[0_0_16px_rgba(165,243,252,0.8),0_0_30px_rgba(129,140,248,0.5)] bb-pulse",
  frame_lv_hof: "ring-[3px] ring-amber-300 shadow-[0_0_14px_rgba(252,211,77,0.9),0_0_32px_rgba(245,158,11,0.55)] outline outline-1 outline-offset-2 outline-amber-200/70",
  // Player Card tier rewards (never sold).
  frame_card_diamond: "ring-[3px] ring-sky-100 shadow-[0_0_14px_rgba(224,242,254,0.9),0_0_30px_rgba(125,211,252,0.55)] outline outline-1 outline-offset-2 outline-white/60",
  frame_card_eclipse: "ring-[3px] ring-violet-300 shadow-[0_0_16px_rgba(196,181,253,0.85),0_0_34px_rgba(17,24,39,0.9)] outline outline-2 outline-offset-2 outline-amber-200/70 bb-pulse",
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
