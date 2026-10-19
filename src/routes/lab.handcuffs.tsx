import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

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
  const { pool, intel, loading, rostered, league } = useBoard();
  const [mine, setMine] = useState(false);
  const board = useMemo(() => (pool ? B.handcuffBoard(pool.players, intel) : []), [pool, intel]);
  if (loading) return <Loading />;
  const list = mine && league ? board.filter((h) => rostered.has(h.starter.id)) : board;
  return (
    <ToolPage title="Handcuffs" blurb="Sorted by the backup's weekly points if the starter misses time. Roles come from how carries are actually split."
      chips={<><Chip active={!mine} onClick={() => setMine(false)}>All teams</Chip>{league && <Chip active={mine} onClick={() => setMine(true)}>Rostered starters</Chip>}</>}>
      {!list.length ? <Empty>Handcuffs show once a few weeks of carry data are in.</Empty> : list.map((h, i) => (
        <Card key={h.starter.id} className="!p-2.5">
          <div className="flex items-center gap-2">
            <RankNum n={i + 1} />
            <div className="min-w-0 flex-1"><PlayerLine p={h.backup} sub={`Backs up ${h.starter.name} · ${h.backup.team}`} right={<span className="text-right"><span className="block font-display text-xl leading-none text-primary tabular-nums">{h.ifOut}</span><span className="text-[9px] uppercase text-muted-foreground">if starter out</span></span>} /></div>
          </div>
          <div className="mt-1 grid grid-cols-3 gap-1.5">
            <BigStat label="Carry share" value={B.dash(h.backupShare, "%")} />
            <BigStat label="Targets/g" value={B.dash(h.backupTgt)} />
            <BigStat label="Now" value={h.backup.perWeek} />
          </div>
          <p className="mt-2 text-[12px]">{h.reason}{h.third ? ` Also watch ${h.third.name}.` : ""}</p>
          {h.risk && <p className="mt-1 text-[11px] font-semibold text-warning">{h.risk}</p>}
        </Card>
      ))}
    </ToolPage>
  );
}
