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

const tone = (rank: number, n: number) => (rank <= Math.round(n / 4) ? "bg-success/25 text-success" : rank > n - Math.round(n / 4) ? "bg-destructive/20 text-destructive" : "bg-surface-2 text-muted-foreground");

function SosPage() {
  const { pool, intel, loading, roster } = useBoard();
  const [pos, setPos] = useState("WR");
  const [po, setPo] = useState(false);
  const rows = useMemo(() => (pool ? B.strengthOfSchedule(intel, pos, pool.week, po ? pool.playoffWeeks : undefined) : []), [pool, intel, pos, po]);
  if (loading || !pool) return <Loading />;
  const mine = new Set(roster.filter((p) => p.pos === pos).map((p) => p.team));
  const n = rows.length;
  const leagueAvg = n ? rows.reduce((a, r) => a + r.ease, 0) / n : 0;
  const defs = new Set(rows.flatMap((r) => r.opps.map((o) => o.opp))).size || 32;
  return (
    <ToolPage title="Strength of schedule" blurb={`How easy each team's ${po ? "playoff" : "remaining"} schedule is for its ${pos}s. Every chip is one upcoming opponent — green gives up lots of ${pos} points, red shuts them down.`}
      chips={<><Chip active={!po} onClick={() => setPo(false)}>Rest of season</Chip><Chip active={po} onClick={() => setPo(true)}>Playoffs</Chip><span className="mx-1 w-px shrink-0 bg-border" /><PosChips value={pos} onChange={setPos} /></>}>
      {!rows.length ? <Empty>Schedule strength shows once defenses have played a few games.</Empty> : (
        <>
          <div className="mb-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><span className="rounded bg-success/25 px-1.5 py-0.5 font-bold text-success">Easy</span><span className="rounded bg-surface-2 px-1.5 py-0.5">Avg</span><span className="rounded bg-destructive/20 px-1.5 py-0.5 font-bold text-destructive">Tough</span></span>
            <span>@ = away · number = PPR/g allowed</span>
          </div>
          <Card className="!p-2"><div className="divide-y divide-border">{rows.map((r, i) => {
            const diff = Math.round((r.ease - leagueAvg) * 10) / 10;
            const label = i < Math.round(n / 4) ? "Easy" : i >= n - Math.round(n / 4) ? "Tough" : "Average";
            return (
              <div key={r.team} className={`py-2 ${mine.has(r.team) ? "-mx-2 bg-primary/10 px-2" : ""}`}>
                <div className="flex items-center gap-2">
                  <RankNum n={i + 1} />
                  <span className="font-display text-base">{r.team}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${tone(i + 1, n)}`}>{label}</span>
                  {mine.has(r.team) && <span className="text-[9px] font-bold uppercase text-primary">Your {pos}</span>}
                  <span className="ml-auto text-right leading-none">
                    <span className={`font-display text-base tabular-nums ${diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : ""}`}>{diff > 0 ? "+" : ""}{diff}</span>
                    <span className="block text-[9px] text-muted-foreground">pts/g vs avg</span>
                  </span>
                </div>
                <div className="mt-1.5 flex gap-1 overflow-x-auto pl-7">{r.opps.map((o) => (
                  <span key={o.week} className={`flex w-11 shrink-0 flex-col items-center rounded-md py-1 leading-none ${tone(o.rank, defs)}`}>
                    <span className="text-[8px] opacity-70">W{o.week}</span>
                    <span className="mt-0.5 text-[11px] font-bold">{o.home ? "" : "@"}{o.opp}</span>
                    <span className="mt-0.5 text-[9px] tabular-nums">{o.allowed}</span>
                  </span>
                ))}</div>
              </div>
            );
          })}</div></Card>
        </>
      )}
    </ToolPage>
  );
}
