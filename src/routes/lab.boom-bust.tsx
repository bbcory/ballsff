import { StatsStamp } from "@/components/lab/stats-stamp";
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage, WeekBars } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";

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
  const [pos, setPos] = useState("WR");
  const [view, setView] = useState<"ceiling" | "floor" | "steady" | "volatile">("ceiling");
  const rows = useMemo(() => {
    if (!pool) return [];
    const ps = pool.players.filter((p) => p.pos === pos && p.week > 0);
    const withP = ps.map((p) => ({ p, r: B.outcomeRange(p), prof: B.boomBustProfile(p, intel) })).filter((x) => x.prof && x.prof.mean >= (pos === "TE" ? 5 : 7));
    const key = (x: (typeof withP)[number]) =>
      view === "ceiling" ? (x.r.ceiling ?? 0) : view === "floor" ? (x.r.floor ?? 0) : view === "steady" ? x.prof!.consistency * 10 - x.prof!.busts : x.prof!.booms * 10 + x.prof!.busts * 5;
    return withP.sort((a, b) => key(b) - key(a)).slice(0, 25);
  }, [pool, intel, pos, view]);
  if (loading) return <Loading />;
  const line = B.USEFUL_LINE[pos] ?? 12;
  return (
    <ToolPage title="Boom / Bust" blurb={`This week's range plus every game this season. Green bars are booms, red are busts; the dashed line is a useful ${pos} start (${line} pts).`}
      chips={<><Chip active={view === "ceiling"} onClick={() => setView("ceiling")}>Ceiling</Chip><Chip active={view === "floor"} onClick={() => setView("floor")}>Floor</Chip><Chip active={view === "steady"} onClick={() => setView("steady")}>Steadiest</Chip><Chip active={view === "volatile"} onClick={() => setView("volatile")}>Boom-or-bust</Chip><span className="mx-1 w-px shrink-0 bg-border" /><PosChips value={pos} onChange={setPos} /></>}>
      <StatsStamp />
      {!rows.length ? <Empty>Needs a few games of data at this position.</Empty> : rows.map((x, i) => (
        <Card key={x.p.id} className="!p-2.5">
          <div className="flex items-center gap-1"><RankNum n={i + 1} /><div className="min-w-0 flex-1"><PlayerLine p={x.p}
            sub={`${x.p.opp ? `vs ${x.p.opp}` : "bye"} · proj ${x.p.week}`}
            right={<span className="text-right"><span className="block font-display text-lg leading-none tabular-nums">{B.dash(x.r.floor)}–{B.dash(x.r.ceiling)}</span><span className="text-[9px] uppercase text-muted-foreground">this week</span></span>} /></div></div>
          <WeekBars weeks={x.prof!.weeks} line={line} />
          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            <BigStat label="Avg" value={<span className="text-base">{x.prof!.mean}</span>} />
            <BigStat label="Useful starts" value={<span className="text-base">{x.prof!.consistency}%</span>} tone={x.prof!.consistency >= 70 ? "good" : x.prof!.consistency < 40 ? "bad" : undefined} />
            <BigStat label="Booms / busts" value={<span className="text-base">{x.prof!.booms} / {x.prof!.busts}</span>} />
            <BigStat label="TD-driven" value={<span className="text-base">{x.prof!.tdDependence === null ? "—" : `${x.prof!.tdDependence > 0 ? "+" : ""}${x.prof!.tdDependence}%`}</span>} />
          </div>
          <p className="mt-1.5 text-[12px]">{x.prof!.driver}{x.prof!.airShare !== null ? ` Air-yard share ${x.prof!.airShare}%.` : ""}</p>
        </Card>
      ))}
    </ToolPage>
  );
}
