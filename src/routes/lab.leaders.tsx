import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/leaders")({
  head: () => ({
    meta: [
      { title: "Target & Touch Leaders — Lab | BB Sports" },
      { name: "description", content: "Weekly and season leaders for targets, air yards and carries." },
      { property: "og:title", content: "Target & Touch Leaders — Lab" },
      { property: "og:description", content: "Weekly and season leaders for targets, air yards and carries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeadersPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function LeadersPage() {
  const { pool, intel, loading } = useBoard();
  const [stat, setStat] = useState<B.LeaderStat>("tgt");
  const [win, setWin] = useState<"week" | "season">("season");
  const rows = useMemo(() => (pool ? B.leaders(pool.players, intel, stat, win) : []), [pool, intel, stat, win]);
  if (loading) return <Loading />;
  const unit = stat === "air" ? "% air yds" : stat === "tgt" ? "targets" : "carries";
  return (
    <ToolPage title="Leaders" blurb={`${win === "week" ? `Week ${intel?.lastWeek ?? "—"}` : "Season"} leaders. Red-zone and goal-line touches aren't in our feed yet, so they show a dash.`}
      chips={<><Chip active={stat === "tgt"} onClick={() => setStat("tgt")}>Targets</Chip><Chip active={stat === "air"} onClick={() => setStat("air")}>Air yards</Chip><Chip active={stat === "car"} onClick={() => setStat("car")}>Carries</Chip><span className="mx-1 w-px shrink-0 bg-border" /><Chip active={win === "season"} onClick={() => setWin("season")}>Season</Chip><Chip active={win === "week"} onClick={() => setWin("week")}>Last week</Chip></>}>
      <div className="mb-3 grid grid-cols-2 gap-2"><BigStat label="Red-zone touches" value="—" /><BigStat label="Goal-line carries" value="—" /></div>
      {!rows.length ? <Empty>Leaders show once games are played.</Empty> : (
        <Card><div className="divide-y divide-border">{rows.map((r, i) => (
          <div key={r.player.id} className="flex items-center gap-1"><RankNum n={i + 1} /><div className="min-w-0 flex-1"><PlayerLine p={r.player} right={<span className="text-right"><span className="block font-display text-lg tabular-nums">{r.value}</span><span className="text-[9px] uppercase text-muted-foreground">{unit}</span></span>} /></div></div>
        ))}</div></Card>
      )}
    </ToolPage>
  );
}
