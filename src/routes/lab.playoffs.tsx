import { ShareFrame } from "@/components/lab/share-frame";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Loading, MatchupDot, PlayerLine, Segmented, TeamToggle, Verdict, Why } from "@/components/lab/lab-ui";
import { playoffLabel, playoffStrength, scheduleBoard, type LabPlayer } from "@/lib/lab";
import { playoffDefenseBoard, streamPlan } from "@/lib/stream-plan";

export const Route = createFileRoute("/lab/playoffs")({
  head: () => ({
    meta: [
      { title: "Fantasy Playoff Schedules — Lab | BB Sports" },
      { name: "description", content: "Fantasy playoff matchups for your players, the best playoff schedules and defenses to stream." },
      { property: "og:title", content: "Fantasy Playoff Schedules — Lab" },
      { property: "og:description", content: "Who has the best fantasy playoff schedule." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlayoffsPage,
});

const POS = ["ALL", "QB", "RB", "WR", "TE", "DEF", "K"] as const;
type Intel = ReturnType<typeof useLabIntel>["data"];

function Cells({ p, intel }: { p: LabPlayer; intel: Intel }) {
  return (
    <div className="flex gap-1">
      {p.playoff.map((c) => {
        const wx = intel?.week === c.week ? intel.weather.find((x) => x.home === (c.home ? p.team : c.opp)) : null;
        return (
          <span key={c.week} className="flex w-14 flex-col items-center rounded-lg bg-surface-2 py-1 text-[10px] leading-tight">
            <span className="text-muted-foreground">Wk {c.week}</span>
            <span className="flex items-center gap-0.5 font-semibold">{c.opp ? `${c.home ? "" : "@"}${c.opp}` : "BYE"} <MatchupDot grade={c.grade} /></span>
            <span className="tabular-nums">{c.proj}</span>
            {wx && <span className="text-[9px] text-muted-foreground">{wx.dome ? "Dome" : `${wx.tempF ?? "—"}° ${wx.windMph ?? "—"}mph`}</span>}
          </span>
        );
      })}
    </div>
  );
}

function PlayoffsPage() {
  const { pool, poolLoading, roster, rostered, league, byId } = useLab();
  const intel = useLabIntel().data;
  const [tab, setTab] = useState<"mine" | "best" | "stream">(roster.length ? "mine" : "best");
  const [pos, setPos] = useState<(typeof POS)[number]>("ALL");
  const [who, setWho] = useState<"all" | "available" | "rostered">("all");
  const [team, setTeam] = useState("ALL");
  const [sort, setSort] = useState<"easy" | "points" | "combined">("easy");
  const [streamPos, setStreamPos] = useState<"DEF" | "K">("DEF");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  if (poolLoading || !pool) return <Loading />;

  // The selected league's playoff weeks (15–17 when browsing without a team).
  const WEEKS = pool.playoffWeeks;
  const available = pool.players.filter((p) => !rostered.has(p.id));
  const best = (pos === "DEF" ? playoffDefenseBoard(pool.players, WEEKS).map((p) => ({ p })) : scheduleBoard(pool.players))
    .filter(({ p }) => (pos === "ALL" ? !["DEF", "K"].includes(p.pos) : p.pos === pos))
    .filter(({ p }) => team === "ALL" || p.team === team)
    .filter(({ p }) => who === "all" || !league || (who === "available" ? !rostered.has(p.id) : rostered.has(p.id)))
    .sort((a, b) => (sort === "points" ? b.p.playoffTotal - a.p.playoffTotal : sort === "combined" ? playoffStrength(b.p) - playoffStrength(a.p) : b.p.schedule - a.p.schedule))
    .slice(0, 60);
  const mine = [...roster].sort((a, b) => playoffStrength(b) - playoffStrength(a));
  const top = mine[0];
  const total = (players: LabPlayer[], w?: number) => players.reduce((s, p) => s + (w ? p.playoff.find((c) => c.week === w)?.proj ?? 0 : p.playoffTotal), 0);
  const weakest = [...WEEKS].sort((a, b) => total(roster, a) - total(roster, b))[0];
  const leagueTotals = (league?.teams ?? []).map((t) => total(t.playerIds.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p))));
  const plan = streamPlan(pool.players, WEEKS, streamPos, rostered, Object.fromEntries(WEEKS.map((w) => [w, overrides[`${streamPos}-${w}`]])), pool.week);
  const chip = (on: boolean) => `h-8 shrink-0 rounded-full border px-3 text-xs font-semibold ${on ? "border-lab bg-lab/15 text-lab" : "border-border text-muted-foreground"}`;
  const selectClass = "h-8 min-w-0 rounded-full border border-border bg-surface-1 px-3 text-xs";

  return (
    <ShareFrame title="Playoffs" sub={`Fantasy ${playoffLabel(WEEKS).toLowerCase()}${league?.playoffWeeks ? ` (${league.name})` : ""}. Dots: green easy, red hard.`}>
      <TeamToggle what="your playoff roster" />
      <Segmented value={tab} onChange={setTab} options={[...(roster.length ? [{ value: "mine" as const, label: "My players" }] : []), { value: "best", label: "Best schedules" }, { value: "stream", label: "DEF / K by week" }]} />

      {tab === "mine" && (
        <>
          {top && <Verdict tone="good" title={`${top.name} has your best playoff outlook`}>{top.playoffTotal} projected points over {playoffLabel(WEEKS).toLowerCase()}.</Verdict>}
          <Card title="Your playoff outlook">
            <p className="text-sm"><b>{total(roster).toFixed(1)}</b> roster playoff points{leagueTotals.length > 1 ? ` vs ${(leagueTotals.reduce((a, b) => a + b, 0) / leagueTotals.length).toFixed(1)} league average` : ""}.</p>
            <p className="mt-1 text-xs text-muted-foreground">Full roster incl. bench. Weakest: Week {weakest} ({total(roster, weakest).toFixed(1)} pts).</p>
            {WEEKS.map((w) => {
              const pickup = available.filter((p) => roster.some((r) => r.pos === p.pos) && p.playoff.some((c) => c.week === w && c.opp)).sort((a, b) => (b.playoff.find((c) => c.week === w)?.proj ?? 0) - (a.playoff.find((c) => c.week === w)?.proj ?? 0))[0];
              return <p key={w} className="mt-1 text-xs">W{w} cover: {pickup ? `${pickup.name} (${pickup.pos}) · ${pickup.playoff.find((c) => c.week === w)?.proj} pts` : "none available"}</p>;
            })}
          </Card>
          <Card title="Your roster" right={<Why>Each week is his rest-of-season weekly rate adjusted for how many points that defense allows to his position. Sorted by skill and schedule together.</Why>}>
            <div className="divide-y divide-border">{mine.map((p) => <div key={p.id} className="py-1"><PlayerLine p={p} right={<span className="font-display text-sm tabular-nums">{p.playoffTotal}</span>} /><Cells p={p} intel={intel} /></div>)}</div>
          </Card>
        </>
      )}

      {tab === "best" && (
        <>
          <div className="mb-2 flex gap-1 overflow-x-auto">{POS.map((p) => <button key={p} type="button" onClick={() => setPos(p)} className={chip(pos === p)}>{p === "ALL" ? "Flex" : p}</button>)}</div>
          {league && <Segmented value={who} onChange={setWho} options={[{ value: "all", label: "Everyone" }, { value: "available", label: "Available" }, { value: "rostered", label: "Rostered" }]} />}
          <div className="mb-2 flex gap-2">
            <select aria-label="Sort" className={`${selectClass} flex-1`} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="easy">Easiest schedule</option><option value="points">Most playoff points</option><option value="combined">Skill + schedule</option></select>
            <select aria-label="Team" className={`${selectClass} flex-1`} value={team} onChange={(e) => setTeam(e.target.value)}><option value="ALL">All teams</option>{[...new Set(pool.players.map((p) => p.team).filter(Boolean))].sort().map((t) => <option key={t}>{t}</option>)}</select>
          </div>
          <Card title={sort === "easy" ? "Easiest playoff schedules" : sort === "points" ? "Most playoff points" : "Best skill + schedule"} right={<Why>Easiest: sorted mostly by how soft the playoff-week defenses are; only projected weekly starters qualify, so a backup with an easy slate never shows up. Projection breaks close calls.</Why>}>
            <div className="divide-y divide-border">{best.map(({ p }, i) => <div key={p.id} className="py-1"><PlayerLine p={p} sub={`${i + 1}. ${p.pos} · ${p.team} · schedule ${p.schedule}/100`} right={<span className="font-display text-sm tabular-nums">{p.playoffTotal}</span>} /><Cells p={p} intel={intel} /></div>)}</div>
            {!best.length && <p className="py-3 text-xs text-muted-foreground">No players match these filters.</p>}
          </Card>
        </>
      )}

      {tab === "stream" && (
        <>
          <Segmented value={streamPos} onChange={setStreamPos} options={[{ value: "DEF", label: "Defenses" }, { value: "K", label: "Kickers" }]} />
          <Card title={`Stream plan · ${plan.reduce((n, p) => n + p.projection, 0).toFixed(1)} pts`} right={<Why>Best available each week. Change a pick to plan around your own holds. Grab timing is a target, not a waiver guarantee.</Why>}>
            {plan.map((pick) => (
              <div key={pick.week} className="border-t border-border py-2 first:border-0">
                <label className="text-xs font-bold" htmlFor={`stream-${pick.week}`}>Week {pick.week} · {pick.projection} pts</label>
                <select id={`stream-${pick.week}`} className="mt-1 h-9 w-full rounded-xl border border-border bg-surface-1 px-2 text-xs" value={pick.player?.id ?? ""} onChange={(e) => setOverrides({ ...overrides, [`${streamPos}-${pick.week}`]: e.target.value })}>
                  {!pick.candidates.length && <option value="">No available options</option>}
                  {pick.candidates.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.playoff.find((c) => c.week === pick.week)?.opp} · {p.playoff.find((c) => c.week === pick.week)?.proj} pts</option>)}
                </select>
                {pick.player && <p className="mt-1 text-[11px] text-muted-foreground">{pick.week < pool.week ? "Past week" : pick.grabWeek === pool.week ? "Grab now" : `Grab in Week ${pick.grabWeek}`}</p>}
              </div>
            ))}
            <button type="button" className="mt-1 text-xs font-semibold text-lab" onClick={() => setOverrides({})}>Reset to best available</button>
          </Card>
        </>
      )}
    </ShareFrame>
  );
}
