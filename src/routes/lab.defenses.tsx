import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, Empty, Loading, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";

export const Route = createFileRoute("/lab/defenses")({
  head: () => ({
    meta: [
      { title: "Defense Streams — Week-by-week D/ST rankings | BB Sports" },
      { name: "description", content: "Every defense ranked by projection this week and the weeks ahead, so you can stream or hold the right D/ST." },
      { property: "og:title", content: "Defense Streams — Week-by-week D/ST rankings" },
      { property: "og:description", content: "Every defense ranked by projection this week and the weeks ahead." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DefensesPage,
});

const LAST_WEEK = 17; // fantasy championship week
type Sort = 1 | 3 | 5 | "next";

function DefensesPage() {
  const { pool, poolLoading, roster, free, league } = useLab();
  const intel = useLabIntel();
  const [sort, setSort] = useState<Sort>(1);
  const [freeOnly, setFreeOnly] = useState(false);

  const fromWeek = pool?.week ?? 1;
  const WEEKS = Math.max(1, LAST_WEEK - fromWeek + 1);
  const win = sort === "next" ? 1 : sort;
  const rows = useMemo(() => (pool ? B.defenseStreams(pool.players, intel.data ?? null, fromWeek, WEEKS, win) : []), [pool, intel.data, fromWeek, WEEKS, win]);

  // Rank inside each week so every column reads on its own.
  const weekRank = useMemo(() => {
    const out = new Map<string, number>();
    for (let i = 0; i < WEEKS; i++) {
      rows.filter((r) => r.cells[i]?.proj !== null).sort((a, b) => b.cells[i]!.proj! - a.cells[i]!.proj!).forEach((r, k) => out.set(`${r.team}|${i}`, k + 1));
    }
    return out;
  }, [rows, WEEKS]);

  if (poolLoading || !pool || intel.isLoading) return <Loading />;
  const mine = new Set(roster.filter((p) => p.pos === "DEF").map((p) => p.team));
  const freeIds = new Set(free.filter((p) => p.pos === "DEF").map((p) => p.id));
  const hasLeague = !!league && league.provider !== "manual";
  const shown = rows.filter((r) => !freeOnly || freeIds.has(r.player.id)).sort((a, b) => sort === "next" ? (b.cells[1]?.proj ?? -1) - (a.cells[1]?.proj ?? -1) : b.window - a.window);
  const n = rows.length || 32;
  const maxOpp = rows.find((r) => r.cells.some((c) => c.oppOf))?.cells.find((c) => c.oppOf)?.oppOf ?? 32;
  const matchTone = (rank: number | null | undefined, of: number | undefined) => !rank || !of ? "bg-surface-2/50 text-muted-foreground" : rank <= 8 ? "bg-success/25 text-success" : rank > of - 8 ? "bg-destructive/20 text-destructive" : "bg-surface-2 text-muted-foreground";
  const tone = (rank: number | undefined) => !rank ? "bg-surface-2/50 text-muted-foreground" : rank <= 8 ? "bg-success/25 text-success" : rank > n - 8 ? "bg-destructive/20 text-destructive" : "bg-surface-2 text-foreground";

  return (
    <ToolPage
      title="Defense streams"
      blurb={`Every defense ranked week by week. Week ${fromWeek} uses this week's projection; later weeks are estimates from each defense's scoring and how many points its opponent's offense gives up to defenses.`}
      chips={<>
        <Chip active={sort === 1} onClick={() => setSort(1)}>This week</Chip>
        <Chip active={sort === "next"} onClick={() => setSort("next")}>Next week</Chip>
        <Chip active={sort === 3} onClick={() => setSort(3)}>Next 3</Chip>
        <Chip active={sort === 5} onClick={() => setSort(5)}>Next 5</Chip>
        {hasLeague && <><span className="mx-1 w-px shrink-0 bg-border" /><Chip active={freeOnly} onClick={() => setFreeOnly((v) => !v)}>Available</Chip></>}
      </>}
    >
      {!shown.length ? <Empty>{freeOnly ? "No free-agent defenses found in your league." : "Defense projections show once the week's numbers are in."}</Empty> : (
        <>
          <Card className="mb-3 !p-3">
            <h2 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">How to read this</h2>
            <ul className="space-y-1 text-[12px] leading-snug text-muted-foreground">
              <li><b className="text-foreground">Big number</b> — projected D/ST points for {sort === 1 ? `Week ${fromWeek}` : sort === "next" ? `Week ${fromWeek + 1}` : `the next ${sort} weeks combined`}. The list is sorted by it.</li>
              <li><b className="text-foreground">Each box</b> — one week: the opponent (@ = away), projected points, and the <b className="text-foreground">matchup rank</b>.</li>
              <li><b className="text-foreground">Matchup rank</b> — how good that opponent is to play against, out of {maxOpp}. <b className="text-success">1/{maxOpp}</b> is the offense that gives up the most points to defenses (sacks, turnovers, low scoring); <b className="text-destructive">{maxOpp}/{maxOpp}</b> is the toughest.</li>
              <li><b className="text-foreground">ppg</b> — what the defense has scored per game this season. Outlined boxes are the weeks counted in the big number.</li>
            </ul>
            <div className="mt-2 flex flex-wrap items-center gap-1 text-[10px]"><span className="rounded bg-success/25 px-1.5 py-0.5 font-bold text-success">Great matchup (top 8)</span><span className="rounded bg-surface-2 px-1.5 py-0.5">Average</span><span className="rounded bg-destructive/20 px-1.5 py-0.5 font-bold text-destructive">Tough (bottom 8)</span></div>
          </Card>
          <Card className="!p-2"><div className="divide-y divide-border">{shown.map((r, i) => (
            <div key={r.team} className={`py-2 ${mine.has(r.team) ? "-mx-2 bg-primary/10 px-2" : ""}`}>
              <div className="flex items-center gap-2">
                <RankNum n={i + 1} />
                <span className="font-display text-base">{r.team}</span>
                {mine.has(r.team) && <span className="text-[9px] font-bold uppercase text-primary">Yours</span>}
                {hasLeague && freeIds.has(r.player.id) && <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-success">Free</span>}
                <span className="text-[10px] text-muted-foreground">{r.ppg} ppg</span>
                <span className="ml-auto text-right leading-none">
                  <span className="font-display text-base tabular-nums">{sort === "next" ? (r.cells[1]?.proj ?? "—") : r.window}</span>
                  <span className="block text-[9px] text-muted-foreground">{sort === 1 ? `Wk ${fromWeek}` : sort === "next" ? `Wk ${fromWeek + 1}` : `next ${sort}`}</span>
                </span>
              </div>
              <div className="mt-1.5 flex gap-1 overflow-x-auto pl-7">{r.cells.map((c, k) => (
                <span key={c.week} className={`flex w-14 shrink-0 flex-col items-center rounded-md py-1 leading-none ${c.source === "bye" ? "bg-surface-2/40 text-muted-foreground" : matchTone(c.oppRank, c.oppOf)} ${(sort === "next" ? k === 1 : k < sort) ? "ring-1 ring-primary/50" : ""}`}>
                  <span className="text-[8px] opacity-70">W{c.week}{c.source === "projection" ? " · proj" : ""}</span>
                  <span className="mt-0.5 text-[11px] font-bold">{c.source === "bye" ? "BYE" : `${c.home ? "" : "@"}${c.opp}`}</span>
                  <span className="mt-0.5 text-[10px] font-semibold tabular-nums text-foreground">{c.source === "bye" ? "—" : c.proj ?? "—"}<span className="text-[8px] font-normal text-muted-foreground">{c.proj !== null && c.source !== "bye" ? " pts" : ""}</span></span>
                  {c.source !== "bye" && <span className="mt-0.5 text-[9px] font-bold tabular-nums">{c.oppRank ? `${c.oppRank}/${c.oppOf}` : "—"}</span>}
                </span>
              ))}</div>
            </div>
          ))}</div></Card>
          <p className="mt-2 text-[10px] text-muted-foreground">"proj" = this week's official projection. Later weeks are estimates and shift as games are played; dashes mean we don't have enough games to judge.</p>
        </>
      )}
    </ToolPage>
  );
}
