import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, Lock } from "lucide-react";

import { markBadgesSeen } from "@/lib/badges.functions";
import { unseenBadgesQuery } from "@/lib/predict-queries";
import { SOURCE_LABEL, tierStyle, type BadgeView } from "@/lib/badges";

/** Small badge medallion. Gets richer the rarer the tier. */
export function BadgeTile({
  name,
  tier,
  size = 64,
  locked = false,
  icon,
}: {
  name: string;
  tier: string;
  size?: number;
  locked?: boolean;
  icon?: string;
}) {
  const s = tierStyle(tier);
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center rounded-xl border-2 ${s.ring} ${
        locked ? "border-border/60 bg-surface-2" : `${s.fill} ${s.glow}`
      }`}
      title={name}
    >
      {locked ? (
        <Lock className="h-5 w-5 text-muted-foreground" />
      ) : (
        <Award className={`h-6 w-6 ${s.text}`} aria-hidden data-icon={icon} />
      )}
    </div>
  );
}

export function BadgeCard({ badge, onPick }: { badge: BadgeView; onPick?: () => void }) {
  const s = tierStyle(badge.tier);
  const earned = Boolean(badge.earnedAt);
  const pct = badge.goal > 1 ? Math.min(100, Math.round((badge.progress / badge.goal) * 100)) : earned ? 100 : 0;

  return (
    <button
      type="button"
      onClick={onPick}
      className="flex w-full items-center gap-3 rounded-xl border border-border/70 bg-surface-2 p-3 text-left"
    >
      <BadgeTile name={badge.name} tier={badge.tier} locked={!earned} size={52} icon={badge.icon} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold">{badge.name}</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {earned ? badge.detail || badge.description : badge.hint || badge.description}
        </p>
        {!earned && badge.goal > 1 && (
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
      <span className={`shrink-0 text-[10px] font-semibold uppercase ${s.text}`}>{s.label}</span>
    </button>
  );
}

/** Three pinned badges shown on a profile. */
export function BadgeShowcase({
  badges,
  empty = "No badges pinned yet.",
}: {
  badges: { slug: string; name: string; tier: string }[];
  empty?: string;
}) {
  if (!badges.length) return <p className="text-[12px] text-muted-foreground">{empty}</p>;
  return (
    <div className="flex gap-2">
      {badges.map((b) => (
        <div key={b.slug} className="flex w-20 flex-col items-center gap-1">
          <BadgeTile name={b.name} tier={b.tier} size={56} />
          <span className="w-full truncate text-center text-[10px] text-muted-foreground">{b.name}</span>
        </div>
      ))}
    </div>
  );
}

/** Full-screen reveal the first time a badge lands. */
export function BadgeReveal() {
  const qc = useQueryClient();
  const { data } = useQuery(unseenBadgesQuery());
  const [idx, setIdx] = useState(0);
  const list = data ?? [];
  const badge = list[idx];

  useEffect(() => {
    setIdx(0);
  }, [data]);

  if (!badge) return null;
  const s = tierStyle(badge.tier);

  const next = async () => {
    if (idx + 1 < list.length) {
      setIdx(idx + 1);
      return;
    }
    await markBadgesSeen({ data: { slugs: list.map((b) => b.slug) } });
    void qc.invalidateQueries({ queryKey: ["badges"] });
  };

  return (
    <div className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-background/98 px-6 text-center">
      <p className={`text-[11px] font-semibold uppercase tracking-widest ${s.text}`}>
        {s.label} · {SOURCE_LABEL[badge.source]}
      </p>
      <div className="my-5">
        <BadgeTile name={badge.name} tier={badge.tier} size={132} />
      </div>
      <h2 className="font-display text-2xl uppercase">{badge.name}</h2>
      <p className="mt-2 max-w-xs text-[13px] text-muted-foreground">{badge.detail || badge.description}</p>
      <button
        type="button"
        onClick={() => void next()}
        className="mt-6 h-11 w-full max-w-xs rounded-md bg-primary text-[14px] font-semibold text-primary-foreground"
      >
        {idx + 1 < list.length ? "Next" : "Nice"}
      </button>
    </div>
  );
}
