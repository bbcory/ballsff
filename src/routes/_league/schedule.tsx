import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";

import { SectionCard } from "@/components/league/section-card";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, scheduleQuery } from "@/lib/engine-queries";
import { buildSchedule } from "@/lib/engine.functions";

export const Route = createFileRoute("/_league/schedule")({
  head: () => ({
    meta: [
      { title: "Schedule — BB Fantasy" },
      { name: "description", content: "Full regular-season fantasy football schedule for every team in the league." },
      { property: "og:title", content: "Schedule — BB Fantasy" },
      { property: "og:description", content: "Full regular-season fantasy football schedule for every team in the league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SchedulePage,
});

function SchedulePage() {
  const { activeLeagueId, isCommish } = useActiveLeague();
  const qc = useQueryClient();
  const schedule = useQuery(scheduleQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const myTeamId = bundle.data?.myTeamId ?? null;

  const build = useMutation({
    mutationFn: () => buildSchedule({ data: { leagueId: activeLeagueId! } }),
    onSuccess: (r) => {
      toast.success(`Schedule built: ${r.games} games over ${r.weeks} weeks.`);
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const teams = new Map((schedule.data?.teams ?? []).map((t) => [t.id, t.name]));
  const weeks = [...new Set((schedule.data?.games ?? []).map((g) => g.week))].sort((a, b) => a - b);

  return (
    <SectionCard
      title="Schedule"
      eyebrow="Regular season"
      icon={CalendarDays}
      weight="hero"
      action={
        isCommish ? (
          <Button size="sm" variant="secondary" onClick={() => build.mutate()} disabled={build.isPending}>
            {build.isPending ? "Building…" : weeks.length ? "Rebuild" : "Build"}
          </Button>
        ) : null
      }
    >
      {weeks.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No schedule yet.{isCommish ? " Tap Build to create one." : " The commissioner has not built one."}
        </p>
      )}
      <div className="space-y-3">
        {weeks.map((w) => (
          <div key={w}>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Week {w}</p>
            <div className="space-y-1">
              {(schedule.data?.games ?? [])
                .filter((g) => g.week === w)
                .map((g) => (
                  <Link
                    key={g.id}
                    to="/scores/$week/$home"
                    params={{ week: String(g.week), home: g.home_team_id }}
                    className={`flex items-center justify-between gap-2 rounded-lg border border-border px-2.5 py-1.5 text-sm ${
                      g.home_team_id === myTeamId || g.away_team_id === myTeamId ? "bg-primary/10" : "bg-surface-2/60"
                    }`}
                  >
                    <span className="min-w-0 truncate">{teams.get(g.away_team_id) ?? "—"}</span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">at</span>
                    <span className="min-w-0 truncate text-right">{teams.get(g.home_team_id) ?? "—"}</span>
                  </Link>
                ))}
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
