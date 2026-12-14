/**
 * Commissioner → Lineups (football): every team's lineup this week on one screen.
 * One button sets the best lineup for every team nobody has set; each team has its own
 * "Best lineup" and "Edit" (opens My Team for that team in commissioner edit mode).
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ChevronDown, Eye, Loader2, Pencil, UserX, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { askConfirm } from "@/components/confirm-host";
import { commishSetBestLineups, getCommishLineups, getLineupLog, getLineupWatch } from "@/lib/engine.functions";
import { useEffect, useState } from "react";
import { useActiveLeague } from "@/lib/active-league";
import { invalidateLineup } from "@/lib/engine-queries";

const STATUS = {
  manager: { label: "Set by manager", cls: "text-success" },
  commissioner: { label: "Set by commissioner", cls: "text-primary" },
  untouched: { label: "Not set this week", cls: "text-warning" },
} as const;

export function CommishLineupsPanel() {
  const { activeLeagueId: leagueId } = useActiveLeague();
  const qc = useQueryClient();
  const key = ["engine", "commish-lineups", leagueId] as const;
  // An older copy shows instantly while the server rebuilds it; ask again shortly for the new one.
  const q = useQuery({
    queryKey: key,
    queryFn: () => getCommishLineups({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
    // A run in progress is checked every 1.5 s; an older copy being rebuilt every 5 s.
    refetchInterval: (query) => {
      const d = query.state.data as { rebuilding?: boolean; job?: { state: string } | null } | undefined;
      return d?.job?.state === "running" ? 1_500 : d?.rebuilding ? 5_000 : false;
    },
  });
  // The run happens on the server. This only starts it; the board says when it's done, so
  // leaving this screen (or the app) and coming back picks the result up.
  const run = useMutation({
    mutationFn: (input: { teamIds?: string[]; untouched?: boolean }) => commishSetBestLineups({ data: { leagueId: leagueId!, ...input } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
    onError: (e: Error) => toast.error(e.message),
  });
  const job = q.data && !q.data.unsupported ? q.data.job ?? null : null;
  const running = run.isPending || job?.state === "running";
  // Say what a finished run did, once per run on this device.
  useEffect(() => {
    if (!job || job.state === "running" || !leagueId) return;
    const seenKey = `bb-commish-job:${leagueId}`;
    try { if (localStorage.getItem(seenKey) === job.id) return; localStorage.setItem(seenKey, job.id); } catch { /* storage off: may repeat */ }
    if (job.state === "failed") { toast.error(job.error ?? "That run didn't finish."); return; }
    const done = job.results.filter((x) => x.changed > 0);
    const failed = job.results.filter((x) => x.error);
    if (done.length) toast.success(done.length === 1 ? `${done[0]!.name}: best lineup set (+${done[0]!.gain} pts)` : `Best lineup set for ${done.length} teams.`);
    else if (!failed.length) toast.message("Those lineups were already the best they can be.");
    for (const f of failed.slice(0, 3)) toast.error(`${f.name}: ${f.error}`);
    void invalidateLineup(qc, leagueId);
  }, [job, leagueId, qc]);

  if (!leagueId) return null;
  if (q.isLoading) return <div className="panel flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading every lineup…</div>;
  if (q.data?.unsupported) return <div className="panel p-5 text-sm text-muted-foreground">Lineup tools are football only for now. In this league, edit a team from My Team → Commissioner tools.</div>;
  const data = q.data;
  if (!data) return <div className="panel p-5 text-sm text-muted-foreground">Couldn't load lineups. Pull down to try again.</div>;
  const untouched = data.rows.filter((r) => r.status === "untouched");
  const fixable = untouched.filter((r) => r.changes > 0 && r.lineupStatus === "open");

  async function setAllUntouched() {
    const ok = await askConfirm({
      title: `Set best lineups for ${untouched.length} team${untouched.length === 1 ? "" : "s"}?`,
      description: "Only teams nobody has set this week. Players whose games started and anyone on IR stay where they are. Managers can still change their lineup afterwards.",
      confirmLabel: "Set best lineups",
    });
    if (ok) run.mutate({ untouched: true });
  }

  return (
    <div className="space-y-3">
      <section className="panel space-y-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Week {data.week}</p>
            <h2 className="font-display text-xl">Lineups</h2>
            <p className="text-xs text-muted-foreground">
              {data.tracked
                ? `${untouched.length} of ${data.rows.length} teams haven't set a lineup this week${fixable.length ? `; ${fixable.length} would improve with the best lineup` : ""}.`
                : "Apply migration 0267 so the app can tell who has set their lineup. You can still set any team's best lineup below."}
            </p>
          </div>
        </div>
        <Button className="w-full" disabled={!data.tracked || !untouched.length || running} onClick={() => void setAllUntouched()}>
          {running ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Wand2 className="mr-1.5 h-4 w-4" />}
          {running ? "Setting lineups…" : "Set best lineup for everyone who hasn't"}
        </Button>
        {running && <p className="text-center text-[11px] text-muted-foreground">This keeps going if you leave the screen.</p>}
      </section>

      <div className="panel divide-y divide-border/60 overflow-hidden">
        {data.rows.map((r) => {
          const st = STATUS[r.status];
          const gain = Math.round((r.best - r.projected) * 10) / 10;
          return (
            <div key={r.teamId} className="space-y-1.5 px-3 py-3">
              <div className="flex items-center gap-2.5">
                {r.logoUrl ? <img loading="lazy" decoding="async" src={r.logoUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-2 text-[10px] font-bold">{r.name.slice(0, 2).toUpperCase()}</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{r.name}</p>
                  <p className={`flex items-center gap-1 text-[11px] font-semibold ${data.tracked ? st.cls : "text-muted-foreground"}`}>
                    {!r.hasManager ? <><UserX className="h-3 w-3" /> No manager</> : data.tracked ? (r.status === "untouched" ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />) : null}
                    {r.hasManager && data.tracked ? st.label : null}
                    {r.lineupStatus !== "open" ? <span className="text-muted-foreground"> · locked</span> : null}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="num text-sm font-bold">{r.projected.toFixed(1)}</p>
                  <p className={`num text-[10px] ${gain > 0.05 ? "font-semibold text-success" : "text-muted-foreground"}`}>{gain > 0.05 ? `best ${r.best.toFixed(1)} (+${gain})` : "already best"}</p>
                </div>
              </div>
              {(r.emptyStarters > 0 || r.problems.length > 0) && (
                <p className="text-[11px] text-warning">
                  {r.emptyStarters > 0 ? `${r.emptyStarters} empty starting spot${r.emptyStarters === 1 ? "" : "s"}` : ""}
                  {r.emptyStarters > 0 && r.problems.length ? " · " : ""}
                  {r.problems.length ? `Starting: ${r.problems.join(", ")}` : ""}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant="outline" className="h-8 text-xs" disabled={running || r.lineupStatus !== "open" || gain <= 0.05} onClick={() => run.mutate({ teamIds: [r.teamId] })}>
                  <Wand2 className="mr-1 h-3.5 w-3.5" /> Best lineup
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs" asChild>
                  <Link to="/roster" search={{ team: r.teamId, edit: 1 } as never}><Pencil className="mr-1 h-3.5 w-3.5" /> Edit lineup</Link>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      <LineupChanges leagueId={leagueId} week={data.week} />
      <LineupWatch leagueId={leagueId} />
      <p className="px-1 text-[10px] text-muted-foreground">"Best lineup" uses the same rules as the button on My Team: highest projections start, players who are out, doubtful or on bye sit, and anyone whose game started or who's on IR stays put. It doesn't count as the manager setting the lineup.</p>
    </div>
  );
}

/**
 * Lineup watch: every week a team started someone who didn't play, left a spot
 * empty, or had nobody at a position. Those weeks already can't help a team's
 * rookie draft spot (rookie-order.ts); this shows the commissioner who it is.
 */
function LineupWatch({ leagueId }: { leagueId: string }) {
  const q = useQuery({ queryKey: ["engine", "lineup-watch", leagueId], queryFn: () => getLineupWatch({ data: { leagueId } }), staleTime: 5 * 60_000 });
  const [open, setOpen] = useState<string | null>(null);
  if (q.isLoading) return null;
  const rows = q.data?.rows ?? [];
  return (
    <section className="panel overflow-hidden">
      <div className="space-y-1 p-4 pb-2">
        <p className="flex items-center gap-1.5 text-sm font-bold"><Eye className="h-4 w-4 text-primary" /> Lineup watch</p>
        <p className="text-[11px] text-muted-foreground">
          Weeks this season a team started a player who didn't play, left a starting spot empty, or had nobody at a position. In dynasty leagues these weeks can't move a team up the rookie draft order: they count at the team's best possible score, and a missing position counts as a waiver-level player.
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 pb-4 text-[12px] text-muted-foreground">Nothing to flag. Every team has started players who played.</p>
      ) : (
        <div className="divide-y divide-border/60 border-t border-border/60">
          {rows.map((r) => (
            <div key={r.teamId}>
              <button type="button" onClick={() => setOpen(open === r.teamId ? null : r.teamId)} className="flex w-full items-center gap-2 px-4 py-2.5 text-left active:bg-surface-2">
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{r.name}</span>
                <span className="shrink-0 text-[11px] font-semibold text-warning">{r.lines.length} flag{r.lines.length === 1 ? "" : "s"} · {r.shortWeeks} week{r.shortWeeks === 1 ? "" : "s"}</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open === r.teamId ? "rotate-180" : ""}`} />
              </button>
              {open === r.teamId ? (
                <ul className="space-y-1 px-4 pb-3">
                  {r.lines.map((l, i) => (
                    <li key={i} className="flex gap-2 text-[12px]">
                      <span className="num w-12 shrink-0 font-bold text-muted-foreground">Wk {l.week}</span>
                      <span className="min-w-0 flex-1">{l.text}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const SOURCE_CLS: Record<string, string> = { manager: "text-success", baller: "text-success", commissioner: "text-primary", best: "text-primary", espn: "text-warning", auto: "text-muted-foreground" };
const logTime = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
/**
 * Every lineup change in the league: who moved whom, when, and how (a manager, a
 * commissioner edit, the best-lineup button, the ESPN sync, or an automatic fill).
 * Commissioners and the site admin only. Starts with this week; any team, any week.
 */
function LineupChanges({ leagueId, week }: { leagueId: string; week: number }) {
  const [teamId, setTeamId] = useState<string | undefined>(undefined);
  const [allWeeks, setAllWeeks] = useState(false);
  const q = useQuery({
    queryKey: ["engine", "lineup-log", leagueId, allWeeks ? "all" : week, teamId ?? "all"],
    queryFn: () => getLineupLog({ data: { leagueId, week: allWeeks ? undefined : week, teamId } }),
    staleTime: 20_000,
  });
  const chip = (on: boolean) => `h-8 shrink-0 rounded-full border px-3 text-xs font-bold ${on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`;
  const rows = q.data?.rows ?? [];
  return (
    <section className="panel space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl">Lineup changes</h2>
          <p className="text-xs text-muted-foreground">Every time a lineup changed: who did it, when, and which players moved. Only commissioners see this.</p>
        </div>
        <Button variant="outline" size="sm" disabled={q.isFetching} onClick={() => void q.refetch()}>{q.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refresh"}</Button>
      </div>
      <div className="flex gap-1.5">
        <button type="button" className={chip(!allWeeks)} onClick={() => setAllWeeks(false)}>Week {week}</button>
        <button type="button" className={chip(allWeeks)} onClick={() => setAllWeeks(true)}>All weeks</button>
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1" data-no-pull>
        <button type="button" className={chip(!teamId)} onClick={() => setTeamId(undefined)}>Every team</button>
        {(q.data?.teams ?? []).map((t) => <button key={t.id} type="button" className={chip(teamId === t.id)} onClick={() => setTeamId(t.id)}>{t.name}</button>)}
      </div>
      {q.isLoading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading changes…</p>}
      {q.error && <p className="text-sm text-destructive">{(q.error as Error).message}</p>}
      {!q.isLoading && !q.error && rows.length === 0 && <p className="text-sm text-muted-foreground">No changes recorded {allWeeks ? "yet" : `for week ${week} yet`}. Changes are recorded from Dec 4, 2026 on; anything before that isn't here.</p>}
      <div className="divide-y divide-border/60">
        {rows.map((r, i) => (
          <div key={`${r.at}-${r.teamId}-${i}`} className="py-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="min-w-0 truncate text-sm font-bold">{r.team}{allWeeks ? <span className="font-normal text-muted-foreground"> · week {r.week}</span> : null}</p>
              <p className="num shrink-0 text-[11px] text-muted-foreground">{logTime(r.at)}</p>
            </div>
            <p className={`text-[11px] font-bold ${SOURCE_CLS[r.source] ?? "text-muted-foreground"}`}>{r.who} · {r.label}</p>
            <ul className="mt-1 space-y-0.5 text-[13px] leading-snug">{r.lines.map((l) => <li key={l}>{l}</li>)}</ul>
          </div>
        ))}
      </div>
      {rows.length >= 300 && <p className="text-[11px] text-muted-foreground">Showing the newest 300. Pick a team or a week to narrow it.</p>}
    </section>
  );
}

