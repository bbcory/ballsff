import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, Empty, Loading, PlayerPicker, ToolPage } from "@/components/lab/lab-ui";
import { StatsStamp } from "@/components/lab/stats-stamp";
import { ChartCard } from "@/components/charts/kit";
import { mean } from "@/lib/chart-series";
import { depthChart } from "@/lib/player-context";
import { useOpenPlayer } from "@/lib/player-sheet";
import type { UsageWeek } from "@/lib/lab-boards";

export const Route = createFileRoute("/lab/trends")({
  validateSearch: (s: Record<string, unknown>) => ({ player: typeof s["player"] === "string" ? s["player"] : undefined }),
  head: () => ({ meta: [{ title: "Player Trends — Lab | BB Sports" }, { name: "description", content: "Track player usage, weekly changes and fantasy production with side-by-side comparisons." }, { property: "og:title", content: "Player Trends — Lab" }, { property: "og:description", content: "Weekly usage, context and player comparisons." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Trends,
});
const metrics = [
  ["snap", "Snap %"], ["tgtShare", "Target share %"], ["carShare", "Carry share %"], ["air", "Air-yard share %"], ["wopr", "WOPR"], ["rz", "Red-zone touches"], ["gl", "Goal-line carries"], ["adot", "aDOT"], ["ppr", "Actual vs expected PPR points"], ["yac", "Yards after catch"], ["sep", "Separation"], ["ryoe", "Rush yards over expected"],
] as const;
function Trends() {
  const { pool, poolLoading } = useLab();
  const q = useLabIntel(); const intel = q.data;
  const { player } = Route.useSearch(); const navigate = useNavigate(); const openPlayer = useOpenPlayer();
  const [compare, setCompare] = useState<string[]>([]); const [range, setRange] = useState(0); const [week, setWeek] = useState<number | null>(null);
  if (poolLoading || q.isLoading) return <Loading />;
  const p = pool?.players.find(p => p.id === player);
  const played = [...(intel?.usage[p?.id ?? ""] ?? [])].sort((a,b) => a.w-b.w);
  const last = played.at(-1);
  const ids = p ? [p.id, ...compare.filter(id => id !== p.id)] : [];
  const selected = ids.map(id => pool?.players.find(p => p.id === id)).filter(p => p != null);
  const end = Math.max(intel?.lastWeek ?? 0, last?.w ?? 0);
  const start = range && played.length ? (played.slice(-range)[0]?.w ?? 1) : 1;
  const weeks = Array.from({length: Math.max(0, end-start+1)}, (_,i) => start+i);
  const val = (id: string, w: number, key: string): number | null => {
    const u = intel?.usage[id]?.find(u => u.w === w); if (!u) return null;
    if (["snap", "rz", "gl"].includes(key)) return intel?.extra?.[id]?.[key as "snap" | "rz" | "gl"]?.[String(w)] ?? null;
    if (["tgtShare", "carShare", "air"].includes(key)) { const v = u[key as "tgtShare" | "carShare" | "air"]; return v == null ? null : v*100; }
    if (key === "ppr" || key === "wopr") return u[key] ?? null;
    return u.x?.[key] ?? null;
  };
  const opp = (w: number) => { const g = intel?.games.find(g => g.week === w && (g.home === p?.team || g.away === p?.team)); return g ? g.home === p?.team ? `@ ${g.away}` : `vs ${g.home}` : "Opponent unavailable"; };
  const line = (u: UsageWeek) => `W${u.w} ${opp(u.w)} · ${u.ppr} PPR · ${val(p!.id,u.w,"snap") ?? "—"}% snaps · ${u.tgt ?? "—"} targets / ${u.car} carries`;
  const role = p && pool ? depthChart(pool.players, intel?.usage).get(p.id) : null;
  const detail = played.find(u => u.w === week);
  return <ToolPage title="Player Trends" blurb="Follow the role, not just the box score.">
    <StatsStamp />
    <PlayerPicker label={p ? "Search another player" : "Search any player"} onPick={p => { void navigate({to: "/lab/trends", search: {player: p.id}}); setWeek(null); }} />
    {!p ? <Empty>Pick a player to explore weekly usage and compare roles.</Empty> : <div className="mt-3 space-y-3">
      <Card><div className="flex items-center gap-3">{p.headshot && <img src={p.headshot} alt="" className="h-16 w-16 rounded-full bg-surface-2 object-cover" />}<div><h2 className="text-xl font-semibold">{p.name}</h2><p className="text-xs text-muted-foreground">{p.pos} · {p.team}</p></div></div><p className="mt-2 text-xs">{last ? `Last game: ${line(last)}` : "No weekly stats available."}</p></Card>
      <ChartCard title="What changed" takeaway={last ? `PPR: ${last.ppr} last game · ${mean(played.slice(-3).map(u => u.ppr))} last 3 · ${mean(played.map(u => u.ppr))} season` : "Awaiting weekly data"}>
        <p className="text-xs text-muted-foreground">Target share: {last ? val(p.id,last.w,"tgtShare")?.toFixed(1) ?? "—" : "—"}% last game · {mean(played.slice(-3).map(u => val(p.id,u.w,"tgtShare"))) ?? "—"}% last 3 · {mean(played.map(u => val(p.id,u.w,"tgtShare"))) ?? "—"}% season. Target share uses the source’s team target denominator, not routes.</p>
      </ChartCard>
      <div className="flex flex-wrap gap-1">{[[1,"Last game"],[3,"Last 3"],[5,"Last 5"],[0,"Season"]].map(([n,label]) => <Chip key={n} active={range === n} onClick={() => setRange(Number(n))}>{label}</Chip>)}</div>
      {compare.length < 2 && <PlayerPicker label="Compare player (up to 2)" exclude={new Set(ids)} onPick={p => setCompare(c => [...c,p.id])} />}
      <div className="flex flex-wrap gap-2">{compare.map(id => <Chip active={false} key={id} onClick={() => setCompare(c => c.filter(x => x !== id))}>{pool?.players.find(p => p.id === id)?.name} ×</Chip>)}</div>
      <p className="text-xs text-muted-foreground">Dashed line = season average. Missing weeks stay gaps. Select a week below for its game line.</p>
      <div className="flex gap-1 overflow-x-auto">{weeks.map(w => <Chip key={w} active={week === w} onClick={() => setWeek(w)}>W{w}</Chip>)}</div>
      {week != null && <Card><h3 className="font-semibold">Week {week}</h3><p className="text-xs">{detail ? line(detail) : "Bye / missed game — no recorded line."}</p>{detail && <div className="mt-2 grid grid-cols-2 gap-2 text-xs">{Object.entries(detail).filter(([k,v]) => k !== "x" && v != null).map(([k,v]) => <span key={k}>{k}: {String(v)}</span>)}{Object.entries(detail.x ?? {}).map(([k,v]) => <span key={k}>{k}: {v}</span>)}</div>}</Card>}
      {metrics.map(([key,label]) => {
        const average = mean(played.map(u => val(p.id,u.w,key)));
        const data = weeks.map(w => ({week: w, ...Object.fromEntries(ids.map((id,i) => [`p${i}`,val(id,w,key)])), expected: val(p.id,w,"xfp")}));
        return <ChartCard key={key} title={label} takeaway={average == null ? "Not available from the current source" : `Season average ${average}`}>
          <div className="h-44"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{left:-20,right:10}} onClick={s => { if (s?.activeLabel != null) setWeek(Number(s.activeLabel)); }}>
            <CartesianGrid vertical={false} stroke="var(--border)" /><XAxis dataKey="week" tick={{fontSize:10,fill:"var(--muted-foreground)"}} /><YAxis tick={{fontSize:10,fill:"var(--muted-foreground)"}} /><Tooltip contentStyle={{background:"var(--popover)",border:"1px solid var(--border)",fontSize:11}} />
            {average != null && <ReferenceLine y={average} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
            {selected.map((s,i) => <Line key={s.id} name={s.name} dataKey={`p${i}`} stroke={`var(--chart-${i+1})`} strokeWidth={2} connectNulls={false} dot={{r:3}} />)}
            {key === "ppr" && <Line name="Expected PPR" dataKey="expected" stroke="var(--chart-4)" strokeDasharray="3 3" connectNulls={false} />}
          </LineChart></ResponsiveContainer></div>
        </ChartCard>;
      })}
      <Card><h3 className="font-semibold">Player context</h3><p className="mt-1 text-sm">Depth role: {role ? `${role.role} · #${role.order}` : "Unavailable"} · Injury: {p.injury || "No designation reported"}</p>{role?.note && <p className="text-xs text-muted-foreground">{role.note}</p>}<h4 className="mt-3 text-xs font-semibold">Next four scheduled games</h4>{intel?.games.filter(g => g.week >= intel.week && (g.home === p.team || g.away === p.team)).sort((a,b) => a.week-b.week).slice(0,4).map(g => <p key={g.week} className="text-xs">Week {g.week} · {opp(g.week)}</p>)}<div className="mt-3 flex flex-wrap gap-3 text-sm text-primary"><button onClick={() => openPlayer(p.id)}>Player page</button><a href="/lab/trade-targets">Buy / Sell</a><a href="/lab/breakouts">Breakouts</a></div></Card>
    </div>}
  </ToolPage>;
}
