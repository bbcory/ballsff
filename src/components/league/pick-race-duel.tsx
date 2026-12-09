/**
 * Matchup screen: "Race for the 1.01" (Dec 9, 2026, Cory: the two bottom teams were matched up
 * and he wanted to follow the race for the first pick live on their matchup). Shown only when
 * the two teams in this matchup are first and second in the race for the first rookie pick and
 * the league's order rule compares points (max potential points or total points).
 *
 * It reads the same numbers as the Pick Race screen (dynasty.server pickRace), which already
 * adds the week in progress: each team's season number so far, what this week has added, and
 * the gap. Under these rules the lower number holds the pick; winning the matchup does nothing.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Flag } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { pickRaceDuelQuery, pickRaceQuery } from "@/lib/dynasty-queries";
import type { PickRace, PickRaceRow } from "@/lib/pick-race";

const num = (text: string) => { const n = Number(String(text).replace(/,/g, "")); return Number.isFinite(n) ? n : null; };
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function PickRaceDuel({ leagueId, week, homeId, awayId }: { leagueId: string | null; week: number; homeId: string; awayId: string | null }) {
  const { activeLeague } = useActiveLeague();
  const on = Boolean(leagueId) && Boolean(activeLeague?.isDynasty) && Boolean(awayId);
  const q = useQuery({ ...pickRaceQuery(leagueId), enabled: on });
  const d = q.data as ({ enabled: true; week: number; liveNow: boolean; decided: boolean } & PickRace) | { enabled: false } | undefined;
  const top = d && d.enabled ? d.race.slice(0, 2) : [];
  const show = on && Boolean(d && d.enabled && d.week === week && (d.rule === "max_pf" || d.rule === "points")) && top.length === 2 && top.every((r) => r.teamId === homeId || r.teamId === awayId);
  // Where each team's week should land, with the waiver-level points that only reach the season total when the week is final.
  const est = useQuery(pickRaceDuelQuery(leagueId, homeId, awayId, show));
  if (!show || !d || !d.enabled) return null;
  const [lead, chase] = top as [PickRaceRow, PickRaceRow];
  const a = num(lead.value), b = num(chase.value);
  if (a == null || b == null) return null;
  const gap = Math.round((b - a) * 10) / 10;
  const what = d.rule === "max_pf" ? "max potential points" : "points";
  // How much of the gap this week has eaten into or added to: the bar is the leader's share of the two live adds plus the gap.
  const addLead = lead.liveAdd ?? 0, addChase = chase.liveAdd ?? 0;
  const startGap = Math.round((gap - addChase + addLead) * 10) / 10;
  const eLead = est.data?.teams[lead.teamId] ?? null, eChase = est.data?.teams[chase.teamId] ?? null;
  // Season totals before this week, plus each team's landing spot for the week.
  const endLead = eLead ? a - addLead + eLead.final : null, endChase = eChase ? b - addChase + eChase.final : null;
  const endGap = endLead != null && endChase != null ? Math.round((endChase - endLead) * 10) / 10 : null;

  return (
    <section className="mb-3 overflow-hidden rounded-2xl border border-primary/50 bg-card">
      <header className="flex items-center gap-2 border-b border-border bg-primary/10 px-3 py-2">
        <Flag className="h-4 w-4 shrink-0 text-primary" />
        <p className="min-w-0 flex-1 font-display text-lg uppercase leading-none">Race for the 1.01</p>
        {d.liveNow && <span className="rounded bg-destructive/15 px-1.5 text-[9px] font-black uppercase leading-4 tracking-wide text-destructive">Live</span>}
      </header>
      <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 p-3">
        <Side row={lead} holds what={what} />
        <div className="flex flex-col items-center justify-center px-1 text-center">
          <p className="num font-display text-3xl leading-none text-primary">{fmt(Math.abs(gap))}</p>
          <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{gap === 0 ? "level" : "apart"}</p>
        </div>
        <Side row={chase} what={what} />
      </div>
      <div className="border-t border-border px-3 py-2 text-[12px] leading-snug text-muted-foreground">
        <p>
          <span className="font-bold text-foreground">{lead.name}</span> holds the first pick with the lower total.{" "}
          {gap > 0 ? <><span className="font-bold text-foreground">{chase.name}</span> takes it by finishing more than {fmt(gap)} {what} below where {lead.name} finishes from here.</> : "The two are level: the worse record takes it."}
        </p>
        {endGap != null && (
          <p className="mt-1.5 rounded-lg border border-primary/40 bg-primary/5 px-2 py-1.5 text-foreground">
            <span className="font-bold">On pace at week's end:</span>{" "}
            {endGap === 0 ? "level" : <><span className="font-bold">{endGap > 0 ? lead.name : chase.name}</span> holds it by <span className="num font-bold">{fmt(Math.abs(endGap))}</span></>}.
            {" "}That counts projections for players still to play{(eLead?.fill ?? 0) + (eChase?.fill ?? 0) > 0 ? " and the waiver-level points below" : ""}.
          </p>
        )}
        {[[lead, eLead] as const, [chase, eChase] as const].filter(([, e]) => e && e.fill > 0).map(([r, e]) => (
          <p key={r.teamId} className="mt-1"><span className="font-bold text-foreground">{r.name}</span> gets <span className="num font-bold text-foreground">+{fmt(e!.fill)}</span> waiver-level points when the week is final, for {e!.fillSpots.length} {e!.fillSpots.length === 1 ? "spot" : "spots"} nobody on the roster can fill ({e!.fillSpots.join(", ")}). The total above doesn't show them yet.</p>
        ))}
        {(addLead > 0 || addChase > 0) && <p className="mt-1">The gap was {fmt(Math.abs(startGap))} when the week started. This week so far: {lead.name} +{fmt(addLead)}, {chase.name} +{fmt(addChase)}.</p>}
        <p className="mt-1">{d.rule === "max_pf" ? "Max potential points is each roster's best possible lineup, bench included. Who wins this matchup doesn't change it, and an empty or injured starting spot doesn't lower it." : "Fewest points holds the pick. A week with an empty spot or a starter who didn't play counts as that team's best possible score."}</p>
        <Link to={"/pick-race" as never} className="mt-1.5 inline-block text-[11px] font-bold text-primary">Open the full pick race</Link>
      </div>
    </section>
  );
}

function Side({ row, holds = false, what }: { row: PickRaceRow; holds?: boolean; what: string }) {
  return (
    <div className={`min-w-0 rounded-xl border p-2 text-center ${holds ? "border-primary/60 bg-primary/10" : "border-border bg-surface-2"}`}>
      <p className="truncate text-[12px] font-bold">{row.name}</p>
      <p className="num mt-1 font-display text-2xl leading-none">{row.value}</p>
      <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{what}</p>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        {row.liveAdd != null ? <>+{fmt(row.liveAdd)} this week</> : "Week not started"}
        {row.left != null ? <> · {row.left} left</> : null}
      </p>
      {row.first != null && <p className={`mt-1 text-[11px] font-bold ${holds ? "text-primary" : "text-foreground/80"}`}>{Math.round(row.first)}% to pick first</p>}
      {holds && <p className="mt-1 inline-block rounded bg-primary px-1.5 text-[9px] font-black uppercase leading-4 tracking-wide text-primary-foreground">Holds 1.01</p>}
    </div>
  );
}
