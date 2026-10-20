import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Loading, PageTitle, Segmented, TeamToggle } from "@/components/lab/lab-ui";
import { playoffStrength, scheduleBoard, type LabPlayer } from "@/lib/lab";
import { streamPlan } from "@/lib/stream-plan";

export const Route = createFileRoute("/lab/playoffs")({
  head: () => ({
    meta: [
      { title: "Fantasy Playoff Schedules — Lab | BB Sports" },
      { name: "description", content: "Week 15–17 matchups for your players, the best playoff schedules and defenses to stream." },
      { property: "og:title", content: "Fantasy Playoff Schedules — Lab" },
      { property: "og:description", content: "Who has the best fantasy playoff schedule." },
    ],
  }),
  component: PlayoffsPage,
});

const WEEKS = [15, 16, 17];
function PlayoffsPage() {
  const { pool, poolLoading, roster, rostered, league, byId } = useLab();
  const intel = useLabIntel().data;
  const [tab, setTab] = useState<"best" | "mine" | "stream">("best");
  const [pos, setPos] = useState("ALL");
  const [who, setWho] = useState("all");
  const [team, setTeam] = useState("ALL");
  const [sort, setSort] = useState("easy");
  const [streamPos, setStreamPos] = useState<"DEF" | "K">("DEF");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  if (poolLoading || !pool) return <Loading />;
  const available = pool.players.filter((p) => !rostered.has(p.id));
  const best = scheduleBoard(pool.players).filter(({ p }) => (pos === "ALL" || p.pos === pos) && (team === "ALL" || team === p.team) && (who === "all" || (who === "available" ? !rostered.has(p.id) : rostered.has(p.id))))
    .sort((a, b) => sort === "points" ? b.p.playoffTotal - a.p.playoffTotal : sort === "combined" ? playoffStrength(b.p) - playoffStrength(a.p) : b.p.schedule - a.p.schedule).slice(0, 80).map(({ p }) => p);
  const total = (players: LabPlayer[], w?: number) => players.reduce((sum, p) => sum + (w ? p.playoff.find((c) => c.week === w)?.proj ?? 0 : p.playoffTotal), 0);
  const weakest = [...WEEKS].sort((a, b) => total(roster, a) - total(roster, b))[0];
  const leagueTotals = (league?.teams ?? []).map((t) => total(t.playerIds.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p))));
  const plan = streamPlan(pool.players, WEEKS, streamPos, rostered, Object.fromEntries(WEEKS.map((w) => [w, overrides[`${streamPos}-${w}`]])), pool.week);
  const rows = tab === "mine" ? [...roster].sort((a, b) => playoffStrength(b) - playoffStrength(a)) : best;
  const selectClass = "h-10 min-w-0 rounded-xl border border-border bg-surface-1 px-2 text-xs";
  return <div>
    <PageTitle title="Playoffs" sub="Weeks 15–17 · Easy / average / tough matchups, with projected points." />
    <TeamToggle what="your playoff roster" />
    <Segmented value={tab} onChange={setTab} options={[{ value: "best", label: "Schedules" }, { value: "mine", label: "My players" }, { value: "stream", label: "DEF / K plan" }]} />
    {tab === "stream" ? <>
      <Segmented value={streamPos} onChange={setStreamPos} options={[{ value: "DEF", label: "Defenses" }, { value: "K", label: "Kickers" }]} />
      <Card title={`${plan.reduce((n, p) => n + p.projection, 0).toFixed(1)} projected stream points`}>
        <p className="mb-3 text-xs text-muted-foreground">{league ? "Available in your league." : "General pool — connect a league to exclude rostered players."} Grab timing is a planning target, not a waiver guarantee.</p>
        {plan.map((pick) => <div key={pick.week} className="border-t border-border py-3">
          <label className="text-xs font-bold" htmlFor={`stream-${pick.week}`}>Week {pick.week} · {pick.projection} pts</label>
          <select id={`stream-${pick.week}`} className={`${selectClass} mt-1 w-full`} value={pick.player?.id ?? ""} onChange={(e) => setOverrides({ ...overrides, [`${streamPos}-${pick.week}`]: e.target.value })}>
            {!pick.candidates.length && <option value="">No available options</option>}
            {pick.candidates.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.playoff.find((c) => c.week === pick.week)?.opp} · {p.playoff.find((c) => c.week === pick.week)?.proj} pts</option>)}
          </select>
          {pick.player && <p className="mt-1 text-xs text-muted-foreground">{pick.week < pool.week ? "Past week" : pick.grabWeek === pool.week ? "Grab now" : `Grab in Week ${pick.grabWeek}`} · hold through Week {Math.max(...plan.filter((p) => p.player?.id === pick.player?.id).map((p) => p.week))}</p>}
        </div>)}
        <button type="button" className="text-xs font-semibold text-lab" onClick={() => setOverrides({})}>Reset to best available</button>
      </Card>
    </> : <>
      {tab === "mine" && <Card title="Your playoff outlook">
        {roster.length ? <><p className="text-sm"><b>{total(roster).toFixed(1)}</b> roster playoff points{leagueTotals.length > 1 ? ` vs ${(leagueTotals.reduce((a, b) => a + b, 0) / leagueTotals.length).toFixed(1)} league average` : " · league average unavailable"}.</p><p className="mt-1 text-xs text-muted-foreground">Full-roster totals (including bench), not optimized lineups. Weakest: Week {weakest} ({total(roster, weakest).toFixed(1)} pts).</p>
          {WEEKS.map((w) => { const pickup = [...available].filter((p) => roster.some((r) => r.pos === p.pos) && p.playoff.some((c) => c.week === w && c.opp)).sort((a, b) => (b.playoff.find((c) => c.week === w)?.proj ?? 0) - (a.playoff.find((c) => c.week === w)?.proj ?? 0))[0]; return <p key={w} className="mt-2 text-xs">W{w} coverage: {pickup ? `${pickup.name} (${pickup.pos}) · ${pickup.playoff.find((c) => c.week === w)?.proj} pts` : "No available coverage"}</p>; })}</> : <p className="text-xs text-muted-foreground">Connect a league and enable Use my team to see your playoff outlook.</p>}
      </Card>}
      {tab === "best" && <div className="sticky top-0 z-10 mb-3 grid grid-cols-2 gap-2 bg-background py-2">
        <select aria-label="Position" className={selectClass} value={pos} onChange={(e) => setPos(e.target.value)}>{["ALL", "QB", "RB", "WR", "TE", "DEF", "K"].map((p) => <option key={p}>{p}</option>)}</select>
        <select aria-label="Team" className={selectClass} value={team} onChange={(e) => setTeam(e.target.value)}><option value="ALL">All teams</option>{[...new Set(pool.players.map((p) => p.team))].sort().map((t) => <option key={t}>{t}</option>)}</select>
        <select aria-label="Availability" className={selectClass} value={who} onChange={(e) => setWho(e.target.value)}><option value="all">Everyone</option><option value="available" disabled={!league}>Available</option><option value="rostered" disabled={!league}>Rostered</option></select>
        <select aria-label="Sort" className={selectClass} value={sort} onChange={(e) => setSort(e.target.value)}><option value="easy">Easiest schedule</option><option value="points">Most playoff points</option><option value="combined">Best combined</option></select>
      </div>}
      <div className="overflow-hidden rounded-xl border border-border">
        <div className="grid grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] bg-surface-2 p-2 text-center text-xs font-bold"><span className="text-left">Player</span>{WEEKS.map((w) => <span key={w}>W{w}</span>)}</div>
        {rows.map((p) => <div key={p.id} className="grid grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] items-stretch gap-1 border-t border-border p-1">
          <div className="min-w-0 py-2 pl-1"><p className="text-xs font-semibold break-words">{p.name}</p><p className="text-[10px] text-muted-foreground">{p.pos} · {p.team} · {p.playoffTotal} pts</p></div>
          {WEEKS.map((w) => { const c = p.playoff.find((c) => c.week === w); const wx = intel?.week === w ? intel.weather.find((wx) => wx.home === (c?.home ? p.team : c?.opp)) : null; const ease = c?.grade == null ? "Unknown" : c.grade <= 4 ? "Easy" : c.grade >= 7 ? "Tough" : "Average"; return <div key={w} className={`flex flex-col items-center justify-center rounded-lg py-1 text-[10px] ${ease === "Easy" ? "bg-success/15 text-success" : ease === "Tough" ? "bg-destructive/15 text-destructive" : "bg-surface-2 text-muted-foreground"}`}><span>{c?.opp ? `${c.home ? "" : "@"}${c.opp}` : "BYE"}</span><b className="text-sm tabular-nums">{c?.proj ?? "—"}</b><span>{ease}</span>{wx && <span>{wx.dome ? "Dome" : `${wx.tempF ?? "—"}° · ${wx.windMph ?? "—"}mph`}</span>}</div>; })}
        </div>)}
        {!rows.length && <p className="p-4 text-xs text-muted-foreground">No players match these filters.</p>}
      </div>
    </>}
  </div>;
}
