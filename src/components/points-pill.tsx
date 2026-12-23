import { useEffect, useRef } from "react";
import type { LevelReward } from "@/lib/points";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Coins, Flame } from "lucide-react";

import { gamesDotQuery } from "@/lib/games/dot";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { claimDaily, myPoints } from "@/lib/points.functions";
import { levelTier, type PointsEvent } from "@/lib/points";
import { celebrate } from "@/components/celebration";
import { LevelBadge } from "@/components/points/level-badge";
import { RewardPreview } from "@/components/points/level-ladder";

export const myPointsQuery = () =>
  queryOptions({ queryKey: ["points", "me"], queryFn: () => myPoints(), staleTime: 30_000 });

function short(n: number) {
  if (n >= 10_000_000) return `${Math.round(n / 1_000_000)}M`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  if (n >= 1_000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

/** One line per level reward for the chat share. */
function rewardLabel(r: LevelReward): string {
  switch (r.type) {
    case "points": return `+${r.amount.toLocaleString()} BB Points`;
    case "packs": return `${r.count} bonus ${r.count === 1 ? "pack" : "packs"}`;
    case "vault": return `${r.count} Vault ${r.count === 1 ? "pack" : "packs"}`;
    case "set_points": return `+${r.amount.toLocaleString()} Set Points`;
    case "savers": return `${r.count} streak ${r.count === 1 ? "saver" : "savers"}`;
    case "perk": return r.text;
    default: return r.name;
  }
}

/** Full-screen level-up: the new crest and everything that level gave you. */
export function celebrateLevel(e: PointsEvent) {
  if (!e.level) return;
  celebrate({
    kicker: "BB Level up",
    title: `Level ${e.level}`,
    sub: levelTier(e.level),
    share: {
      kind: "level",
      path: "/points",
      title: `Reached BB Level ${e.level}`,
      subtitle: levelTier(e.level),
      badge: `Level ${e.level}`,
      rows: (e.rewards ?? []).slice(0, 4).map((r) => ({ label: rewardLabel(r), value: "" })),
    },
    hero: (
      <div className="mx-auto flex w-[280px] flex-col items-center gap-4">
        <LevelBadge level={e.level} size="xl" />
        <div className="w-full space-y-2 rounded-2xl border border-primary/40 bg-background/60 p-3">
          {(e.rewards ?? []).map((r, i) => (
            <div key={i} className="flex min-h-8 items-center justify-center"><RewardPreview reward={r} big /></div>
          ))}
        </div>
      </div>
    ),
  });
}

/** Shows what a sync paid: toasts for points, the full-screen moment for each new level. */
export function announcePoints(events: PointsEvent[]) {
  const levels = events.filter((e) => e.kind === "level");
  const rest = events.filter((e) => e.kind !== "level" && e.amount > 0);
  if (rest.length === 1) toast.success(`+${rest[0]!.amount} BB Points`, { description: rest[0]!.label });
  else if (rest.length > 1) toast.success(`+${rest.reduce((n, e) => n + e.amount, 0)} BB Points`, { description: rest.map((e) => e.label).join(" · ") });
  // Used a saver: worth knowing even though it pays nothing.
  for (const e of events) if (e.kind === "saver") toast.success("Your streak is safe", { description: e.label });
  if (levels.length <= 1) for (const l of levels) celebrateLevel(l);
  else {
    // Several levels at once is one moment, with everything they gave.
    const top = levels.reduce((a, b) => ((b.level ?? 0) > (a.level ?? 0) ? b : a));
    const all = levels.flatMap((l) => l.rewards ?? []);
    const points = all.reduce((n, r) => n + (r.type === "points" ? r.amount : 0), 0);
    const packs = all.reduce((n, r) => n + (r.type === "packs" ? r.count : 0), 0);
    celebrateLevel({ ...top, rewards: [{ type: "points" as const, amount: points }, ...(packs ? [{ type: "packs" as const, count: packs }] : []), ...all.filter((r) => r.type === "item" || r.type === "perk" || r.type === "vault")].slice(0, 7) });
  }
}

/**
 * Daily sync on opening the app: check-in streak, finished challenges and any
 * level rewards waiting. Once per Eastern day per device, plus whenever a
 * level is waiting to be handed out. The server pays each thing only once.
 */
export function useDailyPoints(signedIn: boolean) {
  const qc = useQueryClient();
  const { data } = useQuery({ ...myPointsQuery(), enabled: signedIn });
  const running = useRef(false);
  const pending = Boolean(data?.levelPending);
  const checkedIn = data?.checkedIn;
  useEffect(() => {
    if (!signedIn || running.current) return;
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    const key = `bb-points-daily-${day}`;
    let seen = false;
    try { seen = Boolean(localStorage.getItem(key)); } catch { /* storage unavailable: the server still pays once */ }
    if (seen && !pending && checkedIn !== false) return;
    running.current = true;
    try { localStorage.setItem(key, "1"); } catch { /* fine */ }
    void claimDaily()
      .then((r) => {
        if (r.events.length) {
          announcePoints(r.events);
          void qc.invalidateQueries({ queryKey: ["points"] });
          void qc.invalidateQueries({ queryKey: ["bank"] });
        }
      })
      .catch(() => undefined)
      .finally(() => { running.current = false; });
  }, [signedIn, pending, checkedIn, qc]);
}

/** Older callers (Scores). The pill now runs the daily sync on every screen. */
export function useScoresCheckin(signedIn: boolean) {
  useDailyPoints(signedIn);
}

/** Top-bar chip: your level, balance and streak. Tap to open BB Points. */
export function PointsPill({ className = "", compact = false }: { className?: string; /** Crowded bar: drop the streak on phones (it's still on the BB Points screen). */ compact?: boolean }) {
  const { data } = useQuery(myPointsQuery());
  useDailyPoints(Boolean(data));
  const streak = data?.streak ?? 0;
  // The daily games live behind this chip once Rebuild has their tab: the "today's games are waiting" dot moves here too.
  const moved = useRebuildAccess().allowed;
  const games = useQuery({ ...gamesDotQuery(), enabled: Boolean(data) && moved });
  return (
    <Link
      to="/points"
      aria-label={`BB Points: ${data?.balance ?? 0}${data ? `, Level ${data.level.level}` : ""}${streak ? `, ${streak}-day streak` : ""}`}
      className={`relative flex h-8 shrink-0 items-center gap-1 rounded-full border border-primary/40 bg-surface-2 pl-0.5 pr-1.5 text-[11px] font-bold tabular-nums text-primary ${className}`}
    >
      {data ? <LevelBadge level={data.level.level} size="xs" className="ml-0.5" /> : <Coins className="ml-1 h-3.5 w-3.5" />}
      {data ? short(data.balance) : "–"}
      {streak > 1 && (
        <span className={`flex items-center text-[10px] text-foreground/80 ${compact ? "max-sm:hidden" : ""}`}><Flame className="h-3 w-3 text-primary" />{streak}</span>
      )}
      {data && (data.checkedIn === false || (moved && games.data)) && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-background bg-primary" />}
    </Link>
  );
}
