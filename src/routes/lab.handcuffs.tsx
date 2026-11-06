import { StatsStamp } from "@/components/lab/stats-stamp";
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, Note, PlayerLine, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { SplitBar } from "@/components/charts/kit";

export const Route = createFileRoute("/lab/handcuffs")({
  head: () => ({
    meta: [
      { title: "Handcuffs — Lab | BB Sports" },
      { name: "description", content: "Every team's lead RB with the backup ranked by what he'd score if the starter sits." },
      { property: "og:title", content: "Handcuffs — Lab" },
      { property: "og:description", content: "Every team's lead RB with the backup ranked by what he'd score if the starter sits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HandcuffsPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function HandcuffsPage() {
  const { pool, intel, loading, rostered, league, useMyTeam } = useBoard();
  const [view, setView] = useState<"all" | "now" | "mine">("all");
  const board = useMemo(() => (pool ? B.handcuffBoard(pool.players, intel, pool.weeksLeft) : []), [pool, intel]);
  if (loading) return <Loading />;
  const list = view === "now" ? board.filter((h) => h.startingNow) : view === "mine" && league ? board.filter((h) => rostered.has(h.starter.id)) : board;
  return (
    <ToolPage title="Handcuffs" blurb="Each team's lead back and who takes over if he sits. Fitted on 237 games a lead back missed over the last five-plus seasons: the next man up scores about 1.4× his usual output plus about a third of the gap to the starter, and lead backs miss about 1 game in 9. The list is ranked by the backup's expected points the rest of the way — his own weekly points, plus the bump in the games the lead should miss. Roles come from real carry and target share when healthy; players on IR are off the chart, so the next man up is the lead."
      chips={<><Chip active={view === "all"} onClick={() => setView("all")}>All teams</Chip><Chip active={view === "now"} onClick={() => setView("now")}>Starting now</Chip>{league && useMyTeam && <Chip active={view === "mine"} onClick={() => setView("mine")}>Rostered leads</Chip>}</>}>
      <StatsStamp />
      {!list.length ? <Empty>{view === "now" ? "No lead backs are out this week." : "Handcuffs show once a few weeks of carry data are in."}</Empty> : list.map((h, i) => (
        <Card key={h.starter.id} className="!p-2.5">
          <div className="flex items-center gap-2">
            <RankNum n={i + 1} />
            <div className="min-w-0 flex-1"><PlayerLine p={h.backup} sub={`${h.backup.team} · behind ${h.starter.name}`} right={<span className="text-right"><span className="block font-display text-xl leading-none text-primary tabular-nums">{h.ifOut}</span><span className="text-[9px] uppercase text-muted-foreground">est. pts/g if lead sits</span></span>} /></div>
          </div>
          <div className="mt-1.5"><SplitBar a={h.starterShare} b={h.backupShare} aLabel={h.starter.name.split(" ").slice(-1)[0]!} bLabel={h.backup.name.split(" ").slice(-1)[0]!} /></div>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            <BigStat label="Targets/g" value={B.dash(h.backupTgt)} />
            <BigStat label="Now /wk" value={h.backup.perWeek} />
            <BigStat label="Exp. starts" value={h.expStarts} />
            <BigStat label="Rest of season" value={h.rosValue} tone="accent" />
          </div>
          <p className="mt-2 text-[12px]">{h.reason}{h.third ? ` Also watch ${h.third.name}.` : ""}</p>
          {h.startingNow ? <Note tone="good">Starts this week — {h.starter.name} is {h.starter.injury.toLowerCase() || "out"}.</Note> : h.risk ? <Note>{h.risk}</Note> : null}
        </Card>
      ))}
    </ToolPage>
  );
}
