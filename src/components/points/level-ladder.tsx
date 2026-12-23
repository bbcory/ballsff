import type { CSSProperties } from "react";
import { Gem, MessageCircle, Package, ShieldCheck, Sparkles, Vault } from "lucide-react";

import { LEVEL_ITEMS, MAX_LEVEL, levelRewards, vaultPackName, type LevelInfo, type LevelReward, type VaultFloor } from "@/lib/points";
import { FrameRing, TitleChip } from "@/components/predict/flex-bits";
import { BANNER_BG, BUBBLE_BG, NAME_STYLE } from "@/components/shop/item-preview";
import { LevelBadge, LevelBar, tierKey } from "@/components/points/level-badge";

const fmt = (n: number) => n.toLocaleString("en-US");

/** Wrapper colors for Vault packs, rising with the floor. */
export const VAULT_STYLE: Record<VaultFloor, string> = {
  holo: "from-sky-300 via-fuchsia-300 to-emerald-300 text-background",
  ice: "from-cyan-100 via-sky-300 to-indigo-300 text-background",
  goldfoil: "from-yellow-200 via-amber-400 to-yellow-700 text-background",
  molten: "from-orange-300 via-red-500 to-amber-700 text-background",
  super: "from-rose-300 via-violet-400 to-cyan-300 text-background",
  black: "from-zinc-700 via-black to-zinc-800 text-amber-200 ring-1 ring-amber-300/70",
};

/** A small foil-wrapped Vault pack. */
export function VaultPackChip({ floor, count, big = false }: { floor: VaultFloor; count?: number; big?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`relative flex shrink-0 items-center justify-center rounded-[6px] bg-gradient-to-br shadow-sm ${VAULT_STYLE[floor]} ${big ? "h-14 w-10" : "h-9 w-6"}`}>
        <Vault className={big ? "h-5 w-5" : "h-3 w-3"} />
        {count && count > 1 ? <span className="absolute -right-2 -top-2 rounded-full bg-foreground px-1 text-[9px] font-bold text-background">×{count}</span> : null}
      </span>
      <span className="min-w-0">
        <span className={`block font-semibold leading-tight ${big ? "text-[15px]" : "text-[12px]"}`}>{vaultPackName(floor)}</span>
        <span className="block text-[10px] text-muted-foreground">Best card guaranteed</span>
      </span>
    </span>
  );
}

/** A small picture of one reward: the frame on an avatar, the banner strip, the chat bubble, the title chip. */
export function RewardPreview({ reward, name = "You", big = false }: { reward: LevelReward; name?: string; big?: boolean }) {
  const initial = name.trim().charAt(0).toUpperCase() || "B";
  if (reward.type === "points") {
    return (
      <span className={`flex items-center gap-1 font-display tabular-nums text-primary ${big ? "text-2xl" : "text-[15px]"}`}>
        <img src="/gameday/coin-s.webp" alt="" className={big ? "h-8 w-8" : "h-[1.35rem] w-[1.35rem]"} /> +{fmt(reward.amount)}
      </span>
    );
  }
  if (reward.type === "packs") {
    return (
      <span className={`flex items-center gap-1 font-display tabular-nums ${big ? "text-2xl" : "text-[15px]"}`}>
        <Package className={`${big ? "h-5 w-5" : "h-3.5 w-3.5"} text-primary`} /> {reward.count} bonus {reward.count === 1 ? "pack" : "packs"}
      </span>
    );
  }
  if (reward.type === "vault") return <VaultPackChip floor={reward.floor} count={reward.count} big={big} />;
  if (reward.type === "set_points") {
    return (
      <span className={`flex items-center gap-1 font-display tabular-nums ${big ? "text-2xl" : "text-[15px]"}`}>
        <Gem className={`${big ? "h-5 w-5" : "h-3.5 w-3.5"} text-primary`} /> +{fmt(reward.amount)} Set Points
      </span>
    );
  }
  if (reward.type === "savers") {
    return (
      <span className={`flex items-center gap-1 font-display tabular-nums ${big ? "text-2xl" : "text-[15px]"}`}>
        <ShieldCheck className={`${big ? "h-5 w-5" : "h-3.5 w-3.5"} text-primary`} /> {reward.count} streak {reward.count === 1 ? "saver" : "savers"}
      </span>
    );
  }
  if (reward.type === "perk") {
    return (
      <span className={`flex items-center gap-1 font-semibold text-primary ${big ? "text-[15px]" : "text-[12px]"}`}>
        <Sparkles className="h-3.5 w-3.5" /> {reward.text}
      </span>
    );
  }
  const avatar = big ? "h-14 w-14 text-xl" : "h-8 w-8 text-[13px]";
  if (reward.kind === "frame") {
    return (
      <span className="flex items-center gap-2">
        <FrameRing frame={reward.itemId}>
          <span className={`flex items-center justify-center rounded-full bg-surface-3 font-display ${avatar}`}>{initial}</span>
        </FrameRing>
        <span className={`font-semibold ${big ? "text-[15px]" : "text-[12px]"}`}>{reward.name}</span>
      </span>
    );
  }
  if (reward.kind === "banner") {
    return (
      <span className={`flex items-end rounded-md p-1.5 ${big ? "h-14 w-full" : "h-8 w-28"} ${BANNER_BG[reward.itemId] ?? "bg-surface-3"}`}>
        <span className={`font-display leading-none ${big ? "text-sm" : "text-[10px]"}`}>{reward.name}</span>
      </span>
    );
  }
  if (reward.kind === "bubble") {
    return (
      <span className={`rounded-2xl rounded-br-sm px-2.5 py-1 ${big ? "text-[13px]" : "text-[11px]"} ${BUBBLE_BG[reward.itemId] ?? "bg-primary text-primary-foreground"}`}>
        {reward.name}
      </span>
    );
  }
  if (reward.kind === "taunt") {
    const t = LEVEL_ITEMS[reward.itemId];
    return (
      <span className="flex items-center gap-1.5">
        <span className={big ? "text-3xl" : "text-lg"}>{t?.emoji ?? <MessageCircle className="h-4 w-4" />}</span>
        <span className={`rounded-full bg-surface-3 px-2.5 py-1 font-semibold ${big ? "text-[13px]" : "text-[11px]"}`}>{t?.line ?? reward.name}</span>
      </span>
    );
  }
  // Titles and name styles.
  const style = NAME_STYLE[reward.itemId];
  return (
    <span className="flex items-center gap-1.5">
      <span className={`font-display leading-none ${big ? "text-lg" : "text-[13px]"} ${style ?? ""}`}>{name}</span>
      <TitleChip itemId={reward.itemId} />
    </span>
  );
}

/** Your level at a glance: crest, tier, progress and the next reward. */
export function LevelCard({ info, compact = false }: { info: LevelInfo; compact?: boolean }) {
  const next = info.level < MAX_LEVEL ? levelRewards(info.level + 1) : [];
  const headline = next.find((r) => r.type !== "points") ?? next[0];
  return (
    <div className="rx-tile flex-col p-3.5" data-lv={tierKey(info.tier)} style={{ "--rx-a": "var(--lv)" } as CSSProperties}>
      <div className="flex w-full items-center gap-3">
        <LevelBadge level={info.level} size={compact ? "md" : "lg"} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[1.7rem] leading-none">Level {info.level}</p>
          <p className="mt-1 text-[13px] font-semibold text-muted-foreground">{info.tier}</p>
          <LevelBar progress={info.progress} tier={info.tier} className="mt-2" />
          <p className="mt-1.5 text-[12px] tabular-nums text-muted-foreground">{info.next == null ? "The top. There's no higher level." : `${fmt(info.next - info.earned)} to Level ${info.level + 1}`}</p>
        </div>
      </div>
      {!compact && headline && (
        <div className="mt-3 flex w-full items-center justify-between gap-2 border-t border-foreground/10 pt-3">
          <span className="text-[13px] text-muted-foreground">Level {info.level + 1} gives you</span>
          <RewardPreview reward={headline} />
        </div>
      )}
    </div>
  );
}
