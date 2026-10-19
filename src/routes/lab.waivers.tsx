import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab } from "@/components/lab/lab-context";
import { Card, GradeChip, Loading, NeedTeam, PageTitle, PlayerLine, Segmented, Verdict, Why } from "@/components/lab/lab-ui";
import { bestPickups, breakouts, dropCandidate, faabRange, myTeam, stashes, streamers } from "@/lib/lab";

export const Route = createFileRoute("/lab/waivers")({
  head: () => ({
    meta: [
      { title: "Waiver Wire Advice — Lab | BB Sports" },
      { name: "description", content: "The best pickups for your roster, breakouts, stashes, streamers and FAAB bid ranges." },
      { property: "og:title", content: "Waiver Wire Advice — Lab" },
      { property: "og:description", content: "Pickups ranked by how much they help your lineup." },
    ],
  }),
  component: WaiversPage,
});

function WaiversPage() {
  const { pool, poolLoading, roster, slots, free, league } = useLab();
  const [tab, setTab] = useState<"best" | "breakouts" | "stream" | "stash">("best");
  const team = myTeam(league);
  const picks = useMemo(() => (roster.length ? bestPickups(roster, free, slots, 25) : []), [roster, free, slots]);
  const drop = useMemo(() => (roster.length ? dropCandidate(roster, slots) : null), [roster, slots]);
  if (poolLoading || !pool) return <Loading />;
  if (!league || !roster.length) return <div><PageTitle title="Waivers" /><NeedTeam what="pickups for your roster" /></div>;
  const manual = league.provider === "manual";
  const budget = team?.faabLeft ?? null;
  return (
    <div>
      <PageTitle title="Waivers" sub={manual ? "Manual team: everyone not on your roster counts as available." : `Free agents in ${league.name}.`} />
      {picks[0] && (
        <Verdict tone="good" title={`Grab ${picks[0].player.name}`}>
          Adds about {picks[0].gain} pts/week to your best lineup{drop ? `. Drop ${drop.name} if you need the spot.` : "."}
        </Verdict>
      )}
      <Segmented value={tab} onChange={setTab} options={[{ value: "best", label: "Best for you" }, { value: "breakouts", label: "Breakouts" }, { value: "stream", label: "K / DEF" }, { value: "stash", label: "Stashes" }]} />
      {tab === "best" && (
        <Card title="Ranked by lineup gain" right={<Why>We add each free agent to your roster and re-run your best lineup using rest-of-season weekly points. Players who are out or on IR are under Stashes instead.</Why>}>
          {picks.length === 0 && <p className="text-sm text-muted-foreground">No free agent beats your starters right now.</p>}
          <div className="divide-y divide-border">
            {picks.map((x) => {
              const bid = budget !== null && league.faabBudget ? faabRange(x.gain, budget, pool.weeksLeft) : null;
              return (
                <PlayerLine key={x.player.id} p={x.player} sub={`${x.player.pos} · ${x.player.team} · ${x.player.perWeek}/wk${bid && bid.high > 0 ? ` · bid $${bid.low}–${bid.high}` : ""}`}
                  right={<span className="flex items-center gap-2"><span className="text-xs font-bold text-success">+{x.gain}</span><GradeChip score={x.player.value} /></span>} />
              );
            })}
          </div>
          {budget !== null && <p className="mt-2 text-[11px] text-muted-foreground">You have ${budget} of FAAB left.</p>}
        </Card>
      )}
      {tab === "breakouts" && (
        <Card title="Projections rising">
          <div className="divide-y divide-border">{breakouts(free).map((p) => <PlayerLine key={p.id} p={p} right={<span className="text-xs font-bold text-success">+{p.trend}</span>} />)}</div>
        </Card>
      )}
      {tab === "stream" && (
        <>
          <Card title={`Defenses for week ${pool.week}`}><div className="divide-y divide-border">{streamers(free, "DEF").map((p) => <PlayerLine key={p.id} p={p} right={<span className="font-display text-sm tabular-nums">{p.week}</span>} />)}</div></Card>
          <Card title={`Kickers for week ${pool.week}`}><div className="divide-y divide-border">{streamers(free, "K").map((p) => <PlayerLine key={p.id} p={p} right={<span className="font-display text-sm tabular-nums">{p.week}</span>} />)}</div></Card>
        </>
      )}
      {tab === "stash" && (
        <Card title="Injured players worth stashing" right={<Why>Out or on IR now, but they scored well when healthy. Best if you have an open IR spot.</Why>}>
          <div className="divide-y divide-border">{stashes(free).map((p) => <PlayerLine key={p.id} p={p} right={<span className="text-xs text-muted-foreground">{p.ppg} ppg</span>} />)}</div>
        </Card>
      )}
      {drop && <Card title="Who to drop"><PlayerLine p={drop} sub={`Lowest-value bench player · ${drop.perWeek}/wk`} right={<GradeChip score={drop.value} />} /></Card>}
    </div>
  );
}
