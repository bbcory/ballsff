import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, Empty, Loading, PlayerLine, PosChips, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";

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
  const [pos, setPos] = useState("ALL");
  const r = useMemo(() => (pool ? B.overUnder(pool.players, intel) : { over: [], under: [] }), [pool, intel]);
  if (loading) return <Loading />;
  const list = r[side].filter((x) => pos === "ALL" || x.player.pos === pos);
  const src = intel?.started ? "start %" : "roster %";
  return (
    <ToolPage title="Over / Under" blurb="Who the crowd has wrong. We compare how often managers use a player with how often he actually finished as a startable player at his position over his last 4 games."
      chips={<><Chip active={side === "under"} onClick={() => setSide("under")}>Understarted</Chip><Chip active={side === "over"} onClick={() => setSide("over")}>Overstarted</Chip><span className="mx-1 w-px shrink-0 bg-border" /><PosChips value={pos} onChange={setPos} options={["ALL", "QB", "RB", "WR", "TE"]} /></>}>
      <Card title="How to read this">
        <ul className="space-y-1 text-[12px]">
          <li><b>Understarted</b> — produced like a starter in at least 2 of his last 4, but {intel?.started ? "started" : "rostered"} in 45% of ESPN leagues or fewer. Good pickups or bench-to-lineup candidates.</li>
          <li><b>Overstarted</b> — used in 70%+ of leagues but a startable finish in at most 1 of 4. Consider benching or selling.</li>
          <li>"Startable" = top 12 QB/TE, top 24 RB, top 30 WR that week. Uses {src} across ESPN leagues.</li>
        </ul>
      </Card>
      {!list.length ? <Empty>Shows once there are 3+ weeks of finishes and {src} data.</Empty> : list.map((x) => (
        <Card key={x.player.id} className="!p-2.5">
          <PlayerLine p={x.player} sub={`${x.player.pos} · ${x.player.team}${x.posRank ? ` · projects ${x.player.pos}${x.posRank} this week` : ""}`}
            right={<span className="text-right"><span className="block font-display text-lg leading-none tabular-nums">{Math.round(x.rostered)}%</span><span className="text-[9px] uppercase text-muted-foreground">{intel?.started ? "started" : "rostered"}</span></span>} />
          <div className="mt-1 flex gap-1">
            {x.finishes.map((f, i) => {
              const line = x.player.pos === "RB" ? 24 : x.player.pos === "WR" ? 30 : 12;
              return <span key={i} className={`flex-1 rounded-lg py-1 text-center text-[11px] font-bold tabular-nums ${f <= line ? "bg-success/15 text-success" : "bg-surface-2 text-muted-foreground"}`}>{x.player.pos}{f}</span>;
            })}
          </div>
          <ul className="mt-2 space-y-0.5 text-[12px]">{x.reasons.map((t) => <li key={t}>• {t}</li>)}</ul>
        </Card>
      ))}
    </ToolPage>
  );
}
