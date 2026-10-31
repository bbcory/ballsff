import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { SCORING_PRESETS, tiers } from "@/lib/lab";

export const Route = createFileRoute("/lab/ros")({
  head: () => ({
    meta: [
      { title: "Rest of Season — Lab | BB Sports" },
      { name: "description", content: "Rest-of-season rankings with movement since last week." },
      { property: "og:title", content: "Rest of Season — Lab" },
      { property: "og:description", content: "Rest-of-season rankings with movement since last week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RosPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function RosPage() {
  const { pool, intel, loading, rostered, league, preset, setPreset } = useBoard();
  const [pos, setPos] = useState("ALL");
  const rows = useMemo(() => (pool ? B.rosRanks(pool.players) : []), [pool]);
  if (loading) return <Loading />;
  const hasPrev = Object.keys(intel?.rosPrev ?? {}).length > 0;
  const shown = (pos === "ALL" ? rows : rows.filter((r) => r.player.pos === pos)).slice(0, 150);
  const tierGroups = tiers(shown.map((r) => r.player));
  return (
    <ToolPage title="Rest of season" blurb={hasPrev ? "Overall rank for the rest of the year by value in your format — position scarcity counts, so QBs sit lower in 1-QB leagues. Projected points per week shown under each name. Arrows show movement since last week." : "Overall rank for the rest of the year by value in your format — position scarcity counts, so QBs sit lower in 1-QB leagues. Projected points per week shown under each name. Weekly movement starts showing next week."}
      chips={null}>
      <div className="sticky top-0 z-10 mb-3 bg-background py-2"><PosChips value={pos} onChange={setPos} options={["ALL", "QB", "RB", "WR", "TE"]} />
        {!league ? <select aria-label="Scoring format" value={preset} onChange={(e) => setPreset(e.target.value)} className="mt-2 h-10 w-full rounded-xl border border-border bg-surface-1 px-2 text-xs">{SCORING_PRESETS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select> : <p className="text-xs text-muted-foreground">{league.name} scoring</p>}
      </div>
      <Card><div className="divide-y divide-border">{shown.map((r, i) => {
        const prev = intel?.rosPrev[r.player.id];
        const mv = prev ? prev - r.rank : null;
        return (
          <div key={r.player.id}>
            {tierGroups.some((t) => t[0]?.id === r.player.id) && <h3 className="bg-surface-2 px-2 py-2 text-xs font-bold">Tier {tierGroups.findIndex((t) => t[0]?.id === r.player.id) + 1} · {i === 0 ? "Top options" : "Next value band"}</h3>}
            <details><summary className="flex cursor-pointer list-none items-center gap-1">
            <RankNum n={pos === "ALL" ? r.rank : i + 1} />
            <div className="min-w-0 flex-1"><PlayerLine p={r.player} sub={`${r.player.pos} · ${r.player.team || "FA"} · ${r.player.perWeek} proj pts/wk${league && rostered.has(r.player.id) ? " · rostered" : ""}`}
              right={<span className="flex items-center gap-2"><span className={`w-9 text-right text-[11px] font-bold tabular-nums ${mv && mv > 0 ? "text-success" : mv && mv < 0 ? "text-destructive" : "text-muted-foreground"}`}>{mv === null ? "—" : mv === 0 ? "=" : mv > 0 ? `▲${mv}` : `▼${-mv}`}</span><span className="w-9 text-right font-display text-base tabular-nums">{r.player.value}</span></span>} /></div>
          </summary><p className="px-3 pb-3 text-xs text-muted-foreground">Season floor–ceiling {r.player.floor}–{r.player.ceiling} · This week {r.player.week} pts · Playoffs {r.player.playoffTotal} pts · {r.player.opp ? `vs ${r.player.opp}` : "Bye"}</p></details></div>
        );
      })}</div></Card>
    </ToolPage>
  );
}
