import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/risers")({
  head: () => ({
    meta: [
      { title: "Waiver Risers — Lab | BB Sports" },
      { name: "description", content: "Players whose target or carry share jumped last week, with a FAAB range." },
      { property: "og:title", content: "Waiver Risers — Lab" },
      { property: "og:description", content: "Players whose target or carry share jumped last week, with a FAAB range." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RisersPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function RisersPage() {
  const { pool, intel, loading, free, league } = useBoard();
  const [pos, setPos] = useState("ALL");
  const budget = league?.teams.find((t) => t.id === league.myTeamId)?.faabLeft ?? 100;
  const list = useMemo(() => (pool ? B.waiverRisers(free.filter((p) => !league ? (intel?.rostered[p.id] ?? 0) < 60 : true), intel, budget, pool.weeksLeft) : []), [pool, free, intel, budget, league]);
  if (loading) return <Loading />;
  const shown = pos === "ALL" ? list : list.filter((r) => r.player.pos === pos);
  return (
    <ToolPage title="Waiver risers" blurb={`Biggest usage jumps in week ${intel?.lastWeek ?? "—"} vs the three weeks before.`}
      chips={<PosChips value={pos} onChange={setPos} options={["ALL", "RB", "WR", "TE"]} />}>
      {!shown.length ? <Empty>Risers appear after a week where a player's role clearly grows.</Empty> : shown.map((r) => (
        <Card key={r.player.id} className="!p-2.5">
          <PlayerLine p={r.player} right={<span className="text-right"><span className="block font-display text-xl leading-none text-success tabular-nums">+{r.jump}</span><span className="text-[9px] uppercase text-muted-foreground">{r.kind === "carries" ? "carry" : "target"} share</span></span>} />
          <div className="mt-1 grid grid-cols-4 gap-1.5">
            <BigStat label="Before" value={`${r.before}%`} />
            <BigStat label="Last week" value={`${r.now}%`} tone="good" />
            <BigStat label="Snaps" value={(() => { const v = B.snapPct(intel, r.player.id, intel?.lastWeek); return v === null ? "—" : `${v}%`; })()} />
            <BigStat label="FAAB" value={r.faab.high ? `$${r.faab.low}–${r.faab.high}` : "$0"} tone="accent" />
          </div>
        </Card>
      ))}
    </ToolPage>
  );
}
