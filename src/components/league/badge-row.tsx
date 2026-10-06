import {
  Crown,
  Flame,
  Hammer,
  Medal,
  Shield,
  Skull,
  Star,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

import type { BadgeDefinition, TeamBadge } from "@/lib/awards";
import { BadgeMark } from "@/components/badges/badge-bits";
import type { BadgeSource } from "@/lib/badges";

const ICONS: Record<string, LucideIcon> = {
  trophy: Trophy,
  medal: Medal,
  flame: Flame,
  shield: Shield,
  crown: Crown,
  hammer: Hammer,
  toilet: Skull,
  star: Star,
  zap: Zap,
};

const COLORS: Record<string, string> = {
  amber: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  slate: "border-slate-400/40 bg-slate-400/10 text-slate-300",
  orange: "border-orange-500/40 bg-orange-500/10 text-orange-300",
  sky: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  emerald: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  violet: "border-violet-500/40 bg-violet-500/10 text-violet-300",
  rose: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

export function badgeIcon(key: string): LucideIcon {
  return ICONS[key] ?? Trophy;
}

export function badgeTone(color: string) {
  return COLORS[color] ?? COLORS['amber'];
}

export function BadgeChip({
  badge,
  def,
  showName = false,
}: {
  badge: TeamBadge;
  def: BadgeDefinition | undefined;
  showName?: boolean;
}) {
  const title = `${def?.name ?? badge.badge_slug}${badge.season ? ` · ${badge.season}` : ""}${
    badge.note ? ` — ${badge.note}` : def?.description ? ` — ${def.description}` : ""
  }`;

  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase ${showName ? `rounded-md border px-1.5 py-0.5 ${badgeTone(def?.color ?? "amber")}` : ""}`}
    >
      <BadgeMark
        name={def?.name ?? badge.badge_slug}
        tier={def?.tier ?? "common"}
        source={(badge.source === "scores" || badge.source === "predict" || badge.source === "stubs" ? badge.source : "fantasy") as BadgeSource}
        icon={def?.icon}
        size="chip"
      />
      {showName ? (def?.name ?? badge.badge_slug) : null}
      {badge.season ? <span className="num">{String(badge.season).slice(2)}</span> : null}
    </span>
  );
}

/** Small badge chips shown next to a team name. */
export function BadgeRow({
  teamId,
  badges,
  definitions,
  showNames = false,
  max,
  className = "",
}: {
  teamId: string | null | undefined;
  badges: TeamBadge[];
  definitions: BadgeDefinition[];
  showNames?: boolean;
  max?: number;
  className?: string;
}) {
  if (!teamId) return null;
  const defBySlug = new Map(definitions.map((d) => [d.slug, d]));
  const mine = badges
    .filter((b) => b.team_id === teamId)
    .sort(
      (a, b) =>
        (defBySlug.get(a.badge_slug)?.sort_order ?? 99) -
        (defBySlug.get(b.badge_slug)?.sort_order ?? 99),
    );
  if (mine.length === 0) return null;
  const shown = max ? mine.slice(0, max) : mine;

  return (
    <span className={`inline-flex flex-wrap items-center gap-1 ${className}`}>
      {shown.map((b) => (
        <BadgeChip key={b.id} badge={b} def={defBySlug.get(b.badge_slug)} showName={showNames} />
      ))}
      {max && mine.length > max ? (
        <span className="text-[9px] font-bold text-muted-foreground">+{mine.length - max}</span>
      ) : null}
    </span>
  );
}
