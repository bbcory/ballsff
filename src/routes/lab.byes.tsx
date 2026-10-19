import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/byes")({
  head: () => ({
    meta: [
      { title: "Bye Planner — Lab | BB Sports" },
      { name: "description", content: "Who's on bye each week and the best available replacements." },
      { property: "og:title", content: "Bye Planner — Lab" },
      { property: "og:description", content: "Who's on bye each week and the best available replacements." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ByesPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function ByesPage() {
  const { pool, intel, loading, roster, free } = useBoard();
  const weeks = useMemo(() => (pool ? B.byeWeeks(intel, pool.week) : []), [pool, intel]);
  const [sel, setSel] = useState<number | null>(null);
  if (loading || !pool) return <Loading />;
  const cur = weeks.find((w) => w.week === (sel ?? weeks[0]?.week)) ?? null;
  const out = cur ? roster.filter((p) => cur.teams.includes(p.team)) : [];
  const needPos = [...new Set(out.map((p) => p.pos))];
  const repl = (pos: string) => free.filter((p) => p.pos === pos && cur && !cur.teams.includes(p.team) && !isOut(p.injury)).sort((a, b) => b.perWeek - a.perWeek).slice(0, 3);
  return (
    <ToolPage title="Bye planner" blurb="Pick a week to see byes, your affected players and the best free-agent fill-ins."
      chips={weeks.map((w) => <Chip key={w.week} active={cur?.week === w.week} onClick={() => setSel(w.week)}>Wk {w.week}</Chip>)}>
      {!cur ? <Empty>No more bye weeks on the schedule.</Empty> : (
        <>
          <Card title={`Week ${cur.week} byes`}><div className="flex flex-wrap gap-1.5">{cur.teams.map((t) => <span key={t} className="rounded-lg bg-surface-2 px-2.5 py-1 font-display text-sm">{t}</span>)}</div></Card>
          <Card title="Your players out">
            {!roster.length ? <p className="text-xs text-muted-foreground">Pick a team at the top to see your bye-week holes.</p> : !out.length ? <p className="text-sm text-success">Nobody on your roster is on bye.</p> : <div className="divide-y divide-border">{out.map((p) => <PlayerLine key={p.id} p={p} right={<span className="text-[11px] font-bold uppercase text-warning">Bye</span>} />)}</div>}
          </Card>
          {(needPos.length ? needPos : ["QB", "RB", "WR", "TE"]).map((pos) => (
            <Card key={pos} title={`Best ${pos} fill-ins`}><div className="divide-y divide-border">{repl(pos).map((p) => <PlayerLine key={p.id} p={p} right={<span className="font-display text-base tabular-nums">{p.perWeek}</span>} />)}</div></Card>
          ))}
        </>
      )}
    </ToolPage>
  );
}
