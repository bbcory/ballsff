import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Swords } from "lucide-react";
import { toast } from "sonner";

import { SectionCard } from "@/components/league/section-card";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery, scheduleQuery, weekInfoQuery } from "@/lib/engine-queries";
import { buildSchedule, saveRivalryMatchups, saveWeekMatchups } from "@/lib/engine.functions";
import { validateRivalryPairs } from "@/lib/rivalry-week";
import { RivalryBanner } from "@/components/league/rivalry-banner";

export const Route = createFileRoute("/_league/schedule")({
  validateSearch: (search: Record<string, unknown>) => ({ rivalry: Number(search["rivalry"]) || undefined }),
  head: () => ({
    meta: [
      { title: "Schedule — BB Sports" },
      { name: "description", content: "Full regular-season fantasy schedule for every team in the league." },
      { property: "og:title", content: "Schedule — BB Sports" },
      { property: "og:description", content: "Full regular-season fantasy schedule for every team in the league." },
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
  const weekInfo = useQuery(weekInfoQuery(activeLeagueId));
  const { rivalry: requestedRivalry } = Route.useSearch();
  const myTeamId = bundle.data?.myTeamId ?? null;
  const rivalry = schedule.data?.rivalry;
  const rivalryWeek = rivalry?.enabled ? rivalry.week : null;
  const [editing, setEditing] = useState(false);
  const [pairs, setPairs] = useState<{ homeTeamId: string; awayTeamId: string }[]>([]);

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
  const scoreMap = new Map((schedule.data?.scores ?? []).map((s) => [`${s.team_id}:${s.week}`, s.actual]));
  const score = (teamId: string, week: number) => scoreMap.get(`${teamId}:${week}`) ?? null;
  const isFinal = (week: number) => weekInfo.data != null && week < weekInfo.data.week;
  const myResults = (schedule.data?.games ?? [])
    .filter((g) => myTeamId && (g.home_team_id === myTeamId || g.away_team_id === myTeamId) && isFinal(g.week))
    .flatMap((g) => {
      const oppId = g.home_team_id === myTeamId ? g.away_team_id : g.home_team_id;
      const mine = score(myTeamId!, g.week);
      const opp = score(oppId, g.week);
      if (mine == null || opp == null) return [];
      return [{ week: g.week, home: g.home_team_id, mine, opp, oppName: teams.get(oppId) ?? "—", res: mine > opp ? "W" : mine < opp ? "L" : "T" }];
    })
    .sort((a, b) => b.week - a.week);

  useEffect(() => {
    if (!rivalryWeek || !schedule.data) return;
    const current = schedule.data.games.filter((game) => game.week === rivalryWeek).map((game) => ({ homeTeamId: game.home_team_id, awayTeamId: game.away_team_id }));
    setPairs(current.length ? current : Array.from({ length: Math.floor(schedule.data.teams.length / 2) }, (_, index) => ({
      homeTeamId: schedule.data?.teams[index * 2]?.id ?? "",
      awayTeamId: schedule.data?.teams[index * 2 + 1]?.id ?? "",
    })));
    if (requestedRivalry === rivalryWeek) setEditing(true);
  }, [rivalryWeek, requestedRivalry, schedule.data]);

  const saveRivalry = useMutation({
    mutationFn: async () => {
      if (!activeLeagueId || !rivalryWeek) throw new Error("Rivalry Week is not enabled.");
      const validation = validateRivalryPairs(schedule.data?.teams.map((team) => team.id) ?? [], pairs);
      if (validation) throw new Error(validation);
      return saveRivalryMatchups({ data: { leagueId: activeLeagueId, week: rivalryWeek, pairs } });
    },
    onSuccess: () => {
      toast.success("Rivalry matchups saved.");
      setEditing(false);
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const [editWeek, setEditWeek] = useState<number | null>(null);
  const [weekPairs, setWeekPairs] = useState<{ homeTeamId: string; awayTeamId: string }[]>([]);
  const canEditWeek = (w: number) => isCommish && weekInfo.data != null && w >= weekInfo.data.week;
  const openWeekEditor = (w: number) => {
    if (editWeek === w) return setEditWeek(null);
    const current = (schedule.data?.games ?? []).filter((g) => g.week === w).map((g) => ({ homeTeamId: g.home_team_id, awayTeamId: g.away_team_id }));
    setWeekPairs(current.length ? current : Array.from({ length: Math.floor((schedule.data?.teams.length ?? 0) / 2) }, () => ({ homeTeamId: "", awayTeamId: "" })));
    setEditWeek(w);
  };
  const saveWeek = useMutation({
    mutationFn: async () => {
      if (!activeLeagueId || editWeek == null) throw new Error("Pick a week.");
      const validation = validateRivalryPairs(schedule.data?.teams.map((team) => team.id) ?? [], weekPairs);
      if (validation) throw new Error(validation);
      return saveWeekMatchups({ data: { leagueId: activeLeagueId, week: editWeek, pairs: weekPairs } });
    },
    onSuccess: () => {
      toast.success(`Week ${editWeek} matchups saved.`);
      setEditWeek(null);
      void qc.invalidateQueries({ queryKey: ["engine"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rivalryLocked = rivalryWeek != null && weekInfo.data != null && rivalryWeek <= weekInfo.data.week;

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
      {rivalry?.enabled && rivalryWeek && (
        <div className="mb-3 space-y-2">
          <RivalryBanner name={rivalry.name} />
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2/60 px-3 py-2">
            <div>
              <p className="text-xs font-semibold">Week {rivalryWeek}</p>
              <p className="text-[11px] text-muted-foreground">{rivalryLocked ? "Matchups are locked." : "Pair every team with its rival."}</p>
            </div>
            {isCommish && !rivalryLocked && (
              <Button size="sm" variant="outline" onClick={() => setEditing((value) => !value)}>
                <Swords /> {editing ? "Close" : "Edit"}
              </Button>
            )}
          </div>
          {isCommish && editing && !rivalryLocked && (
            <div className="space-y-2 rounded-lg border border-warning/35 bg-warning/5 p-3">
              {pairs.map((pair, index) => (
                <div key={index} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <select aria-label={`Rivalry ${index + 1} home team`} className="h-10 min-w-0 rounded-md border border-border bg-surface-2 px-2 text-sm" value={pair.homeTeamId} onChange={(event) => setPairs((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, homeTeamId: event.target.value } : item))}>
                    <option value="">Team</option>
                    {(schedule.data?.teams ?? []).map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                  </select>
                  <span className="text-[10px] font-bold uppercase text-warning">vs</span>
                  <select aria-label={`Rivalry ${index + 1} away team`} className="h-10 min-w-0 rounded-md border border-border bg-surface-2 px-2 text-sm" value={pair.awayTeamId} onChange={(event) => setPairs((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, awayTeamId: event.target.value } : item))}>
                    <option value="">Team</option>
                    {(schedule.data?.teams ?? []).map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                  </select>
                </div>
              ))}
              <Button className="w-full" onClick={() => saveRivalry.mutate()} disabled={saveRivalry.isPending}>
                {saveRivalry.isPending ? "Saving…" : "Save every rivalry matchup"}
              </Button>
            </div>
          )}
        </div>
      )}
      {weeks.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No schedule yet.{isCommish ? " Tap Build to create one." : " The commissioner has not built one."}
        </p>
      )}
      {myResults.length > 0 && (
        <div className="mb-3 rounded-lg border border-border bg-surface-2/60 p-2">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">My results by week</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {myResults.map((r) => (
              <Link key={r.week} to="/scores/$week/$home" params={{ week: String(r.week), home: r.home }}
                className={`shrink-0 rounded-md border px-2 py-1 text-center text-[11px] ${r.res === "W" ? "border-primary/50 bg-primary/10" : r.res === "L" ? "border-destructive/40 bg-destructive/10" : "border-border"}`}>
                <div className="font-semibold">W{r.week} · {r.res}</div>
                <div className="tabular-nums text-muted-foreground">{r.mine.toFixed(1)}–{r.opp.toFixed(1)}</div>
                <div className="max-w-[80px] truncate text-muted-foreground">vs {r.oppName}</div>
              </Link>
            ))}
          </div>
        </div>
      )}
      <div className="space-y-3">
        {weeks.map((w) => (
          <div key={w}>
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Week {w}</p>
              <div className="flex items-center gap-2">
                {rivalryWeek === w && <RivalryBanner name={rivalry?.name} compact />}
                {canEditWeek(w) && (
                  <button type="button" className="text-[11px] font-semibold text-primary" onClick={() => openWeekEditor(w)}>
                    {editWeek === w ? "Close" : "Edit matchups"}
                  </button>
                )}
              </div>
            </div>
            {editWeek === w && (
              <div className="mb-2 space-y-2 rounded-lg border border-primary/35 bg-primary/5 p-3">
                {weekPairs.map((pair, index) => (
                  <div key={index} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <select aria-label={`Matchup ${index + 1} away team`} className="h-10 min-w-0 rounded-md border border-border bg-surface-2 px-2 text-sm" value={pair.awayTeamId} onChange={(event) => setWeekPairs((current) => current.map((item, i) => i === index ? { ...item, awayTeamId: event.target.value } : item))}>
                      <option value="">Team</option>
                      {(schedule.data?.teams ?? []).map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">at</span>
                    <select aria-label={`Matchup ${index + 1} home team`} className="h-10 min-w-0 rounded-md border border-border bg-surface-2 px-2 text-sm" value={pair.homeTeamId} onChange={(event) => setWeekPairs((current) => current.map((item, i) => i === index ? { ...item, homeTeamId: event.target.value } : item))}>
                      <option value="">Team</option>
                      {(schedule.data?.teams ?? []).map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                  </div>
                ))}
                <Button className="w-full" onClick={() => saveWeek.mutate()} disabled={saveWeek.isPending}>
                  {saveWeek.isPending ? "Saving…" : `Save week ${w} matchups`}
                </Button>
              </div>
            )}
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
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      {isFinal(g.week) && score(g.away_team_id, g.week) != null && score(g.home_team_id, g.week) != null
                        ? `${score(g.away_team_id, g.week)!.toFixed(1)} – ${score(g.home_team_id, g.week)!.toFixed(1)}`
                        : "at"}
                    </span>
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
