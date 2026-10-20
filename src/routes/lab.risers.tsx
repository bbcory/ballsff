import { StatsStamp } from "@/components/lab/stats-stamp";
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { TrendingDown, TrendingUp } from "lucide-react";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { BigStat, Card, Chip, Empty, Loading, Note, PlayerLine, PosChips, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { ShiftBar } from "@/components/charts/kit";

export const Route = createFileRoute("/lab/risers")({
  head: () => ({
    meta: [
      { title: "Risers & Fallers — Lab | BB Sports" },
      { name: "description", content: "Players whose target or carry share is climbing or slipping, over the last week, 3, 5 games or the season." },
      { property: "og:title", content: "Risers & Fallers — Lab" },
      { property: "og:description", content: "Usage risers and fallers with snaps, red-zone looks, points and FAAB ranges." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RisersPage,
});

const WINDOWS: { v: B.MoverWindow; label: string }[] = [
  { v: 1, label: "Last week" },
  { v: 3, label: "Last 3" },
  { v: 5, label: "Last 5" },
  { v: 0, label: "Season" },
];

function RisersPage() {
  const lab = useLab();
  const intelQ = useLabIntel();
  const intel = intelQ.data ?? null;
  const { pool, free, league, useMyTeam } = lab;
  const [dir, setDir] = useState<"up" | "down">("up");
  const [win, setWin] = useState<B.MoverWindow>(1);
  const [pos, setPos] = useState("ALL");
  const [avail, setAvail] = useState(false);
  const budget = league?.teams.find((t) => t.id === league.myTeamId)?.faabLeft ?? 100;
  const list = useMemo(() => {
    if (!pool) return [];
    const base = useMyTeam ? free : pool.players;
    return B.usageMovers(base, intel, { window: win, dir, budget, weeksLeft: pool.weeksLeft });
  }, [pool, free, intel, win, dir, budget, useMyTeam]);
  if (lab.poolLoading || !pool || intelQ.isLoading) return <Loading />;
  const shown = list.filter((r) => (pos === "ALL" || r.player.pos === pos) && (!avail || (r.rostered ?? 0) < 50));
  const span = win === 1 ? `week ${intel?.lastWeek ?? "—"}` : win === 0 ? "the second half of his season" : `his last ${win} games`;
  return (
    <ToolPage title="Risers & Fallers" blurb={`Share of team targets or carries in ${span}, against the games before. Bigger roles lead to points; shrinking roles come first.`}
      chips={<>
        <Chip active={dir === "up"} onClick={() => setDir("up")}><TrendingUp className="mr-1 inline h-3.5 w-3.5" />Risers</Chip>
        <Chip active={dir === "down"} onClick={() => setDir("down")}><TrendingDown className="mr-1 inline h-3.5 w-3.5" />Fallers</Chip>
        <span className="mx-1 w-px shrink-0 bg-border" />
        {WINDOWS.map((w) => <Chip key={w.v} active={win === w.v} onClick={() => setWin(w.v)}>{w.label}</Chip>)}
        <span className="mx-1 w-px shrink-0 bg-border" />
        <PosChips value={pos} onChange={setPos} options={["ALL", "RB", "WR", "TE"]} />
        {dir === "up" && !useMyTeam && <Chip active={avail} onClick={() => setAvail(!avail)}>Usually available</Chip>}
      </>}>
      <StatsStamp />
      {!shown.length ? <Empty>{dir === "up" ? "No clear role jumps in this window." : "No clear role drops in this window."}</Empty> : shown.map((r) => {
        const up = dir === "up";
        return (
          <Card key={r.player.id} className="!p-2.5">
            <PlayerLine p={r.player}
              sub={`${r.player.pos} · ${r.player.team}${r.rostered !== null ? ` · ${Math.round(r.rostered)}% rostered` : ""}`}
              right={<span className="text-right"><span className={`block font-display text-xl leading-none tabular-nums ${up ? "text-success" : "text-destructive"}`}>{up ? "+" : ""}{r.jump}</span><span className="text-[9px] uppercase text-muted-foreground">{r.kind === "carries" ? "carry" : "target"} share</span></span>} />
            <div className="mt-1.5"><ShiftBar before={r.before} now={r.now} max={Math.max(40, r.before, r.now)} up={up} /></div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              <BigStat label="Pts / g" value={<span className="text-base">{r.ptsBefore}→{r.ptsNow}</span>} />
              <BigStat label="Snaps" value={<span className="text-base">{r.snapBefore === null && r.snapNow === null ? "—" : `${B.dash(r.snapBefore)}→${B.dash(r.snapNow, "%")}`}</span>} />
              <BigStat label="Touches / g" value={<span className="text-base">{r.touchesNow}</span>} />
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              <BigStat label="Air yd share" value={<span className="text-base">{B.dash(r.airNow, "%")}</span>} />
              <BigStat label="Red zone / g" value={<span className="text-base">{B.dash(r.rzNow)}</span>} />
              {up ? <BigStat label="FAAB" value={<span className="text-base">{r.faab.high ? `$${r.faab.low}–${r.faab.high}` : "$0"}</span>} tone="accent" /> : <BigStat label="Value" value={<span className="text-base">{r.player.value}</span>} />}
            </div>
            {r.note && <Note tone={r.note.startsWith("Lead") ? "good" : "warn"}>{r.note}</Note>}
          </Card>
        );
      })}
    </ToolPage>
  );
}
