import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, Empty, Loading, PlayerLine, PosChips, ToolPage } from "@/components/lab/lab-ui";
import { TD_CARRYOVER, tdLuck, type TdLuck } from "@/lib/team-context";
import type { LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/td-luck")({
  head: () => ({
    meta: [
      { title: "Touchdown Luck — Expected TDs vs actual | BB Sports" },
      { name: "description", content: "Every player's touchdowns against what his carries and targets should have produced — who's due and who's running hot." },
      { property: "og:title", content: "Touchdown Luck — BB Sports" },
      { property: "og:description", content: "Expected touchdowns from where every carry and target happened, against real touchdowns." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TdLuckPage,
});

type View = "due" | "hot";
interface Row { player: LabPlayer; luck: TdLuck; rz: number; gl: number; carries: number; targets: number }

function TdLuckPage() {
  const { pool, poolLoading, rostered, league } = useLab();
  const intel = useLabIntel();
  const [view, setView] = useState<View>("due");
  const [pos, setPos] = useState("ALL");
  const [avail, setAvail] = useState(false);

  const rows = useMemo(() => {
    const sc = intel.data?.scoring;
    if (!pool || !sc) return [] as Row[];
    const out: Row[] = [];
    for (const p of pool.players) {
      if (!["RB", "WR", "TE", "QB"].includes(p.pos)) continue;
      const a = sc[p.id];
      if (!a || a.games < 3 || a.xTd < 1.5) continue;
      const luck = tdLuck(a);
      if (luck) out.push({ player: p, luck, rz: a.rz, gl: a.gl, carries: a.carries, targets: a.targets });
    }
    return out;
  }, [pool, intel.data]);

  if (poolLoading || !pool || intel.isLoading) return <Loading />;
  const hasLeague = !!league && league.provider !== "manual";
  const shown = rows
    .filter((r) => (pos === "ALL" || r.player.pos === pos) && (!avail || !rostered.has(r.player.id)))
    .filter((r) => (view === "due" ? r.luck.diff < 0 : r.luck.diff > 0))
    .sort((a, b) => (view === "due" ? a.luck.diff - b.luck.diff : b.luck.diff - a.luck.diff))
    .slice(0, 60);
  const keep = Math.round(TD_CARRYOVER * 100);

  return (
    <ToolPage
      title="Touchdown luck"
      blurb="Every carry and target is worth a share of a touchdown based on where it happened — a carry at the 1 scores about 58% of the time, one at midfield almost never. Add them up and you get the touchdowns a typical player would have scored with the same chances."
      chips={<>
        <Chip active={view === "due"} onClick={() => setView("due")}>Due for more</Chip>
        <Chip active={view === "hot"} onClick={() => setView("hot")}>Running hot</Chip>
        <span className="mx-1 w-px shrink-0 bg-border" />
        <PosChips value={pos} onChange={setPos} options={["ALL", "RB", "WR", "TE", "QB"]} />
        {hasLeague && <Chip active={avail} onClick={() => setAvail(!avail)}>Available</Chip>}
      </>}
    >
      {!intel.data?.scoring ? (
        <Empty>Touchdown chances load with the weekly play-by-play import. Check back after it runs.</Empty>
      ) : !shown.length ? (
        <Empty>No players match this filter.</Empty>
      ) : (
        <>
          <Card className="mb-3 !p-3">
            <h2 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">How to read this</h2>
            <ul className="space-y-1 text-[12px] leading-snug text-muted-foreground">
              <li><b className="text-foreground">TD vs expected</b> — real touchdowns against what his chances should have produced.</li>
              <li><b className="text-foreground">From here</b> — fantasy points per game his touchdowns should move going forward. Over five seasons of replays, only about {keep}% of a gap carries over — the rest was luck and evens out.</li>
              <li><b className="text-foreground">Red zone / goal line</b> — carries and targets inside the 20, and carries inside the 5. More of these means more touchdowns ahead, whatever he's scored so far.</li>
            </ul>
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{view === "due" ? "Buy-low targets: real chances, few touchdowns to show for it." : "Sell-high candidates: more touchdowns than their chances usually bring."}</p>
          </Card>
          <Card className="!p-2"><div className="divide-y divide-border">{shown.map((r) => (
            <div key={r.player.id} className="py-1">
              <PlayerLine
                p={r.player}
                sub={`${r.player.pos} · ${r.player.team || "FA"} · ${r.luck.td} TD vs ${r.luck.xTd} expected · ${r.luck.games} g`}
                right={<span className="text-right leading-none">
                  <span className={`block font-display text-base tabular-nums ${r.luck.ptsPerGame > 0 ? "text-success" : "text-destructive"}`}>{r.luck.ptsPerGame > 0 ? "+" : ""}{r.luck.ptsPerGame}</span>
                  <span className="text-[9px] uppercase text-muted-foreground">pts/g from here</span>
                </span>}
              />
              <div className="ml-11 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground">
                <span>{r.luck.diff > 0 ? "+" : ""}{r.luck.diff} TD vs expected</span>
                <span>{r.rz} red-zone chances</span>
                {r.gl > 0 && <span>{r.gl} goal-line carries</span>}
                <span>{r.carries} car · {r.targets} tgt</span>
              </div>
            </div>
          ))}</div></Card>
          <p className="mt-2 text-[10px] text-muted-foreground">Touchdown chances by yard line come from 2021–2025 nflverse play-by-play. Passing touchdowns aren't counted for QBs here — only their own runs.</p>
        </>
      )}
    </ToolPage>
  );
}
