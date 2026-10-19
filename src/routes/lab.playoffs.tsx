import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab } from "@/components/lab/lab-context";
import { Card, Loading, MatchupDot, PageTitle, PlayerLine, Segmented, Verdict, Why } from "@/components/lab/lab-ui";
import { playoffStrength, scheduleBoard, type LabPlayer } from "@/lib/lab";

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

const POS = ["ALL", "QB", "RB", "WR", "TE", "DEF"] as const;

function Cells({ p }: { p: LabPlayer }) {
  return (
    <div className="flex gap-1">
      {p.playoff.map((c) => (
        <span key={c.week} className="flex w-12 flex-col items-center rounded-lg bg-surface-2 py-1 text-[10px] leading-tight">
          <span className="text-muted-foreground">Wk {c.week}</span>
          <span className="flex items-center gap-0.5 font-semibold">{c.opp ? `${c.home ? "" : "@"}${c.opp}` : "BYE"} <MatchupDot grade={c.grade} /></span>
          <span className="tabular-nums">{c.proj}</span>
        </span>
      ))}
    </div>
  );
}

function PlayoffsPage() {
  const { pool, poolLoading, roster, rostered, league } = useLab();
  const [tab, setTab] = useState<"mine" | "best" | "stream">(roster.length ? "mine" : "best");
  const [pos, setPos] = useState<(typeof POS)[number]>("ALL");
  const [who, setWho] = useState<"all" | "available" | "rostered">("all");
  const best = useMemo(() => scheduleBoard((pool?.players ?? []).filter((p) => p.pos !== "K"))
    .filter(({ p }) => (pos === "ALL" ? p.pos !== "DEF" : p.pos === pos))
    .filter(({ p }) => who === "all" || !league || (who === "available" ? !rostered.has(p.id) : rostered.has(p.id)))
    .slice(0, 50), [pool, pos, who, rostered, league]);
  if (poolLoading || !pool) return <Loading />;
  const mine = [...roster].sort((a, b) => playoffStrength(b) - playoffStrength(a));
  const top = mine[0];
  const defs = (pool.players ?? []).filter((p) => p.pos === "DEF" && (!league || !rostered.has(p.id)));
  return (
    <div>
      <PageTitle title="Playoffs" sub="Fantasy weeks 15–17. Dots: green easy, red hard." />
      <Segmented value={tab} onChange={setTab} options={[...(roster.length ? [{ value: "mine" as const, label: "My players" }] : []), { value: "best", label: "Best schedules" }, { value: "stream", label: "DEF by week" }]} />
      {tab === "mine" && (
        <>
          {top && <Verdict tone="good" title={`${top.name} has your best playoff outlook`}>{top.playoffTotal} projected points over weeks 15–17.</Verdict>}
          <Card title="Your roster" right={<Why>Each week is his rest-of-season weekly rate adjusted for how many points that defense allows to his position. Sorted by skill and schedule together.</Why>}>
            <div className="divide-y divide-border">{mine.map((p) => <div key={p.id} className="py-1"><PlayerLine p={p} right={<span className="font-display text-sm tabular-nums">{p.playoffTotal}</span>} /><Cells p={p} /></div>)}</div>
          </Card>
        </>
      )}
      {tab === "best" && (
        <>
          <div className="mb-2 flex gap-1 overflow-x-auto">{POS.map((p) => <button key={p} type="button" onClick={() => setPos(p)} className={`h-8 min-w-11 shrink-0 rounded-full border px-3 text-xs font-semibold ${pos === p ? "border-lab bg-lab/15 text-lab" : "border-border text-muted-foreground"}`}>{p === "ALL" ? "Flex" : p}</button>)}</div>
          {league && <Segmented value={who} onChange={setWho} options={[{ value: "all", label: "Everyone" }, { value: "available", label: "Available" }, { value: "rostered", label: "Rostered" }]} />}
          <Card title="Easiest playoff schedules" right={<Why>Sorted mostly by how soft the week 15–17 defenses are. Only players projected as weekly starters at their position qualify, so a backup with an easy slate never shows up. Projection breaks close calls.</Why>}>
            <div className="divide-y divide-border">{best.map(({ p }, i) => <div key={p.id} className="py-1"><PlayerLine p={p} sub={`${i + 1}. ${p.pos} · ${p.team} · schedule ${p.schedule}/100`} right={<span className="font-display text-sm tabular-nums">{p.playoffTotal}</span>} /><Cells p={p} /></div>)}</div>
          </Card>
        </>
      )}
      {tab === "stream" && pool.playoffWeeks.map((w) => (
        <Card key={w} title={`Week ${w} defenses${league ? " (available)" : ""}`}>
          <div className="divide-y divide-border">
            {[...defs].filter((d) => d.playoff.find((c) => c.week === w)?.opp).sort((a, b) => (b.playoff.find((c) => c.week === w)?.proj ?? 0) - (a.playoff.find((c) => c.week === w)?.proj ?? 0)).slice(0, 5).map((d) => {
              const c = d.playoff.find((x) => x.week === w)!;
              return <PlayerLine key={d.id} p={d} sub={`${c.home ? "vs" : "@"} ${c.opp}`} right={<span className="font-display text-sm tabular-nums">{c.proj}</span>} />;
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}
