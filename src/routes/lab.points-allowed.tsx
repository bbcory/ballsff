import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/points-allowed")({
  head: () => ({
    meta: [
      { title: "Points Allowed — Lab | BB Sports" },
      { name: "description", content: "Every defense ranked by fantasy points allowed to QB, RB, WR and TE." },
      { property: "og:title", content: "Points Allowed — Lab" },
      { property: "og:description", content: "Every defense ranked by fantasy points allowed to QB, RB, WR and TE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PointsAllowedPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function PointsAllowedPage() {
  const { intel, loading } = useBoard();
  const [pos, setPos] = useState("RB");
  const [win, setWin] = useState<"season" | "last3">("season");
  if (loading) return <Loading />;
  const list = B.pointsAllowedBoard(intel, pos, win);
  return (
    <ToolPage title="Points allowed" blurb="Average PPR points per game the defense gives up to the whole position group (all RBs combined, etc.). Top of the list is the softest matchup."
      chips={<><Chip active={win === "season"} onClick={() => setWin("season")}>Season</Chip><Chip active={win === "last3"} onClick={() => setWin("last3")}>Last 3</Chip><span className="mx-1 w-px shrink-0 bg-border" /><PosChips value={pos} onChange={setPos} /></>}>
      {!list.length ? <Empty>Defense rankings show once games are played.</Empty> : (
        <Card><div className="divide-y divide-border">{list.map((a, i) => (
          <div key={a.team} className="flex min-h-11 items-center gap-2">
            <RankNum n={i + 1} />
            <span className="w-12 font-display text-base">{a.team}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"><div className={`h-full rounded-full ${i < 8 ? "bg-success" : i >= list.length - 8 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.min(100, ((a[win] ?? 0) / (list[0]![win] || 1)) * 100)}%` }} /></div>
            <span className="w-14 text-right font-display text-base tabular-nums">{B.dash(a[win])}<span className="text-[9px] text-muted-foreground">/g</span></span>
            <span className="w-14 text-right text-[10px] text-muted-foreground">{win === "season" ? `L3 ${B.dash(a.last3)}` : `Szn ${B.dash(a.season)}`}</span>
          </div>
        ))}</div></Card>
      )}
    </ToolPage>
  );
}
