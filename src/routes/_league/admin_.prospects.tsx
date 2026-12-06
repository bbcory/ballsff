import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { AdminShell, timeAgo } from "@/components/admin/admin-shell";
import { LoadingLine } from "@/components/loading";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { pastChartingQuery, prospectCoverageQuery, prospectsLiveQuery, runProspectStep, setProspectsLive, type Step } from "@/lib/prospects.functions";

export const Route = createFileRoute("/_league/admin_/prospects")({
  head: () => ({
    meta: [
      { title: "Prospect data — BB Sports Admin" },
      { name: "description", content: "How complete the Rookie Research Center's prospect data is." },
      { property: "og:title", content: "Prospect data — BB Sports Admin" },
      { property: "og:description", content: "How complete the Rookie Research Center's prospect data is." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProspectDataPage,
});

const SPORT: Record<string, string> = { nfl: "NFL", nba: "NBA", nhl: "NHL", mlb: "MLB" };
const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "0%");

/** One count with a bar, so a gap is visible at a glance. */
function Fill({ label, n, of, note }: { label: string; n: number; of: number; note?: string | undefined }) {
  const share = of ? n / of : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold">{label}</span>
        <span className="num text-muted-foreground">{n} of {of} · {pct(n, of)}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${share >= 0.85 ? "bg-success" : share >= 0.4 ? "bg-warning" : "bg-destructive"}`} style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
      {note && <p className="mt-0.5 text-[11px] text-muted-foreground">{note}</p>}
    </div>
  );
}

function ProspectDataPage() {
  const { ready, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ ...prospectCoverageQuery, enabled: ready && isSiteAdmin });
  const [said, setSaid] = useState<string | null>(null);
  const run = useMutation({
    mutationFn: (step: Step) => runProspectStep({ data: { step } }),
    onSuccess: (r) => { setSaid(r.message); void qc.invalidateQueries({ queryKey: prospectCoverageQuery.queryKey }); void qc.invalidateQueries({ queryKey: pastChartingQuery.queryKey }); },
    onError: (e: Error) => setSaid(e.message),
  });
  const pastQ = useQuery({ ...pastChartingQuery, enabled: ready && isSiteAdmin });
  const liveQ = useQuery(prospectsLiveQuery);
  const flip = useMutation({
    mutationFn: (live: boolean) => setProspectsLive({ data: { live } }),
    onSuccess: (r) => { qc.setQueryData(prospectsLiveQuery.queryKey, r); setSaid(r.live ? "Prospects is open to everyone." : "Prospects is closed. Only you can see it."); },
    onError: (e: Error) => setSaid(e.message),
  });
  const d = q.data;
  return (
    <AdminShell title="Prospect data" description="The data behind Prospects: what is stored for each draft class, the steps that fill it, and the switch that opens or closes it.">
      {q.isLoading && <LoadingLine>Checking the prospect data…</LoadingLine>}
      {q.error && <p className="panel p-3 text-sm text-destructive">{(q.error as Error).message}</p>}
      {d && !d.ready && (
        <div className="panel p-4 text-sm">
          <p className="font-bold">The database update isn't applied yet</p>
          <p className="mt-1 text-muted-foreground">Publish in Lovable and apply update 0289. This page fills in after that.</p>
        </div>
      )}
      {d?.ready && (
        <>
          <Link to={"/prospects" as never} className="panel flex items-center justify-between p-3 text-sm font-bold">
            <span>Open Prospects <span className="font-normal text-muted-foreground">({liveQ.data?.live === false ? "closed: only you can see it" : "NFL is open to everyone"})</span></span>
            <span className="text-primary">Open</span>
          </Link>
          <section className="panel flex items-center justify-between gap-3 p-3">
            <span className="min-w-0 text-sm"><span className="block font-bold">{liveQ.data?.live === false ? "Closed" : "Open to everyone"}</span><span className="block text-[11px] text-muted-foreground">NFL only. The other sports stay with you until their classes have data. Signed-out visitors can read; watchlists and boards need an account.</span></span>
            <Button variant="outline" disabled={flip.isPending || !liveQ.data} onClick={() => flip.mutate(liveQ.data?.live === false)}>{liveQ.data?.live === false ? "Open it" : "Close it"}</Button>
          </section>
          <section className="panel space-y-2 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Run now</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate("daily")}>Sync boards and ranks</Button>
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate("enrich")}>Read 12 college pages</Button>
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate("reload")}>Reload charting (3 weeks)</Button>
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate("pool")}>Widen the NFL pool</Button>
              <Button variant="outline" className="col-span-2" disabled={run.isPending} onClick={() => run.mutate("reads")}>Research and write 2 player reads</Button>
            </div>
            <p className="text-[11px] leading-snug text-muted-foreground">Both also run on their own: the sync once a day, college pages a few every 10 minutes. {run.isPending ? "Working… this can take up to a minute." : said ?? ""}</p>
          </section>

          <section className="panel space-y-2 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Grade test: past charting</p>
            <p className="text-[11px] leading-snug text-muted-foreground">Loads college charting for 2018 to 2022 so the "how he played" part of the BB grade can be checked against real careers. It only runs when you tap the button, two weeks per tap (about 40 taps in all). Nothing from it is shown to members.</p>
            {pastQ.data && (
              <p className="text-xs">
                {pastQ.data.seasons.some((x) => x.blocked)
                  ? <span className="text-destructive">Not available: {pastQ.data.seasons.find((x) => x.blocked)!.blocked}</span>
                  : pastQ.data.seasons.map((x) => `${x.season}: ${x.done ? "done" : `${x.weeks} wk`}`).join(" · ")}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate("past")}>Load 2 weeks now</Button>
              <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate("test")}>Run the test</Button>
            </div>
            {pastQ.data?.result && <ul className="space-y-1 border-t border-border pt-2 text-[12px] leading-snug">{pastQ.data.result.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
          </section>

          <section className="panel grid grid-cols-2 gap-x-3 gap-y-2 p-3 text-xs">
            <p><span className="text-muted-foreground">Daily sync ran</span><br /><span className="font-bold">{timeAgo(d.lastDaily)}</span></p>
            <p><span className="text-muted-foreground">Last college page saved</span><br /><span className="font-bold">{timeAgo(d.lastStatsSaved)}</span></p>
            <p><span className="text-muted-foreground">Newest rank snapshot</span><br /><span className="font-bold">{d.lastRankDay ?? "none yet"}</span></p>
            <p><span className="text-muted-foreground">College charting loaded through</span><br /><span className="font-bold">{d.collegeCharting ? `${d.collegeCharting.season} week ${d.collegeCharting.week}` : "nothing yet"}</span></p>
          </section>

          {d.classes.length === 0 && <p className="panel p-3 text-sm text-muted-foreground">No prospects stored yet. Tap "Sync boards and ranks".</p>}
          {d.classes.map((c) => (
            <section key={`${c.sport}:${c.draftYear}`} className="panel space-y-2.5 p-3">
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-extrabold">{SPORT[c.sport] ?? c.sport} · {c.draftYear} class</p>
                <p className="num text-xs text-muted-foreground">{c.total} on the board</p>
              </div>
              <Fill label="College id" n={c.withCollegeId} of={c.total} note="Without it there is no stats page to read." />
              <Fill label="College stats saved" n={c.withStats} of={c.total} note={c.neverTried ? `${c.neverTried} not tried yet.` : undefined} />
              <Fill label="Game log saved" n={c.withLog} of={c.total} />
              {c.sport === "nfl" && <Fill label="Charting linked" n={c.withPff} of={c.total} note="Behind the scenes only. Low until college charting is loaded." />}
            </section>
          ))}

          <section className="panel p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Boards these come from</p>
            <div className="mt-1 divide-y divide-border">
              {d.boards.map((b) => (
                <p key={`${b.sport}:${b.draft_year}`} className="flex items-center justify-between py-1.5 text-xs">
                  <span className="font-semibold">{SPORT[b.sport] ?? b.sport} {b.draft_year}</span>
                  <span className="text-muted-foreground">{b.source} · updated {timeAgo(b.updated_at)}</span>
                </p>
              ))}
              {d.boards.length === 0 && <p className="py-1.5 text-xs text-muted-foreground">No boards stored.</p>}
            </div>
          </section>
        </>
      )}
    </AdminShell>
  );
}
