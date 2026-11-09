import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/range")({
  validateSearch: (s: Record<string, unknown>): { player?: string } => (typeof s["player"] === "string" && s["player"].length <= 64 ? { player: s["player"] } : {}),
  head: () => ({
    meta: [
      { title: "Range of Outcomes — Lab | BB Sports" },
      { name: "description", content: "Floor, median and ceiling for key players this week." },
      { property: "og:title", content: "Range of Outcomes — Lab" },
      { property: "og:description", content: "Floor, median and ceiling for key players this week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RangePage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function RangePage() {
  const { pool, loading, roster, byId } = useBoard();
  const { player } = Route.useSearch();
  // Opened for one player (from Search): start on his position and keep him in the list, highlighted.
  const focus = player ? byId.get(player) ?? null : null;
  const [pos, setPos] = useState<string | null>(null);
  const shownPos = pos ?? (focus && ["QB", "RB", "WR", "TE"].includes(focus.pos) ? focus.pos : roster.length ? "MINE" : "RB");
  if (loading || !pool) return <Loading />;
  const top30 = (shownPos === "MINE" ? roster : pool.players.filter((p) => p.pos === shownPos)).filter((p) => p.week > 0).sort((a, b) => b.week - a.week).slice(0, 30);
  const list = focus && focus.pos === shownPos && !top30.some((p) => p.id === focus.id) ? [...top30, focus] : top30;
  const top = Math.max(1, ...list.map((p) => B.outcomeRange(p).ceiling ?? p.week));
  return (
    <ToolPage title="Range of outcomes" blurb="Bar runs floor to ceiling; the mark is our projection. Dashes mean too few games to judge."
      chips={<>{roster.length > 0 && <Chip active={shownPos === "MINE"} onClick={() => setPos("MINE")}>My team</Chip>}<PosChips value={shownPos} onChange={setPos} /></>}>
      {!list.length ? <Empty>Pick a position to see ranges.</Empty> : (
        <Card><div className="divide-y divide-border">{list.map((p) => {
          const r = B.outcomeRange(p);
          const L = ((r.floor ?? r.median) / top) * 100, R = ((r.ceiling ?? r.median) / top) * 100, M = (r.median / top) * 100;
          return (
            <div key={p.id} className={`py-1.5 ${focus?.id === p.id ? "-mx-3 bg-lab/10 px-3" : ""}`}>
              <PlayerLine p={p} right={<span className="flex gap-3 text-right font-display tabular-nums"><span className="text-sm text-muted-foreground">{B.dash(r.floor)}</span><span className="text-base">{r.median}</span><span className="text-sm text-success">{B.dash(r.ceiling)}</span></span>} />
              <div className="relative ml-11 h-2 rounded-full bg-surface-2"><div className="absolute h-full rounded-full bg-primary/40" style={{ left: `${L}%`, width: `${Math.max(2, R - L)}%` }} /><div className="absolute -top-0.5 h-3 w-1 rounded bg-primary" style={{ left: `${M}%` }} /></div>
            </div>
          );
        })}</div></Card>
      )}
    </ToolPage>
  );
}
