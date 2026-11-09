import { useCallback, useEffect, useRef, useState, type ElementType } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  Check,
  MapPin,
  Ticket,
  Globe,
  Calendar,
  BarChart3,
  Crown,
  Flame,
  Lock,
  Medal,
  Radio,
  Shield,
  Star,
  Target,
  Trophy,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { markBadgesSeen } from "@/lib/badges.functions";
import { unseenBadgesQuery } from "@/lib/predict-queries";
import {
  SOURCE_LABEL,
  sourceShapeClass,
  tierStyle,
  type BadgeSource,
  type BadgeView,
} from "@/lib/badges";
import { celebrate } from "@/components/celebration";
import { useDesignMode } from "@/components/design-mode";

const ICONS: Record<string, ElementType> = {
  award: Award,
  chart: BarChart3,
  crown: Crown,
  flame: Flame,
  medal: Medal,
  radio: Radio,
  shield: Shield,
  star: Star,
  target: Target,
  trophy: Trophy,
  zap: Zap,
  ticket: Ticket,
  map: MapPin,
  "map-pin": MapPin,
  globe: Globe,
  calendar: Calendar,
};

const SIZE = {
  chip: "h-7 w-7",
  small: "h-12 w-12",
  medium: "h-16 w-16",
  large: "h-24 w-24",
  reveal: "h-36 w-36",
} as const;

export function BadgeMark({
  name,
  tier,
  source,
  size = "medium",
  locked = false,
  icon,
  className = "",
}: {
  name: string;
  tier: string;
  source: BadgeSource;
  size?: keyof typeof SIZE;
  locked?: boolean;
  icon?: string | undefined;
  className?: string;
}) {
  const style = tierStyle(tier);
  const Icon = ICONS[icon ?? ""] ?? (source === "stubs" ? Ticket : source === "fantasy" ? Shield : source === "scores" ? Radio : Target);
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center p-[2px] ${SIZE[size]} ${sourceShapeClass(source)} ${
        locked ? "bg-border text-muted-foreground" : `badge-mark-shell ${style.ring} ${style.glow} ${style.text}`
      } ${className}`}
      title={`${name} · ${SOURCE_LABEL[source]} · ${style.label}`}
      aria-label={`${name}, ${SOURCE_LABEL[source]} ${style.label} badge${locked ? ", locked" : ""}`}
    >
      <span className={`relative flex h-full w-full items-center justify-center ${sourceShapeClass(source)} ${locked ? "bg-surface-2" : `badge-mark-face ${style.fill}`}`}>
        <span className={`absolute inset-[12%] border border-current/20 ${sourceShapeClass(source)}`} aria-hidden />
        <Icon className={`relative ${size === "reveal" ? "!h-14 !w-14" : size === "large" ? "!h-9 !w-9" : size === "chip" ? "!h-3.5 !w-3.5" : "!h-6 !w-6"}`} strokeWidth={1.6} aria-hidden />
      </span>
    </span>
  );
}

export function BadgeCard({ badge, onPick, selecting = false, selected = false, selectionFull = false }: { badge: BadgeView; onPick?: () => void; selecting?: boolean; selected?: boolean; selectionFull?: boolean }) {
  const style = tierStyle(badge.tier);
  const earned = Boolean(badge.earnedAt);
  const pct = badge.goal > 1 ? Math.min(100, Math.round((badge.progress / badge.goal) * 100)) : earned ? 100 : 0;
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onPick}
      disabled={selecting && (!earned || (selectionFull && !selected))}
      aria-pressed={selecting ? selected : undefined}
      className={`h-auto min-h-[6rem] w-full justify-start gap-3 whitespace-normal rounded-lg border p-3 text-left disabled:opacity-100 ${style.text} ${earned ? "badge-card-owned" : "border-dashed border-border bg-surface/40"} ${selected ? "ring-2 ring-primary" : ""}`}
    >
      <BadgeMark name={badge.name} tier={badge.tier} source={badge.source} locked={!earned} size="small" icon={badge.icon} />
      <span className="min-w-0 flex-1">
        <span className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9px] font-bold uppercase">
          <span className={earned ? "text-success" : "text-muted-foreground"}>{earned ? <Check className="mr-1 inline !h-3 !w-3" /> : <Lock className="mr-1 inline !h-3 !w-3" />}{selected ? "Equipped" : earned ? "Owned" : "Locked"}</span>
          <span className={style.text}>{style.label}</span>
          <span className="text-muted-foreground">{SOURCE_LABEL[badge.source]}</span>
        </span>
        <span className="block text-[13px] font-semibold leading-snug text-foreground">{badge.name}</span>
        <span className="mt-0.5 block text-[11px] font-normal leading-snug text-muted-foreground">
          {earned ? badge.detail || badge.description : badge.hint || badge.description}
        </span>
        {!earned && badge.goal > 1 ? (
          <span className="mt-2 flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface">
              <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </span>
            <span className="num text-[9px] text-muted-foreground">{badge.progress}/{badge.goal}</span>
          </span>
        ) : null}
      </span>
      {selecting && earned ? <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${selected ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{selected && <Check className="!h-3 !w-3" />}</span> : null}
    </Button>
  );
}

export type ShowcaseBadge = Pick<BadgeView, "slug" | "name" | "tier" | "source"> & Partial<Pick<BadgeView, "icon">>;

export function BadgeShowcase({ badges, empty = "No badges pinned yet." }: { badges: ShowcaseBadge[]; empty?: string }) {
  if (!badges.length) return <p className="text-[12px] text-muted-foreground">{empty}</p>;
  return (
    <div className="grid grid-cols-3 gap-2">
      {badges.map((badge) => (
        <div key={badge.slug} className="flex min-w-0 flex-col items-center gap-1.5 rounded-lg bg-surface/60 px-1 py-2">
          <BadgeMark name={badge.name} tier={badge.tier} source={badge.source} size="medium" icon={badge.icon} />
          <span className="w-full text-center text-[10px] font-semibold leading-tight">{badge.name}</span>
          <span className={`text-[8px] font-semibold uppercase ${tierStyle(badge.tier).text}`}>{tierStyle(badge.tier).label} · {SOURCE_LABEL[badge.source]}</span>
        </div>
      ))}
    </div>
  );
}

const BADGE_TOAST_MS = 6500;

export function BadgeReveal() {
  const queryClient = useQueryClient();
  const { data } = useQuery(unseenBadgesQuery());
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const list = data ?? [];
  const badge = list[index];

  useEffect(() => {
    setIndex(0);
    setLeaving(false);
  }, [data]);

  const advance = useCallback(() => {
    if (!badge || leaving) return;
    if (index + 1 < list.length) {
      setLeaving(true);
      window.setTimeout(() => {
        setIndex((i) => i + 1);
        setLeaving(false);
      }, 180);
      return;
    }
    setLeaving(true);
    window.setTimeout(async () => {
      await markBadgesSeen({ data: { slugs: list.map((item) => item.slug) } });
      void queryClient.invalidateQueries({ queryKey: ["badges"] });
    }, 180);
  }, [badge, leaving, index, list, queryClient]);

  const premium = useDesignMode() === "premium";
  // Premium: a full-screen moment with Save; the slug guards against repeats.
  const shownFor = useRef<string | null>(null);
  useEffect(() => {
    if (!premium || !badge || shownFor.current === badge.slug) return;
    shownFor.current = badge.slug;
    const style = tierStyle(badge.tier);
    celebrate({
      kicker: `${style.label} badge`,
      title: badge.name,
      sub: `${SOURCE_LABEL[badge.source]} · ${badge.detail || badge.description}`,
      hero: <div className="flex justify-center"><BadgeMark name={badge.name} tier={badge.tier} source={badge.source} size="reveal" /></div>,
      onClose: advance,
      share: {
        kind: "badge",
        path: "/badges",
        kicker: `${style.label} badge`,
        title: badge.name,
        subtitle: `${SOURCE_LABEL[badge.source]} · ${badge.detail || badge.description}`,
        badge: style.label,
      },
    });
  }, [premium, badge, advance]);

  // Auto-dismiss: a new achievement shows briefly, then gets out of the way.
  useEffect(() => {
    if (!badge || premium) return;
    const t = window.setTimeout(advance, BADGE_TOAST_MS);
    return () => window.clearTimeout(t);
  }, [badge, advance, premium]);

  if (!badge || premium) return null;
  const style = tierStyle(badge.tier);
  const more = index + 1 < list.length;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[95] flex justify-center px-3"
      style={{ top: "calc(var(--safe-top, 0px) + 10px)" }}
    >
      <div
        className={`pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-border/70 bg-surface-2/95 p-2.5 shadow-lg backdrop-blur ${
          leaving ? "animate-[badgeToastOut_.18s_ease-in_forwards]" : "animate-[badgeToastIn_.25s_ease-out]"
        }`}
      >
        <BadgeMark name={badge.name} tier={badge.tier} source={badge.source} size="small" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-foreground">{badge.name}</span>
            <span className={`shrink-0 text-[9px] font-semibold uppercase ${style.text}`}>{style.label}</span>
          </p>
          <p className="truncate text-[11px] font-normal text-muted-foreground">
            {SOURCE_LABEL[badge.source]} · {badge.detail || badge.description}
          </p>
        </div>
        <Button type="button" size="sm" className="h-8 shrink-0 px-3 text-[12px]" onClick={advance}>
          {more ? "Next" : "Nice"}
        </Button>
      </div>
    </div>
  );
}