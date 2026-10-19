import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/boom-bust")({
  head: () => ({
    meta: [
      { title: "Boom/Bust — Lab | BB Sports" },
      { name: "description", content: "Highest floors and ceilings this week, plus the steadiest and most volatile players." },
      { property: "og:title", content: "Boom/Bust — Lab" },
      { property: "og:description", content: "Highest floors and ceilings this week, plus the steadiest and most volatile players." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BoomBustPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function BoomBustPage() {
  const { pool, intel, loading } = useBoard();
  const [pos, setPos] = useState("RB");
  const [view, setView] = useState<"floor" | "ceiling" | "steady" | "volatile">("ceiling");
  const rows = useMemo(() => {
    if (!pool) return [];
    const ps = pool.players.filter((p) => p.pos === pos && p.week > 0);
    if (view === "floor" || view === "ceiling") return ps.map((p) => ({ p, r: B.outcomeRange(p), v: null as ReturnType<typeof B.volatility> })).filter((x) => x.r[view] !== null).sort((a, b) => b.r[view]! - a.r[view]!).slice(0, 30);
    const withV = ps.map((p) => ({ p, r: B.outcomeRange(p), v: B.volatility(intel?.usage[p.id]) })).filter((x) => x.v && x.v.mean >= 8);
    return withV.sort((a, b) => (view === "steady" ? a.v!.cv - b.v!.cv : b.v!.cv - a.v!.cv)).slice(0, 30);
  }, [pool, intel, pos, view]);
  if (loading) return <Loading />;
  return (
    <ToolPage title="Boom / Bust" blurb="Floor and ceiling are this week's projection scaled by his bad and great games. Steadiness uses the last 4 games."
      chips={<><Chip active={view === "ceiling"} onClick={() => setView("ceiling")}>Ceiling</Chip><Chip active={view === "floor"} onClick={() => setView("floor")}>Floor</Chip><Chip active={view === "steady"} onClick={() => setView("steady")}>Steadiest</Chip><Chip active={view === "volatile"} onClick={() => setView("volatile")}>Volatile</Chip><span className="mx-1 w-px shrink-0 bg-border" /><PosChips value={pos} onChange={setPos} /></>}>
      {!rows.length ? <Empty>Needs a few games of data at this position.</Empty> : (
        <Card><div className="divide-y divide-border">{rows.map((x, i) => (
          <div key={x.p.id} className="flex items-center gap-1"><RankNum n={i + 1} /><div className="min-w-0 flex-1"><PlayerLine p={x.p}
            sub={x.v ? `Last 4: ${x.v.games.join(" · ")}` : `${x.p.pos} · ${x.p.opp ? `vs ${x.p.opp}` : "bye"} · proj ${x.p.week}`}
            right={<span className="font-display text-lg tabular-nums">{x.v ? `±${x.v.sd}` : B.dash(x.r[view as "floor" | "ceiling"])}</span>} /></div></div>
        ))}</div></Card>
      )}
    </ToolPage>
  );
}
