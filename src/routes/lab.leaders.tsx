import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";

export const Route = createFileRoute("/lab/leaders")({
  head: () => ({
    meta: [
      { title: "Target & Touch Leaders — Lab | BB Sports" },
      { name: "description", content: "Weekly and season leaders for targets, air yards and carries." },
      { property: "og:title", content: "Target & Touch Leaders — Lab" },
      { property: "og:description", content: "Weekly and season leaders for targets, air yards and carries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeadersPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

const STATS: B.LeaderStat[] = ["tgt", "tgtShare", "air", "car", "carShare", "touches", "rz", "gl", "snap", "ppr"];

function LeadersPage() {
  const { pool, intel, loading } = useBoard();
  const [stat, setStat] = useState<B.LeaderStat>("tgt");
  const [win, setWin] = useState<B.LeaderWindow>(0);
  const [pos, setPos] = useState("ALL");
  const rows = useMemo(() => {
    const list = pool ? B.leaders(pool.players, intel, stat, win, pos) : [];
    // Rank counting stats per game so missed games don't bury a player.
    return B.LEADER_META[stat].total ? [...list].sort((a, b) => b.perGame - a.perGame) : list;
  }, [pool, intel, stat, win, pos]);
  if (loading) return <Loading />;
  const meta = B.LEADER_META[stat];
  const show = (r: (typeof rows)[number]) => (meta.total ? r.perGame : r.value);
  const top = rows[0] ? show(rows[0]) || 1 : 1;
  return (
    <ToolPage title="Leaders" blurb={`${meta.label} — ${win === 1 ? `week ${intel?.lastWeek ?? "—"}` : win === 3 ? "last 3 games" : "season"}. ${meta.total ? "Ranked per game, with totals in the bar." : "Average per game."} Arrows compare the window with his season pace.`}
      chips={<>{STATS.map((s) => <Chip key={s} active={stat === s} onClick={() => setStat(s)}>{B.LEADER_META[s].label}</Chip>)}</>}>
      <div className="mb-3 flex gap-1.5 overflow-x-auto">
        <Chip active={win === 0} onClick={() => setWin(0)}>Season</Chip><Chip active={win === 3} onClick={() => setWin(3)}>Last 3</Chip><Chip active={win === 1} onClick={() => setWin(1)}>Last week</Chip>
        <span className="mx-1 w-px shrink-0 bg-border" />
        <PosChips value={pos} onChange={setPos} options={["ALL", "QB", "RB", "WR", "TE"]} />
      </div>
      {!rows.length ? <Empty>Leaders show once games are played.</Empty> : (
        <Card>
          <div className="divide-y divide-border">{rows.map((r, i) => (
            <div key={r.player.id} className="py-1">
              <div className="flex items-center gap-1"><RankNum n={i + 1} /><div className="min-w-0 flex-1"><PlayerLine p={r.player}
                sub={`${r.player.pos} · ${r.player.team} · ${r.games}g · ${r.ppg} PPR/g`}
                right={<span className="text-right"><span className="flex items-center justify-end gap-1 font-display text-lg leading-none tabular-nums">{show(r)}{r.trend !== null && Math.abs(r.trend) >= 0.5 && (r.trend > 0 ? <ArrowUp className="h-3.5 w-3.5 text-success" /> : <ArrowDown className="h-3.5 w-3.5 text-destructive" />)}</span><span className="text-[9px] uppercase text-muted-foreground">{meta.total ? `${meta.unit}/g` : meta.unit}</span></span>} /></div></div>
              <div className="ml-7 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-lab" style={{ width: `${Math.max(4, (show(r) / top) * 100)}%` }} /></span>
                <span className="w-16 text-right text-[10px] tabular-nums text-muted-foreground">{meta.total ? `${r.value} tot` : ""}{r.trend !== null ? ` ${r.trend > 0 ? "+" : ""}${r.trend}` : ""}</span>
              </div>
            </div>
          ))}</div>
        </Card>
      )}
    </ToolPage>
  );
}
