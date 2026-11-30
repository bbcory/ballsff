import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp } from "lucide-react";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, Empty, Loading, Note, PlayerLine, ToolPage } from "@/components/lab/lab-ui";
import { StatsStamp } from "@/components/lab/stats-stamp";
import { DEPTH_POSITIONS, depthLine, depthMovers, teamDepthCharts, type DepthRow } from "@/lib/lab-depth";

const DESC = "Every team's depth chart at QB, RB, WR and TE, ordered by who has actually been playing.";

export const Route = createFileRoute("/lab/depth-charts")({
  head: () => ({
    meta: [
      { title: "Depth Charts — Lab | BB Sports" },
      { name: "description", content: DESC },
      { property: "og:title", content: "Depth Charts — Lab" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DepthChartsPage,
});

const POS_NAME: Record<string, string> = { QB: "Quarterback", RB: "Running back", WR: "Wide receiver", TE: "Tight end" };
const TEAM_KEY = "bb-lab-depth-team";

function Spot({ r, mine }: { r: DepthRow; mine: boolean }) {
  const out = r.status === "out" || r.status === "long";
  return (
    <div className={out ? "opacity-70" : undefined}>
      <PlayerLine
        p={r.p}
        sub={`${r.p.team}${r.p.opp ? ` · vs ${r.p.opp}` : " · bye"}`}
        right={
          <span className="flex shrink-0 items-center gap-1.5">
            {mine && <span className="rounded bg-primary/15 px-1 text-[9px] font-bold uppercase text-primary">Yours</span>}
            {r.moved !== 0 && r.order !== 99 && (
              <span className={`flex items-center font-mono text-[11px] font-bold ${r.moved > 0 ? "text-success" : "text-destructive"}`} aria-label={r.moved > 0 ? `Up ${r.moved}` : `Down ${-r.moved}`}>
                {r.moved > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}{Math.abs(r.moved)}
              </span>
            )}
            <span className={`w-10 rounded border px-1 py-0.5 text-center font-mono text-[11px] font-bold ${r.order === 1 ? "border-lab/60 bg-lab/15 text-foreground" : "border-border text-muted-foreground"}`}>{r.label}</span>
          </span>
        }
      />
      <p className="-mt-0.5 mb-1 pl-11 text-[11px] text-muted-foreground">{depthLine(r)}</p>
      {(r.note || r.trend) && (
        <p className="-mt-0.5 mb-1.5 pl-11 text-[11px] font-semibold text-foreground/80">
          {r.note ?? (r.trend === "up" ? "Share of the work is rising" : "Share of the work is falling")}
          {r.note && r.trend ? ` · share ${r.trend === "up" ? "rising" : "falling"}` : ""}
        </p>
      )}
    </div>
  );
}

function DepthChartsPage() {
  const lab = useLab();
  const intelQ = useLabIntel();
  const intel = intelQ.data ?? null;
  const { pool, teamRoster, league } = lab;
  const charts = useMemo(() => (pool ? teamDepthCharts(pool.players, intel) : []), [pool, intel]);
  const movers = useMemo(() => depthMovers(charts), [charts]);
  const mineIds = useMemo(() => new Set(teamRoster.map((p) => p.id)), [teamRoster]);
  const [view, setView] = useState<"teams" | "movers" | "mine">("teams");
  const [team, setTeam] = useState<string>(() => {
    try { return localStorage.getItem(TEAM_KEY) ?? ""; } catch { return ""; }
  });
  if (lab.poolLoading || !pool || intelQ.isLoading) return <Loading />;

  const pick = (t: string) => {
    setTeam(t);
    try { localStorage.setItem(TEAM_KEY, t); } catch { /* private mode */ }
  };
  const current = charts.find((c) => c.team === team) ?? charts[0];
  const mine = charts.flatMap((c) => DEPTH_POSITIONS.flatMap((pos) => c.rows[pos].filter((r) => mineIds.has(r.p.id))));
  const hasTeam = Boolean(league) && mineIds.size > 0;

  return (
    <ToolPage
      title="Depth Charts"
      blurb="Every team's order at QB, RB, WR and TE from who has actually been playing: snaps, carries and targets over each player's last three games with his team, newest counting most. Arrows show who moved after the latest week."
      chips={<>
        <Chip active={view === "teams"} onClick={() => setView("teams")}>By team</Chip>
        <Chip active={view === "movers"} onClick={() => setView("movers")}>Movers{movers.length ? ` · ${movers.length}` : ""}</Chip>
        {hasTeam && <Chip active={view === "mine"} onClick={() => setView("mine")}>My players</Chip>}
      </>}
    >
      <StatsStamp />
      {!charts.length ? <Empty>Depth charts show once a few weeks of usage are in.</Empty> : view === "movers" ? (
        !movers.length ? <Empty>Nobody near the top of a depth chart moved after the latest week.</Empty> : (
          <Card title={`Moved after Week ${intel?.lastWeek ?? ""}`.trim()}>
            <div className="divide-y divide-border">{movers.map((r) => <Spot key={r.p.id} r={r} mine={mineIds.has(r.p.id)} />)}</div>
          </Card>
        )
      ) : view === "mine" ? (
        !mine.length ? <Empty>None of your QBs, RBs, WRs or TEs are on a depth chart yet.</Empty> : (
          <Card title="Where your players stand">
            <div className="divide-y divide-border">{mine.sort((a, b) => a.order - b.order).map((r) => <Spot key={r.p.id} r={r} mine={false} />)}</div>
          </Card>
        )
      ) : current ? (
        <>
          <div className="share-static -mx-3 mb-3 flex gap-1.5 overflow-x-auto px-3 pb-1" role="tablist" aria-label="Team">
            {charts.map((c) => <Chip key={c.team} active={c.team === current.team} onClick={() => pick(c.team)}>{c.team}</Chip>)}
          </div>
          {DEPTH_POSITIONS.map((pos) => (
            <Card key={pos} title={POS_NAME[pos]} className="mb-3">
              {!current.rows[pos].length ? <p className="py-2 text-[12px] text-muted-foreground">No one with a role here yet.</p> : (
                <div className="divide-y divide-border">{current.rows[pos].map((r) => <Spot key={r.p.id} r={r} mine={mineIds.has(r.p.id)} />)}</div>
              )}
            </Card>
          ))}
          {DEPTH_POSITIONS.some((pos) => current.rows[pos].some((r) => r.fillIn)) && <Note tone="info">A fill-in is holding a spot while the usual starter is out this week. His role shrinks when the starter is back.</Note>}
          <p className="mt-2 text-[11px] text-muted-foreground">Order comes from real games, so a player who just joined a team starts at the bottom until he plays. Players on IR are listed last.</p>
        </>
      ) : null}
    </ToolPage>
  );
}
