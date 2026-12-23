import type { ShopItemRow } from "@/lib/bank.functions";
import { FrameRing, TitleChip, titleLabel } from "@/components/predict/flex-bits";

export const BUBBLE_BG: Record<string, string> = {
  bubble_gold: "bg-gradient-to-br from-amber-300 to-amber-500 text-background",
  bubble_ice: "bg-gradient-to-br from-cyan-200 to-sky-400 text-background",
  bubble_lv_bronze: "bg-gradient-to-br from-orange-300 to-orange-700 text-background",
  bubble_lv_gold: "bg-gradient-to-br from-amber-200 via-amber-400 to-yellow-600 text-background",
  bubble_lv_legend: "bg-gradient-to-br from-fuchsia-300 via-indigo-400 to-cyan-300 text-background",
  bubble_lv_marble: "bg-gradient-to-br from-white via-stone-300 to-stone-100 text-background",
  bubble_lv_immortal: "bg-gradient-to-br from-rose-300 via-orange-400 to-amber-200 text-background",
  bubble_lv_mythic: "bg-gradient-to-br from-emerald-200 via-teal-400 to-violet-300 text-background",
  bubble_lv_eternal: "bg-gradient-to-br from-violet-300 via-fuchsia-300 to-cyan-200 text-background",
};

/** Visual treatments so you can see an item before spending points. */
export const NAME_STYLE: Record<string, string> = {
  name_gold: "bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-transparent",
  name_ice: "bg-gradient-to-r from-cyan-200 via-sky-300 to-cyan-200 bg-clip-text text-transparent",
  name_flame: "bg-gradient-to-r from-orange-300 via-red-500 to-amber-300 bg-clip-text text-transparent",
  name_lv_pro: "bg-gradient-to-r from-slate-100 via-slate-400 to-slate-100 bg-clip-text text-transparent",
  name_lv_mvp: "bg-gradient-to-r from-yellow-200 via-amber-400 to-yellow-600 bg-clip-text text-transparent",
  name_lv_hof: "bg-gradient-to-r from-white via-stone-300 to-white bg-clip-text text-transparent",
  name_lv_icon: "bg-gradient-to-r from-orange-200 via-orange-500 to-rose-400 bg-clip-text text-transparent",
  name_lv_titan: "bg-gradient-to-r from-sky-100 via-slate-400 to-sky-200 bg-clip-text text-transparent",
  name_lv_mythic: "bg-gradient-to-r from-emerald-200 via-teal-300 to-violet-300 bg-clip-text text-transparent",
  name_lv_goat: "bg-gradient-to-r from-amber-100 via-white to-amber-300 bg-clip-text text-transparent",
  title_lv_goat: "bg-gradient-to-r from-amber-100 via-amber-300 to-white bg-clip-text text-transparent",
  title_lv_hof: "bg-gradient-to-r from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent",
};
export const BANNER_BG: Record<string, string> = {
  banner_turf: "bg-gradient-to-r from-emerald-900 via-emerald-700 to-emerald-900",
  banner_lights: "bg-gradient-to-r from-slate-900 via-amber-500/40 to-slate-900",
  banner_ice: "bg-gradient-to-r from-slate-900 via-cyan-500/40 to-slate-900",
  banner_court: "bg-gradient-to-r from-amber-900 via-amber-700 to-amber-900",
  banner_night: "bg-gradient-to-b from-indigo-950 via-slate-900 to-emerald-900",
  banner_lv_starter: "bg-gradient-to-r from-zinc-950 via-amber-700/40 to-zinc-950",
  banner_lv_pro: "bg-gradient-to-br from-stone-950 via-amber-800/60 to-stone-900",
  banner_lv_allstar: "bg-gradient-to-b from-indigo-950 via-blue-900 to-amber-500/50",
  banner_lv_legend: "bg-gradient-to-r from-emerald-900 via-fuchsia-800 to-indigo-950",
  banner_lv_hof: "bg-gradient-to-br from-black via-amber-600/70 to-black",
  banner_lv_vault: "bg-gradient-to-r from-zinc-900 via-zinc-600 to-zinc-900",
  banner_lv_icon: "bg-gradient-to-b from-black via-orange-900 to-orange-500/70",
  banner_lv_immortal: "bg-gradient-to-t from-rose-950 via-rose-700 to-amber-400/70",
  banner_lv_titan: "bg-gradient-to-br from-slate-950 via-sky-900 to-slate-500",
  banner_lv_mythic: "bg-gradient-to-r from-teal-950 via-emerald-600 to-violet-800",
  banner_lv_goat: "bg-gradient-to-br from-amber-950 via-amber-300 to-amber-900",
};
const TICKET_BG: Record<string, string> = {
  ticket_basic: "border-primary/40 bg-primary/10",
  ticket_sunday: "border-orange-400/50 bg-orange-500/10",
  ticket_gold: "border-amber-300/60 bg-amber-400/10",
  ticket_camo: "border-emerald-500/50 bg-emerald-600/10",
};
const TICKET_LABEL: Record<string, string> = {
  ticket_basic: "Clean pick slip",
  ticket_sunday: "Sunday slip",
  ticket_gold: "Gold slip",
  ticket_camo: "Camo slip",
};

export function ItemPreview({ item, name }: { item: ShopItemRow; name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || "B";

  if (item.kind === "frame") {
    return (
      <div className="flex items-center justify-center py-4">
        <FrameRing frame={item.id}>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-3 font-display text-xl">
            {initial}
          </span>
        </FrameRing>
      </div>
    );
  }

  if (item.kind === "title") {
    const nameStyle = NAME_STYLE[item.id];
    const chip = titleLabel(item.id);
    return (
      <div className="flex flex-col items-center gap-1.5 py-4">
        <span className={`font-display text-lg leading-none ${nameStyle ?? ""}`}>{name}</span>
        {chip ? <TitleChip itemId={item.id} /> : null}
        {!chip && !nameStyle && <span className="text-[11px] text-muted-foreground">How it shows on your name</span>}
      </div>
    );
  }

  if (item.kind === "banner") {
    return (
      <div className="py-3">
        <div className={`flex h-14 items-end rounded-lg p-2 ${BANNER_BG[item.id] ?? "bg-surface-3"}`}>
          <span className="font-display text-sm leading-none">{name}</span>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-muted-foreground">Top of your profile</p>
      </div>
    );
  }

  if (item.kind === "ticket") {
    return (
      <div className="py-3">
        <div className={`rounded-lg border p-2.5 ${TICKET_BG[item.id] ?? "border-border bg-surface-3"}`}>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold">Chiefs ML</span>
            <span className="text-[12px] font-semibold text-amber-300">Win 46</span>
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{TICKET_LABEL[item.id] ?? item.name}</p>
        </div>
        <p className="mt-1.5 text-center text-[11px] text-muted-foreground">How your picks look</p>
      </div>
    );
  }

  if (item.kind === "taunt") {
    return (
      <div className="flex flex-col items-center gap-1.5 py-4">
        <span className="animate-bounce text-4xl">{item.payload?.emoji ?? "💬"}</span>
        <span className="rounded-full bg-surface-3 px-3 py-1 text-[12px] font-semibold">{item.payload?.line ?? item.name}</span>
        <p className="text-[11px] text-muted-foreground">Send it on the matchup screen or in league chat</p>
      </div>
    );
  }

  if (item.kind === "bubble") {
    return (
      <div className="flex justify-end py-4">
        <span className={`rounded-2xl rounded-br-sm px-3 py-2 text-[13px] ${BUBBLE_BG[item.id] ?? "bg-primary text-primary-foreground"}`}>Start your stud. Trust me.</span>
      </div>
    );
  }

  // Toggles and anything else: just the blurb, nothing to wear.
  return (
    <p className="py-3 text-center text-[12px] text-muted-foreground">
      {item.blurb}
    </p>
  );
}

