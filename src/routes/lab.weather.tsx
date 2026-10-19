import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { isOut, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/weather")({
  head: () => ({
    meta: [
      { title: "Weather & Game Script — Lab | BB Sports" },
      { name: "description", content: "Wind, rain and big spreads that change volume this week." },
      { property: "og:title", content: "Weather & Game Script — Lab" },
      { property: "og:description", content: "Wind, rain and big spreads that change volume this week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WeatherPage,
});

/** Shared data gate for Lab boards. */
function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

function WeatherPage() {
  const { pool, intel, loading } = useBoard();
  if (loading || !pool) return <Loading />;
  const flags = B.gameFlags(intel);
  const hasData = (intel?.odds.length ?? 0) > 0;
  return (
    <ToolPage title="Weather & script" blurb={`Week ${pool.week}: games with wind 15+ mph, 50%+ rain chance or a 7+ point spread.`}>
      {!hasData ? <Empty>Flags show once this week's lines and forecasts are posted, usually by midweek.</Empty> : !flags.length ? <Empty>No weather or blowout flags this week.</Empty> : flags.map((g) => (
        <Card key={g.home} title={`${g.away} @ ${g.home}`}>{g.flags.map((f) => <p key={f} className="text-sm">• {f}</p>)}</Card>
      ))}
    </ToolPage>
  );
}
