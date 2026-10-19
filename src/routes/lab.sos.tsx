import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/sos")({
  head: () => ({
    meta: [
      { title: "Strength of Schedule — Lab | BB Sports" },
      { name: "description", content: "Remaining schedule difficulty by position for trades and playoffs." },
      { property: "og:title", content: "Strength of Schedule — Lab" },
      { property: "og:description", content: "Remaining schedule difficulty by position for trades and playoffs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SosPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function SosPage() {
  const { pool, intel, loading, roster } = useBoard();
  const [pos, setPos] = useState("WR");
  const [po, setPo] = useState(false);
  if (loading || !pool) return <Loading />;
  const rows = B.strengthOfSchedule(intel, pos, pool.week, po ? pool.playoffWeeks : undefined);
  const mine = new Set(roster.filter((p) => p.pos === pos).map((p) => p.team));
  const max = rows[0]?.ease || 1, min = rows[rows.length - 1]?.ease ?? 0;
  return (
    <ToolPage title="Strength of schedule" blurb="Average points opponents allow to this position. Top = easiest remaining schedule."
      chips={<><Chip active={!po} onClick={() => setPo(false)}>Rest of season</Chip><Chip active={po} onClick={() => setPo(true)}>Playoffs</Chip><span className="mx-1 w-px shrink-0 bg-border" /><PosChips value={pos} onChange={setPos} /></>}>
      {!rows.length ? <Empty>Schedule strength shows once defenses have played a few games.</Empty> : (
        <Card><div className="divide-y divide-border">{rows.map((r, i) => (
          <div key={r.team} className={`flex min-h-11 items-center gap-2 ${mine.has(r.team) ? "bg-primary/10" : ""}`}>
            <RankNum n={i + 1} /><span className="w-12 font-display text-base">{r.team}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"><div className={`h-full rounded-full ${i < 8 ? "bg-success" : i >= rows.length - 8 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${max === min ? 100 : 15 + ((r.ease - min) / (max - min)) * 85}%` }} /></div>
            <span className="w-12 text-right font-display tabular-nums">{r.ease}</span><span className="w-10 text-right text-[10px] text-muted-foreground">{r.games} g</span>
          </div>
        ))}</div></Card>
      )}
    </ToolPage>
  );
}
