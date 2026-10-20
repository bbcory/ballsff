import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { footballBreakouts } from "@/lib/breakout-model";
import { Card, Empty, PickupChip, PosChips, Loading, PageTitle, PlayerLine, Segmented, TeamToggle, Verdict, Why } from "@/components/lab/lab-ui";
import { bestPickups, dropCandidate, faabRange, myTeam, stashes, streamers, usuallyAvailable } from "@/lib/lab";
import { pickupGrade } from "@/lib/pickup-grade";
import { letter } from "@/lib/lab";
import { depthChart, positionRanks } from "@/lib/player-context";

export const Route = createFileRoute("/lab/waivers")({
  head: () => ({
    meta: [
      { title: "Waiver Wire Advice — Lab | BB Sports" },
      { name: "description", content: "The best players usually on waivers, breakouts, short-term stashes, streamers and FAAB ranges." },
      { property: "og:title", content: "Waiver Wire Advice — Lab" },
      { property: "og:description", content: "Pickups that are actually worth a roster spot, with context." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WaiversPage,
});

function WaiversPage() {
  const { pool, poolLoading, roster, slots, free, league, useMyTeam, scoring } = useLab();
  const intel = useLabIntel().data ?? null;
  const [tab, setTab] = useState<"best" | "breakouts" | "stream" | "stash">("best");
  const [pos, setPos] = useState("ALL");
  const team = myTeam(league);
  const roles = useMemo(() => (pool ? depthChart(pool.players, intel?.usage) : new Map()), [pool, intel]);
  const ranks = useMemo(() => (pool ? positionRanks(pool.players) : new Map<string, number>()), [pool]);
  const personal = useMyTeam && roster.length > 0;
  const picks = useMemo(() => (personal ? bestPickups(roster, free, slots, 20, { roles, ranks, scoring }) : []), [personal, roster, free, slots, roles, ranks, scoring]);
  const general = useMemo(() => (pool && !personal ? usuallyAvailable(pool.players, intel?.rostered ?? {}, scoring, roles) : []), [pool, personal, intel, scoring, roles]);
  const drop = useMemo(() => (personal ? dropCandidate(roster, slots, roles) : null), [personal, roster, slots, roles]);
  const pickupPool = personal ? free : (pool?.players ?? []).filter((p) => (intel?.rostered[p.id] ?? 100) < 50);
  const gains = new Map(picks.map((x) => [x.player.id, x.gain]));
  const matches = (p: { pos: string }) => pos === "ALL" || p.pos === pos;
  const grade = (p: Parameters<typeof pickupGrade>[0], group?: "stash" | "stream") => pickupGrade(p, pickupPool, { intel, players: pool?.players, gains: personal ? gains : undefined, group });
  if (poolLoading || !pool) return <Loading />;
  const budget = team?.faabLeft ?? null;
  return (
    <div>
      <PageTitle title="Waivers" sub={personal ? `Free agents in ${league!.name}, ranked by what they add to your lineup.` : "Players usually available (under 50% rostered on ESPN), graded against available players at their position."} />
      <TeamToggle what="your roster and league's free agents" />
      {personal && picks[0] && (
        <Verdict tone="good" title={`Grab ${picks[0].player.name}`}>
          Adds about {picks[0].gain} pts/week to your best lineup{drop ? `. ${drop.name} is your safest drop.` : "."}
        </Verdict>
      )}
      <Segmented value={tab} onChange={setTab} options={[{ value: "best", label: "Best adds" }, { value: "breakouts", label: "Breakouts" }, { value: "stream", label: "K / DEF" }, { value: "stash", label: "Stashes" }]} />
      <div className="my-3"><PosChips value={pos} onChange={setPos} options={["ALL", "QB", "RB", "WR", "TE", "K", "DEF"]} /></div>
      {tab === "best" && personal && (
        <Card title="Ranked by lineup gain" right={<Why>Each free agent is added to your roster and your best lineup is re-run on rest-of-season points. Skips players on IR, a third QB in one-QB leagues, and anyone who adds under half a point a week. Your starters' handcuffs are never suggested as drops.</Why>}>
          {picks.length === 0 ? <p className="text-sm text-muted-foreground">Nobody on your waiver wire is better than what you have. Hold your spot and your FAAB.</p> : (
            <div className="divide-y divide-border">
              {picks.filter((x) => matches(x.player)).map((x) => {
                const bid = budget !== null && league?.faabBudget ? faabRange(x.gain, budget, pool.weeksLeft) : null;
                return (
                  <div key={x.player.id}>
                    <PlayerLine p={x.player} sub={`${x.player.pos} · ${x.player.team} · ${x.player.perWeek}/wk${bid && bid.high > 0 ? ` · bid $${bid.low}–${bid.high}` : ""}`}
                      right={<span className="flex items-center gap-2"><span className="text-xs font-bold text-success">+{x.gain}</span><PickupChip grade={grade(x.player)} /></span>} />
                    <p className="pb-2 text-[11px] text-muted-foreground">+{x.gain} pts/wk · {bid ? `Bid $${bid.low}–${bid.high}` : "Bid unavailable"} · {x.note ?? grade(x.player).reasons[1]}</p>
                  </div>
                );
              })}
            </div>
          )}
          {budget !== null && <p className="mt-2 text-[11px] text-muted-foreground">You have ${budget} of FAAB left.</p>}
        </Card>
      )}
      {tab === "best" && !personal && (
        <Card title="Usually available" right={<Why>Players rostered in under half of ESPN leagues, only if they're worth a roster spot in this format — no backup QBs in one-QB leagues, no one on IR. Ordered by value above a replacement player.</Why>}>
          {general.length === 0 ? <p className="text-sm text-muted-foreground">No commonly available player is worth a spot right now.</p> : (
            <div className="divide-y divide-border">
              {general.filter((x) => matches(x.player)).map((x) => (
                <div key={x.player.id}>
                  <PlayerLine p={x.player} sub={`${x.player.pos}${ranks.get(x.player.id)} · ${x.player.team} · ${x.player.perWeek}/wk · ${Math.round(x.rostered)}% rostered`}
                    right={<PickupChip grade={grade(x.player)} />} />
                  <p className="pb-2 text-[11px] text-muted-foreground">{x.player.perWeek}/wk · Bid {budget !== null ? `$${faabRange(Math.max(0, x.player.perWeek), budget, pool.weeksLeft).low}–${faabRange(Math.max(0, x.player.perWeek), budget, pool.weeksLeft).high}` : "unavailable"} · {x.note ?? grade(x.player).reasons[1]}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
      {tab === "breakouts" && (
        <Card title="Breakout calls on waivers" right={<Link to="/lab/breakouts" className="text-[11px] font-semibold text-primary">All breakouts ›</Link>}>
          {(() => {
            const ids = new Set(pickupPool.map((p) => p.id));
            const b = footballBreakouts(pool.players, intel, "ros").filter((x) => ids.has(x.id) && matches(x.player)).sort((a, c) => c.score - a.score).slice(0, 10);
            return b.length ? <div className="divide-y divide-border">{b.map((x) => <PlayerLine key={x.id} p={x.player} sub={<>{`${x.pos}${x.nowRank} → ${x.pos}${x.ceilingRank} · `}<span className="font-semibold text-lab">Breakout · {x.tier === "long" ? "Long shot" : x.tier === "bold" ? "Bold" : "Safe"}</span></>} right={<PickupChip grade={grade(x.player)} />} />)}</div> : <Empty>No breakout calls among available players right now.</Empty>;
          })()}
        </Card>
      )}
      {tab === "stream" && (
        <>
          <Card title={`Defenses for week ${pool.week}`}><div className="divide-y divide-border">{streamers(pickupPool.length ? pickupPool : free, "DEF").filter(matches).map((p) => <PlayerLine key={p.id} p={p} right={<PickupChip grade={grade(p, "stream")} />} />)}</div></Card>
          <Card title={`Kickers for week ${pool.week}`}><div className="divide-y divide-border">{streamers(pickupPool.length ? pickupPool : free, "K").filter(matches).map((p) => <PlayerLine key={p.id} p={p} right={<PickupChip grade={grade(p, "stream")} />} />)}</div></Card>
        </>
      )}
      {tab === "stash" && (
        <Card title="Short-term stashes" right={<Why>Out this week but not on IR, and productive when healthy. Players on IR or out for the season are left off.</Why>}>
          {(() => { const s = stashes(pickupPool).filter(matches); return s.length ? <div className="divide-y divide-border">{s.map((p) => <PlayerLine key={p.id} p={p} sub={`${p.pos} · ${p.team} · ${p.injury}`} right={<PickupChip grade={grade(p, "stash")} />} />)}</div> : <Empty>No short-term injured player worth holding is available.</Empty>; })()}
        </Card>
      )}
      {drop && <Card title="Safest drop"><PlayerLine p={drop} sub={`Lowest-value bench player · ${drop.perWeek}/wk`} right={<PickupChip label="Keep value" grade={{ letter: letter(drop.value), score: drop.value, reasons: ["Overall roster value, not a pickup percentile.", "Lowest-value eligible bench option; review your depth before dropping."] }} />} /></Card>}
    </div>
  );
}
