import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Coins, Gift, Lock, Package, Sparkles } from "lucide-react";

import {
  LEVEL_TIERS, MAX_LEVEL, ladderTotals, levelRewards, levelThreshold, levelTier, type LevelInfo, type LevelReward,
} from "@/lib/points";
import { FrameRing, TitleChip } from "@/components/predict/flex-bits";
import { BANNER_BG, BUBBLE_BG, NAME_STYLE } from "@/components/shop/item-preview";
import { LevelBadge, LevelBar } from "@/components/points/level-badge";

const fmt = (n: number) => n.toLocaleString("en-US");

/** A small picture of one reward: the frame on an avatar, the banner strip, the chat bubble, the title chip. */
export function RewardPreview({ reward, name = "You", big = false }: { reward: LevelReward; name?: string; big?: boolean }) {
  const initial = name.trim().charAt(0).toUpperCase() || "B";
  if (reward.type === "points") {
    return (
      <span className={`flex items-center gap-1 font-display tabular-nums text-warning ${big ? "text-2xl" : "text-[15px]"}`}>
        <Coins className={big ? "h-5 w-5" : "h-3.5 w-3.5"} /> +{fmt(reward.amount)}
      </span>
    );
  }
  if (reward.type === "packs") {
    return (
      <span className={`flex items-center gap-1 font-display tabular-nums ${big ? "text-2xl" : "text-[15px]"}`}>
        <Package className={`${big ? "h-5 w-5" : "h-3.5 w-3.5"} text-warning`} /> {reward.count} bonus {reward.count === 1 ? "pack" : "packs"}
      </span>
    );
  }
  if (reward.type === "perk") {
    return (
      <span className={`flex items-center gap-1 font-semibold text-warning ${big ? "text-[15px]" : "text-[12px]"}`}>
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
  // Titles and name styles.
  const style = NAME_STYLE[reward.itemId];
  return (
    <span className="flex items-center gap-1.5">
      <span className={`font-display leading-none ${big ? "text-lg" : "text-[13px]"} ${style ?? ""}`}>{name}</span>
      <TitleChip itemId={reward.itemId} />
    </span>
  );
}

function LevelRow({ n, info, open, onToggle }: { n: number; info: LevelInfo; open: boolean; onToggle: () => void }) {
  const reached = info.level >= n;
  const current = info.level + 1 === n;
  const rewards = levelRewards(n);
  const headline = rewards.find((r) => r.type !== "points") ?? rewards[0];
  const tierStart = LEVEL_TIERS.find((t) => t.from === n);
  return (
    <>
      {tierStart && (
        <li className="sticky top-[calc(var(--safe-top)+52px)] z-[1] -mx-3 bg-background/95 px-3 pb-1 pt-3 backdrop-blur">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-warning">{tierStart.name}</p>
        </li>
      )}
      <li id={`level-${n}`}>
        <button
          type="button"
          onClick={onToggle}
          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${current ? "border-warning/70 bg-warning/10" : reached ? "border-border bg-surface-1" : "border-border/60 bg-surface-1/60"}`}
        >
          <LevelBadge level={n} size="md" className={reached || current ? "" : "opacity-60"} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
              {reached ? <Check className="h-3.5 w-3.5 text-success" /> : <Lock className="h-3 w-3" />}
              {n === 1 ? "Start" : `${fmt(levelThreshold(n))} earned`}
              {current && <span className="rounded bg-warning px-1 text-[9px] font-bold uppercase text-warning-foreground">Next</span>}
            </span>
            <span className={`mt-1 block ${reached ? "" : "opacity-80"}`}>{headline ? <RewardPreview reward={headline} /> : <span className="text-[12px] text-muted-foreground">Your BB Level starts here</span>}</span>
          </span>
          {rewards.length > 1 && <span className="shrink-0 rounded-full bg-surface-3 px-1.5 text-[10px] font-bold tabular-nums text-muted-foreground">+{rewards.length - 1}</span>}
          {rewards.length > 0 && <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition ${open ? "rotate-180" : ""}`} />}
        </button>
        {open && rewards.length > 0 && (
          <div className="mx-1 space-y-2 rounded-b-xl border border-t-0 border-border bg-surface-2/60 px-3 pb-3 pt-2.5">
            {rewards.map((r, i) => (
              <div key={i} className="flex min-h-8 items-center justify-between gap-2">
                <RewardPreview reward={r} big={r.type === "item" && r.kind === "banner"} />
              </div>
            ))}
            {current && info.next != null && (
              <p className="text-[11px] text-muted-foreground">{fmt(info.next - info.earned)} more BB Points earned to unlock.</p>
            )}
          </div>
        )}
      </li>
    </>
  );
}

/** All 30 levels with every reward, your place on the road, and what's next. */
export function LevelLadder({ info }: { info: LevelInfo }) {
  const totals = ladderTotals();
  const [open, setOpen] = useState<number | null>(Math.min(MAX_LEVEL, info.level + 1));
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current) return;
    scrolled.current = true;
    const el = typeof document !== "undefined" ? document.getElementById(`level-${Math.min(MAX_LEVEL, info.level + 1)}`) : null;
    if (el && info.level > 3) window.setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
  }, [info.level]);
  const levels = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);
  return (
    <section>
      <div className="grid grid-cols-3 gap-1.5">
        <Total icon={<Coins className="h-4 w-4" />} value={fmt(totals.points)} label="Points" />
        <Total icon={<Package className="h-4 w-4" />} value={String(totals.packs)} label="Bonus packs" />
        <Total icon={<Gift className="h-4 w-4" />} value={String(totals.items)} label="Level-only items" />
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
        Every point you earn counts toward your level — spending never lowers it. Level-only frames, banners, titles and chat bubbles can't be bought; they're yours the moment you reach the level. Bonus packs wait in the Packs tab until you open them.
      </p>
      <ol className="mt-1 space-y-1.5">
        {levels.map((n) => (
          <LevelRow key={n} n={n} info={info} open={open === n} onToggle={() => setOpen(open === n ? null : n)} />
        ))}
      </ol>
      <p className="mt-3 text-center text-[11px] text-muted-foreground">Level {MAX_LEVEL} is {levelTier(MAX_LEVEL)} — {fmt(levelThreshold(MAX_LEVEL))} BB Points earned.</p>
    </section>
  );
}

function Total({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-xl border border-warning/30 bg-warning/5 px-2 py-2 text-center">
      <span className="mx-auto flex w-fit text-warning">{icon}</span>
      <p className="mt-1 font-display text-lg leading-none tabular-nums">{value}</p>
      <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}

/** Your level card: crest, tier, progress and the next reward. */
export function LevelCard({ info, compact = false }: { info: LevelInfo; compact?: boolean }) {
  const next = info.level < MAX_LEVEL ? levelRewards(info.level + 1) : [];
  const headline = next.find((r) => r.type !== "points") ?? next[0];
  return (
    <div className="relative overflow-hidden rounded-2xl border border-warning/40 bg-[radial-gradient(120%_90%_at_100%_0%,color-mix(in_oklab,var(--warning)_18%,transparent),transparent_60%)] bg-surface-1 p-3">
      <div className="flex items-center gap-3">
        <LevelBadge level={info.level} size={compact ? "md" : "lg"} />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-warning">BB Level · {info.tier}</p>
          <p className="font-display text-2xl leading-none">Level {info.level}</p>
          <LevelBar progress={info.progress} className="mt-2" />
          <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
            {info.next == null ? "Top of the ladder." : `${fmt(info.earned - info.floor)} / ${fmt(info.next - info.floor)} to Level ${info.level + 1}`}
          </p>
        </div>
      </div>
      {!compact && headline && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-background/50 px-2.5 py-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Next</span>
          <RewardPreview reward={headline} />
        </div>
      )}
    </div>
  );
}
