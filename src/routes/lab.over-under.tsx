import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/over-under")({
  head: () => ({
    meta: [
      { title: "Over/Understarted — Lab | BB Sports" },
      { name: "description", content: "Popular players who keep disappointing and low-owned players who keep delivering." },
      { property: "og:title", content: "Over/Understarted — Lab" },
      { property: "og:description", content: "Popular players who keep disappointing and low-owned players who keep delivering." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OverUnderPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function OverUnderPage() {
  const { pool, intel, loading } = useBoard();
  const [side, setSide] = useState<"over" | "under">("under");
  const r = useMemo(() => (pool ? B.overUnder(pool.players, intel) : { over: [], under: [] }), [pool, intel]);
  if (loading) return <Loading />;
  const list = r[side];
  return (
    <ToolPage title="Over / Under" blurb={intel?.started ? "Uses start % across ESPN leagues and weekly position finishes over the last 4 games." : "Uses roster % across ESPN leagues and weekly position finishes over the last 4 games."}
      chips={<><Chip active={side === "under"} onClick={() => setSide("under")}>Understarted</Chip><Chip active={side === "over"} onClick={() => setSide("over")}>Overstarted</Chip></>}>
      {!list.length ? <Empty>Shows once there are 3+ weeks of finishes and roster data.</Empty> : (
        <Card><div className="divide-y divide-border">{list.map((x) => (
          <PlayerLine key={x.player.id} p={x.player} sub={`${x.player.pos} finishes: ${x.finishes.map((f) => `${x.player.pos}${f}`).join(" · ")}`}
            right={<span className="text-right"><span className="block font-display text-lg tabular-nums">{x.rostered}%</span><span className="text-[9px] uppercase text-muted-foreground">{intel?.started ? "started" : "rostered"}</span></span>} />
        ))}</div></Card>
      )}
    </ToolPage>
  );
}
