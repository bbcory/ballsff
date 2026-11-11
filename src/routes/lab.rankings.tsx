import { ShareFrame } from "@/components/lab/share-frame";
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, GradeChip, GradeLegend, Loading, PageTitle, PlayerLine, PlayerPicker, PosChips, ScoringChips, Segmented, Why } from "@/components/lab/lab-ui";
import { playoffLabel, tiers, type LabPlayer } from "@/lib/lab";
import { rosRanks } from "@/lib/lab-boards";
import { ShapeRadar, ValueCurve } from "@/components/charts/kit";
import { ApprovedRankings } from "@/components/creator/approved-rankings";
import { useQuery } from "@tanstack/react-query";
import { getGuestLab } from "@/lib/guest-lab.functions";

export const Route = createFileRoute("/lab/rankings")({
  head: () => ({
    meta: [
      { title: "Fantasy Rankings & Tiers — Lab | BB Sports" },
      { name: "description", content: "Weekly and rest-of-season fantasy rankings with tiers, trends and player comparison." },
      { property: "og:title", content: "Fantasy Rankings & Tiers — Lab" },
      { property: "og:description", content: "Weekly and rest-of-season rankings with tiers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RankingsPage,
});

const POS = ["ALL", "QB", "RB", "WR", "TE", "K", "DEF"] as const;

function RankingsPage() {
  const { pool, poolLoading, league, preset, rostered } = useLab();
  const [pos, setPos] = useState<(typeof POS)[number]>("ALL");
  const [mode, setMode] = useState<"week" | "ros" | "compare">("ros");
  const intel = useLabIntel().data;
  // Same overall rest-of-season order (kickers and defenses left out) as the saved weekly snapshot, so arrows compare like with like.
  const overall = useMemo(() => new Map(rosRanks(pool?.players ?? []).map((r) => [r.player.id, r.rank])), [pool]);
  const [cmp, setCmp] = useState<LabPlayer[]>([]);
  const clock=useQuery({queryKey:['guest-lab',preset],queryFn:()=>getGuestLab({data:{preset}}),staleTime:60_000});
  const list = useMemo(() => {
    const all = (pool?.players ?? []).filter((p) => pos === "ALL" ? p.pos !== "K" && p.pos !== "DEF" : p.pos === pos);
    return mode === "week" ? [...all].sort((a, b) => b.week - a.week) : all;
  }, [pool, pos, mode]);
  if (poolLoading || !pool) return <div><PageTitle title="Rankings" sub="BB Sports analysts"/>{clock.data&&<ApprovedRankings season={clock.data.pool.season} week={clock.data.pool.week} kind={mode==='week'?'week':'ros'} preset={preset}/>}<Loading /></div>;
  const grouped = mode === "ros" ? tiers(list.slice(0, 80)) : [list.slice(0, 80)];
  return (
    <ShareFrame title="Rankings" sub={league ? `Using ${league.name}'s scoring.` : "Pick a scoring style below."}>
      {mode !== 'compare' && <ApprovedRankings key={`${pool.season}:${pool.week}:${mode}:${preset}`} season={pool.season} week={pool.week} kind={mode==='week'?'week':'ros'} preset={preset}/>} 
      <div className="sticky top-0 z-10 bg-background py-2">
      <div className="mb-2 flex gap-1.5 overflow-x-auto"><PosChips value={pos} onChange={(v) => setPos(v as (typeof POS)[number])} options={[...POS]} /></div>
      <div className="mb-3 flex items-center gap-2"><div className="min-w-0 flex-1"><ScoringChips /></div><GradeLegend /></div>
      </div>
      <Segmented value={mode} onChange={setMode} options={[{ value: "ros", label: "Rest of season" }, { value: "week", label: `Week ${pool.week}` }, { value: "compare", label: "Compare" }]} />
      {mode === "compare" ? (
        <Card title="Compare up to 4">
          {cmp.length > 1 && (() => {
            const fs: [string, (p: LabPlayer) => number][] = [["Value", (p) => p.value], ["Week", (p) => p.week], ["ROS/wk", (p) => p.perWeek], ["Floor", (p) => p.floor], ["Ceiling", (p) => p.ceiling], ["Boom", (p) => p.boom]];
            return <ShapeRadar axes={fs.map(([l]) => l)} series={cmp.slice(0, 4).map((p) => ({ name: p.name, values: fs.map(([, f]) => (f(p) / (Math.max(...cmp.map(f)) || 1)) * 100) }))} />;
          })()}
          {cmp.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className="text-muted-foreground"><th className="py-1 text-left font-medium">Stat</th>{cmp.map((p) => <th key={p.id} className="px-1 text-right font-semibold">{p.name.split(" ").slice(-1)[0]}</th>)}</tr></thead>
                <tbody className="tabular-nums">
                  {([["Value", (p: LabPlayer) => p.value], ["This week", (p: LabPlayer) => p.week], ["Per week ROS", (p: LabPlayer) => p.perWeek], ["Avg points", (p: LabPlayer) => p.ppg], ["Floor", (p: LabPlayer) => p.floor], ["Ceiling", (p: LabPlayer) => p.ceiling], ["Boom %", (p: LabPlayer) => p.boom], [`Playoffs (${playoffLabel(pool.playoffWeeks, true)})`, (p: LabPlayer) => p.playoffTotal]] as const).map(([label, f]) => {
                    const top = Math.max(...cmp.map(f));
                    return <tr key={label} className="border-t border-border"><td className="py-1.5 text-muted-foreground">{label}</td>{cmp.map((p) => <td key={p.id} className={`px-1 text-right ${f(p) === top && cmp.length > 1 ? "font-bold text-success" : ""}`}>{f(p)}</td>)}</tr>;
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-2 divide-y divide-border">{cmp.map((p) => <PlayerLine key={p.id} p={p} onRemove={() => setCmp(cmp.filter((x) => x.id !== p.id))} />)}</div>
          {cmp.length < 4 && <div className="mt-2"><PlayerPicker label="Add a player" exclude={new Set(cmp.map((p) => p.id))} onPick={(p) => setCmp([...cmp, p])} /></div>}
        </Card>
      ) : (
        <>
          {mode === "ros" && grouped.length > 1 && (
            <section className="mb-3 rounded-2xl border border-border bg-surface-1 p-3">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Value curve · {grouped.length} tiers</h3>
              <p className="mb-1 text-[12px] text-muted-foreground">Each color change is a new tier — a big drop means it's worth paying up before it.</p>
              <ValueCurve points={grouped.slice(0, 8).flatMap((t, ti) => t.map((p) => ({ label: p.name, value: p.value, tier: ti, tip: `${p.name} · Tier ${ti + 1}` })))} />
            </section>
          )}
          {grouped.map((tier, ti) => (
            <Card key={ti} title={mode === "ros" ? `Tier ${ti + 1} · ${ti === 0 ? "Top options" : "Next value band"}` : undefined} right={ti === 0 ? <Why>{mode === "ros" ? "Ranked by value: rest-of-season points above a waiver-level player. A new tier starts where value drops sharply." : "Ranked by this week's projection."}</Why> : undefined}>
              <div className="divide-y divide-border">
                {tier.map((p) => {
                  const rank = list.indexOf(p) + 1;
                  return (
                    <details key={p.id} className="py-1"><summary className="cursor-pointer list-none"><PlayerLine p={p}
                      sub={`${rank}. ${p.pos} · ${p.team}${league ? (rostered.has(p.id) ? " · rostered" : " · available") : ""}${(() => {
                        const prev = intel?.rosPrev[p.id], now = overall.get(p.id);
                        if (prev == null || now == null) return "";
                        const mv = prev - now;
                        return mv === 0 ? " · = vs last week" : ` · ${mv > 0 ? "▲" : "▼"}${Math.abs(mv)} vs last week`;
                      })()}`}
                      right={mode === "week" ? <span className="flex items-center gap-2"><MoveBadge p={p} /><span className="font-display text-sm tabular-nums">{p.week}</span></span> : <span className="flex items-center gap-2"><span className="text-[11px] text-muted-foreground">{p.perWeek}/wk</span><GradeChip score={p.value} /></span>} /></summary><p className="px-2 pb-2 text-xs text-muted-foreground">Season floor–ceiling {p.floor}–{p.ceiling} · {p.opp ? `vs ${p.opp}` : "Bye"} · Playoffs {p.playoffTotal} pts · {p.games} games played</p>{(p.why?.length || p.projMove) ? <div className="flex flex-wrap gap-1 px-2 pb-2">{p.projMove ? <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.projMove > 0 ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>{p.projMove > 0 ? "+" : ""}{p.projMove} pts since Tuesday</span> : null}{p.why?.map((w) => <span key={w} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{w}</span>)}</div> : null}</details>
                  );
                })}
              </div>
            </Card>
          ))}
        </>
      )}
    </ShareFrame>
  );
}

/** Spots moved at the position since the week's opening board. */
function MoveBadge({ p }: { p: LabPlayer }) {
  const m = p.rankMove ?? 0;
  if (!m) return <span className="text-[11px] text-muted-foreground">—</span>;
  return <span className={`text-[11px] font-bold tabular-nums ${m > 0 ? "text-success" : "text-destructive"}`}>{m > 0 ? "▲" : "▼"}{Math.abs(m)}</span>;
}
