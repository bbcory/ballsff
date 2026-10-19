import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/ros")({
  head: () => ({
    meta: [
      { title: "Rest of Season — Lab | BB Sports" },
      { name: "description", content: "Rest-of-season rankings with movement since last week." },
      { property: "og:title", content: "Rest of Season — Lab" },
      { property: "og:description", content: "Rest-of-season rankings with movement since last week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RosPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function RosPage() {
  const { pool, intel, loading, rostered, league } = useBoard();
  const [pos, setPos] = useState("ALL");
  const rows = useMemo(() => (pool ? B.rosRanks(pool.players) : []), [pool]);
  if (loading) return <Loading />;
  const hasPrev = Object.keys(intel?.rosPrev ?? {}).length > 0;
  const shown = (pos === "ALL" ? rows : rows.filter((r) => r.player.pos === pos)).slice(0, 150);
  return (
    <ToolPage title="Rest of season" blurb={hasPrev ? "Overall rank for the rest of the year by value in your format — position scarcity counts, so QBs sit lower in 1-QB leagues. Projected points per week shown under each name. Arrows show movement since last week." : "Overall rank for the rest of the year by value in your format — position scarcity counts, so QBs sit lower in 1-QB leagues. Projected points per week shown under each name. Weekly movement starts showing next week."}
      chips={<PosChips value={pos} onChange={setPos} options={["ALL", "QB", "RB", "WR", "TE"]} />}>
      <Card><div className="divide-y divide-border">{shown.map((r, i) => {
        const prev = intel?.rosPrev[r.player.id];
        const mv = prev ? prev - r.rank : null;
        return (
          <div key={r.player.id} className="flex items-center gap-1">
            <RankNum n={pos === "ALL" ? r.rank : i + 1} />
            <div className="min-w-0 flex-1"><PlayerLine p={r.player} sub={`${r.player.pos} · ${r.player.team || "FA"} · ${r.player.perWeek} proj pts/wk${league && rostered.has(r.player.id) ? " · rostered" : ""}`}
              right={<span className="flex items-center gap-2"><span className={`w-9 text-right text-[11px] font-bold tabular-nums ${mv && mv > 0 ? "text-success" : mv && mv < 0 ? "text-destructive" : "text-muted-foreground"}`}>{mv === null ? "—" : mv === 0 ? "=" : mv > 0 ? `▲${mv}` : `▼${-mv}`}</span><span className="w-9 text-right font-display text-base tabular-nums">{r.player.value}</span></span>} /></div>
          </div>
        );
      })}</div></Card>
    </ToolPage>
  );
}
