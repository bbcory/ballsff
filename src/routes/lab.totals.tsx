import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/totals")({
  head: () => ({
    meta: [
      { title: "Implied Totals — Lab | BB Sports" },
      { name: "description", content: "Each team's expected points from the game lines, with obvious stacks." },
      { property: "og:title", content: "Implied Totals — Lab" },
      { property: "og:description", content: "Each team's expected points from the game lines, with obvious stacks." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TotalsPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function TotalsPage() {
  const { pool, intel, loading } = useBoard();
  if (loading || !pool) return <Loading />;
  const rows = B.impliedTotals(intel, pool.players);
  return (
    <ToolPage title="Implied totals" blurb={`Week ${pool.week} team point totals from the betting lines. Higher means more scoring chances.`}>
      {!rows.length ? <Empty>Team totals show once this week's lines are posted.</Empty> : (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2">{rows.slice(0, 3).map((r) => <BigStat key={r.team} label={`${r.team} vs ${r.opp}`} value={r.implied} tone="accent" />)}</div>
          <Card><div className="divide-y divide-border">{rows.map((r, i) => (
            <div key={r.team} className="py-2">
              <div className="flex items-center gap-2"><RankNum n={i + 1} /><span className="font-display text-base">{r.team}</span><span className="text-[11px] text-muted-foreground">vs {r.opp} · O/U {B.dash(r.total)} · {r.spread === null ? "—" : r.spread > 0 ? `+${r.spread}` : r.spread}</span>{i < 4 && <span className="ml-auto rounded-full bg-success/15 px-2 py-0.5 text-[9px] font-bold uppercase text-success">Top</span>}<span className={`${i < 4 ? "" : "ml-auto"} font-display text-lg tabular-nums`}>{r.implied}</span></div>
              {r.stack && <p className="ml-8 text-[11px] text-primary">Stack: {r.stack}</p>}
            </div>
          ))}</div></Card>
        </>
      )}
    </ToolPage>
  );
}
