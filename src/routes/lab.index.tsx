import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, ChevronRight, MessageCircleQuestion, Search, Sparkles, TrendingUp, Users, Vote } from "lucide-react";
import { LAB_TOOLS } from "@/components/lab/lab-tools";
import { LAB_WORKSPACES, workspaceTools } from "@/components/lab/lab-workspaces";
import { buildForecasts, forecastBoard, type Forecast } from "@/lib/prediction-engine";
import { playoffDefenseBoard } from "@/lib/stream-plan";
import { PlayerPhoto } from "@/components/creator/player-photo";
import { usageMoves, TREND_LABEL, fmt } from "@/lib/trends-board";

import { supabase } from "@/integrations/supabase/client";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import * as B from "@/lib/lab-boards";
import { BigStat, Card, GradeChip, LoadError, PlayerLine, Verdict } from "@/components/lab/lab-ui";
import { ActInLeague, appLeagueId } from "@/components/lab/league-actions";
import { useOpenPlayer } from "@/lib/player-sheet";
import { bestLineup, bestPickups, isOnIr, isOut, myTeam, playoffLabel, type LabPlayer } from "@/lib/lab";
import { LAB_DAILY_SPORTS } from "@/lib/lab-daily";

export const Route = createFileRoute("/lab/")({
  head: () => ({
    meta: [
      { title: "Lab Home — Your fantasy to-do list | BB Sports" },
      { name: "description", content: "This week's to-dos, your top moves and what other managers are asking." },
      { property: "og:title", content: "Lab Home — Your fantasy to-do list" },
      { property: "og:description", content: "This week's to-dos, your top moves and what other managers are asking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LabHome,
});

function LabHome() {
  const { league, roster, slots, free, pool, poolLoading, poolError, leagueLoading, useMyTeam, refetch } = useLab();
  const team = myTeam(league);
  const openPlayer = useOpenPlayer();

  const intel = useMemo(() => {
    if (!pool || !roster.length) return null;
    const best = bestLineup(roster, slots);
    const starters = new Set(team?.starters.length ? team.starters : best.slots.map((s) => s.player?.id).filter(Boolean) as string[]);
    const starting = roster.filter((p) => starters.has(p.id));
    const todos: { tone: "bad" | "ok"; text: string; to: string }[] = [];
    for (const p of starting) {
      if (isOut(p.injury)) todos.push({ tone: "bad", text: `${p.name} is ${p.injury} — replace him in your lineup.`, to: "/lab/start-sit" });
      else if (!p.opp) todos.push({ tone: "bad", text: `${p.name} is on bye this week.`, to: "/lab/start-sit" });
      else if (p.injury) todos.push({ tone: "ok", text: `${p.name} is ${p.injury}. Check news before kickoff.`, to: "/status" });
    }
    for (const p of roster.filter((x) => !starters.has(x.id) && isOnIr(x.injury))) todos.push({ tone: "ok", text: `${p.name} could go to an IR spot if your league has one.`, to: "/lab/waivers" });
    const curTotal = starting.reduce((s, p) => s + p.week, 0);
    const lineupGain = team?.starters.length ? Math.round((best.total - curTotal) * 10) / 10 : 0;
    const pickup = league && league.provider !== "manual" ? bestPickups(roster, free, slots, 1)[0] ?? null : null;
    return { todos, lineupGain, pickup, best };
  }, [pool, roster, slots, team, free, league]);

  const trending = useQuery({
    queryKey: ["lab", "trending"],
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
      const { data } = await supabase.from("lab_trending").select("kind, key, label, hits").gte("day", since).order("hits", { ascending: false }).limit(60);
      const agg = new Map<string, { kind: string; key: string; label: string; hits: number }>();
      for (const r of data ?? []) { const k = `${r.kind}:${r.key}`; const cur = agg.get(k); if (cur) cur.hits += r.hits; else agg.set(k, { ...r }); }
      return [...agg.values()].sort((a, b) => b.hits - a.hits);
    },
    staleTime: 5 * 60_000,
  });

  const board = useLabIntel().data ?? null;
  // The prediction engine is the heaviest thing on this screen: run it once and share it.
  const forecasts = useMemo(() => (pool ? buildForecasts(pool.players, board) : []), [pool, board]);
  const buyLow = useMemo(() => forecastBoard(forecasts, "buy_low", "ALL", 1, "starter")[0], [forecasts]);
  const preview = useMemo(() => {
    if (!pool) return {};
    const cuff = B.handcuffBoard(pool.players, board)[0];
    const riser = B.waiverRisers(pool.players, board)[0];
    const tot = B.impliedTotals(board, pool.players)[0];
    const bye = B.byeWeeks(board, pool.week)[0];
    const tt = buyLow;
    const ros = B.rosRanks(pool.players)[0];
    const lead = B.leaders(pool.players, board, "tgt", "season")[0];
    const pa = B.pointsAllowedBoard(board, "RB", "season")[0];
    const mv = usageMoves(pool.players, board, "ALL", 1)[0];
    const last = (n?: string) => n?.split(" ").slice(-1)[0];
    return {
      risers: riser ? `${last(riser.player.name)} +${riser.jump}%` : null,
      handcuffs: cuff ? `${last(cuff.backup.name)} · ${cuff.ifOut}` : null,
      totals: tot ? `${tot.team} ${tot.implied}` : null,
      byes: bye ? `Wk ${bye.week}: ${bye.teams.length} teams` : null,
      "trade-targets": tt ? `Buy ${last(tt.player.name)}` : null,
      ros: ros ? `#1 ${last(ros.player.name)}` : null,
      leaders: lead ? `${last(lead.player.name)} ${lead.value} tgt` : null,
      "points-allowed": pa ? `Softest vs RB: ${pa.team}` : null,
      trends: mv ? `${last(mv.player.name)} ${TREND_LABEL[mv.key].toLowerCase()} ${fmt(mv.key, mv.before)} → ${fmt(mv.key, mv.now)}` : null,
      waivers: intel?.pickup ? `Add ${last(intel.pickup.player.name)}` : null,
      "start-sit": intel && intel.lineupGain > 0.5 ? `+${intel.lineupGain} available` : null,
    } as Record<string, string | null>;
  }, [pool, board, intel, buyLow]);

  const spotlight = useMemo(() => {
    if (!pool) return [];
    const out: { to: string; kicker: string; title: string; sub: string }[] = [];
    const tt = buyLow;
    if (tt) out.push({ to: "/lab/trade-targets", kicker: "Buy low", title: tt.player.name, sub: `${tt.player.pos} · ${tt.player.team}` });
    const riser = B.waiverRisers(pool.players, board)[0];
    if (riser) out.push({ to: "/lab/risers", kicker: "Top riser", title: riser.player.name, sub: `Usage +${riser.jump}%` });
    const tot = B.impliedTotals(board, pool.players)[0];
    if (tot) out.push({ to: "/lab/totals", kicker: "Highest total", title: tot.team, sub: `${tot.implied} implied points` });
    const cuff = B.handcuffBoard(pool.players, board)[0];
    if (cuff) out.push({ to: "/lab/handcuffs", kicker: "Top handcuff", title: cuff.backup.name, sub: `If out: ${cuff.ifOut}` });
    return out;
  }, [pool, board, buyLow]);

  // Never block the home screen: tools render instantly, data fills in as it arrives.
  const warming = (poolLoading || leagueLoading) && !poolError;
  const projTotal = intel ? Math.round(intel.best.total * 10) / 10 : null;
  const leagueId = appLeagueId(league);

  return (
    <div>
      <div className="-mx-3 mb-3 flex gap-1.5 overflow-x-auto px-3">
        <span className="flex h-8 shrink-0 items-center rounded-full border border-lab bg-lab px-3 text-[11px] font-semibold text-background">Football</span>
        {LAB_DAILY_SPORTS.map((s) => (
          <Link key={s.key} to="/lab/sport/$sport" params={{ sport: s.key }} search={{}} className="flex h-8 shrink-0 items-center rounded-full border border-border bg-surface-2 px-3 text-[11px] font-semibold text-muted-foreground">{s.label}</Link>
        ))}
      </div>
      <Link to="/lab/search" className="mb-3 flex h-12 items-center gap-2 rounded-2xl border border-primary/40 bg-surface-1 px-3 text-sm text-muted-foreground shadow-[var(--shadow-glow)]">
        <Search className="h-4 w-4 text-primary" /> Search players, tools or ask a question
      </Link>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {[
          { to: "/lab/ask", label: "Ask the Lab", icon: MessageCircleQuestion },
          { to: "/lab/polls", label: "Friend polls", icon: Vote },
          { to: "/lab/leagues", label: "My leagues", icon: Users },
        ].map((l) => (
          <Link key={l.to} to={l.to} search={{} as never} className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-1 text-[11px] font-semibold">
            <l.icon className="h-3.5 w-3.5 text-lab" />{l.label}
          </Link>
        ))}
      </div>
      {poolError && !pool && <LoadError message={poolError} onRetry={refetch} />}

      <section className="mb-5 border-y border-border py-4 [html[data-design=premium]_&]:panel [html[data-design=premium]_&]:px-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">This week</h2>
          <span className="text-[11px] text-muted-foreground">Week {pool?.week ?? "—"}</span>
        </div>
        {warming && !intel ? (
          <div className="grid grid-cols-3 gap-2" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-surface-2" />)}
          </div>
        ) : league && useMyTeam && intel ? (
          <div className="grid grid-cols-3 gap-2">
            <BigStat label="Projected" value={projTotal ?? "—"} />
            <BigStat label="Lineup gain" value={intel.lineupGain > 0.5 ? `+${intel.lineupGain}` : "0"} tone={intel.lineupGain > 0.5 ? "good" : undefined} />
            <BigStat label="Top pickup" value={intel.pickup ? `+${intel.pickup.gain}` : "—"} tone="accent" />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3"><div><p className="font-mono text-xl">{pool?.players.length ?? "—"}</p><p className="text-[10px] uppercase text-muted-foreground">Player pool</p></div><div><p className="font-mono text-xl">W{board?.lastWeek ?? "—"}</p><p className="text-[10px] uppercase text-muted-foreground">History through</p></div><div><p className="font-mono text-xl">{playoffLabel(pool?.playoffWeeks, true).replace(/^Wks? /, "")}</p><p className="text-[10px] uppercase text-muted-foreground">Playoff weeks</p></div></div>
        )}
        {league && intel && (intel.todos.length > 0 || intel.lineupGain > 0.5) && (
          <ul className="mt-3 space-y-1.5 border-t border-border/60 pt-2">
            {intel.lineupGain > 0.5 && <li className="flex items-start gap-2 text-[13px]"><CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><span>Swap starters to gain about <b>{intel.lineupGain}</b>. <Link to="/lab/start-sit" search={{ ids: undefined }} className="font-semibold text-primary">See swaps</Link>{leagueId && <> · <ActInLeague league={league} action={{ kind: "lineup" }} className="inline-flex items-center gap-0.5 font-semibold text-primary">Set lineup</ActInLeague></>}</span></li>}
            {intel.todos.slice(0, 4).map((t, i) => <li key={i}><Link to={t.to} search={{} as never} className="flex items-start gap-2 text-[13px]"><AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${t.tone === "bad" ? "text-destructive" : "text-warning"}`} /><span className="flex-1">{t.text}</span><ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /></Link></li>)}
          </ul>
        )}
      </section>

      {league && useMyTeam && (
        <section className="mb-4 border-b border-border pb-3 [html[data-design=premium]_&]:panel [html[data-design=premium]_&]:px-4 [html[data-design=premium]_&]:pt-3">
          <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Week {pool?.week ?? "—"} checklist</h2>
          {[
            { to: "/lab/start-sit", label: "Set your lineup", sub: intel && intel.lineupGain > 0.5 ? `+${intel.lineupGain} pts available` : "Lineup looks optimal" },
            { to: "/lab/waivers", label: "Review waiver targets", sub: intel?.pickup ? `Best: ${intel.pickup.player.name}${intel.pickup.drop ? `, drop ${intel.pickup.drop.name}` : ""} (+${intel.pickup.gain})` : "For your roster's needs" },
            { to: "/lab/trade", label: "Check trade ideas", sub: "Grade an offer before you accept" },
            { to: "/status", label: "Injuries on your team", sub: intel ? `${intel.todos.filter((t) => t.to === "/status" || t.tone === "bad").length} to review` : "Check the report" },
          ].map((i) => (
            <Link key={i.to} to={i.to} search={{} as never} className="flex h-12 items-center gap-3 border-b border-border last:border-0">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{i.label}</span><span className="block truncate text-[11px] text-muted-foreground">{i.sub}</span></span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </section>
      )}
      {!league && !warming && <Link to="/lab/leagues" className="mb-4 flex min-h-11 items-center justify-between border-b border-border text-sm font-semibold text-lab">Add your league<ChevronRight className="h-4 w-4" /></Link>}

      {!warming && league && !roster.length && <Verdict tone="bad" title="We couldn't find your players">Open My leagues and check which team is yours.</Verdict>}

      <FeaturedTools preview={preview} />
      <Spotlight items={spotlight} />
      <DecisionBrief players={pool?.players ?? []} forecasts={forecasts} weeks={pool?.playoffWeeks ?? [15, 16, 17]} />
      <section className="mt-6"><h2 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Research workspaces</h2><div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 desk:grid-cols-3">{LAB_WORKSPACES.filter((w) => w.key !== "trade").map((w) => <section key={w.key} className="border-t-2 border-lab/40 pt-3"><Link to={w.to} className="flex items-center gap-2"><w.icon className="h-5 w-5 text-lab" /><h3 className="text-lg font-semibold">{w.label}</h3><ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" /></Link><p className="mt-1 text-xs text-muted-foreground">{w.detail}</p><div className="mt-2 flex flex-wrap gap-1">{workspaceTools(w).map((t) => <Link key={t.key} to={t.to} className="min-h-9 rounded-md px-2 py-2 text-xs font-semibold hover:bg-surface-2">{t.label}</Link>)}</div></section>)}</div></section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Card title={<span className="inline-flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" /> Trending</span>}>
          {(trending.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Nothing trending yet this week.</p> : (
            <ul className="space-y-1">{(trending.data ?? []).slice(0, 5).map((t, i) => (
              <li key={`${t.kind}:${t.key}`}>
                {(() => {
                  const inner = <>
                    <span className="shrink-0 rounded bg-surface-2 px-1 text-[9px] font-bold uppercase text-muted-foreground">{t.kind === "trade" ? "Trade" : t.kind === "question" ? "Ask" : "Player"}</span>
                    <span className="min-w-0 flex-1 truncate">{t.label}</span>
                    {i < 2 && t.hits >= 3 && <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase text-destructive">Hot</span>}
                    <span className="shrink-0 text-[11px] text-muted-foreground">{t.hits} {t.hits === 1 ? "look" : "looks"}</span>
                  </>;
                  const cls = "flex w-full items-center gap-2 py-0.5 text-left text-[13px]";
                  if (t.kind === "trade") return <Link to="/lab/trade" search={{ give: t.key.split(">")[0]?.split("+").join(",") || undefined, get: t.key.split(">")[1]?.split("+").join(",") || undefined }} className={cls}>{inner}</Link>;
                  if (t.kind === "question") return <Link to="/lab/ask" search={{ q: t.label.slice(0, 200) }} className={cls}>{inner}</Link>;
                  return <button type="button" onClick={() => openPlayer(t.key)} className={cls}>{inner}</button>;
                })()}
              </li>
            ))}</ul>
          )}
        </Card>
        {pool && (
          <Card title={<span className="inline-flex items-center gap-1"><Sparkles className="h-3.5 w-3.5" /> Rising projections</span>}>
            <div className="divide-y divide-border">
              {[...pool.players].filter((p) => p.pos !== "K" && p.pos !== "DEF").sort((a, b) => b.trend - a.trend).slice(0, 4).map((p) => (
                <PlayerLine key={p.id} p={p} right={<span className="flex items-center gap-2"><span className="text-xs font-bold text-success">+{p.trend}</span><GradeChip score={p.value} /></span>} />
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function FeaturedTools({ preview }: { preview: Record<string, string | null> }) {
  return (
    <section className="mb-4">
      <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">Quick decisions</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {LAB_TOOLS.filter((t) => ["trade", "start-sit", "waivers", "graphs"].includes(t.key)).map((t) => (
          <Link key={t.key} to={t.to} className="flex min-h-24 flex-col justify-between gap-3 rounded-md border border-border bg-surface-1 p-3 hover:border-lab/50 [html[data-design=premium]_&]:rounded-2xl [html[data-design=premium]_&]:bg-surface-2/60">
            <t.icon className="h-5 w-5 text-lab" />
            <span className="min-w-0">
              <span className="block font-display text-lg uppercase leading-none">{t.label}</span>
              <span className="mt-1 block truncate text-[11px] text-muted-foreground">{preview[t.key] ?? t.blurb}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function DecisionBrief({ players, forecasts, weeks }: { players: LabPlayer[]; forecasts: Forecast[]; weeks: number[] }) {
  const picks = useMemo(() => forecastBoard(forecasts, "breakout", "ALL", 3, "starter"), [forecasts]);
  const defense = useMemo(() => playoffDefenseBoard(players, weeks)[0], [players, weeks]);
  if (!players.length) return null;
  return <section className="mt-5 border-y border-border py-4 [html[data-design=premium]_&]:panel [html[data-design=premium]_&]:px-4"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold [html[data-design=premium]_&]:text-[11.5px] [html[data-design=premium]_&]:uppercase [html[data-design=premium]_&]:tracking-[0.2em] [html[data-design=premium]_&]:text-primary">Research brief</h2><Link to="/lab/breakouts" className="text-xs font-semibold text-lab">All model picks →</Link></div><div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_240px]"><div className="divide-y divide-border">{picks.map((f) => <Link key={f.id} to="/lab/breakouts" className="flex items-center gap-3 py-3"><PlayerPhoto player={f.player} className="h-11 w-11 shrink-0" /><span className="min-w-0"><span className="block text-sm font-semibold">{f.player.name}</span><span className="mt-1 block text-xs text-muted-foreground">{f.support[0]?.detail ?? `${f.confidence}% evidence confidence`}</span></span></Link>)}{!picks.length && <p className="py-3 text-xs text-muted-foreground">No starter-level breakout calls qualify right now.</p>}</div><Link to="/lab/defenses" className="border-l-2 border-lab pl-4"><p className="text-[10px] uppercase text-muted-foreground">Playoff defense schedule</p><p className="mt-2 font-display text-3xl">{defense?.team ?? "—"}</p><p className="mt-1 font-mono text-sm text-lab">{defense ? `${defense.schedule}/100 · ${defense.playoffTotal} pts` : "No playoff evidence"}</p><div className="mt-3 flex flex-wrap gap-2">{defense?.playoff.map((c) => <span key={c.week} className="text-[10px] text-muted-foreground">W{c.week} {c.opp ?? "BYE"}</span>)}</div></Link></div></section>;
}

function Spotlight({ items }: { items: { to: string; kicker: string; title: string; sub: string }[] }) {
  if (!items.length) return null;
  return (
    <section className="mb-4">
      <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Spotlight</h2>
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
        {items.map((i) => (
          <Link key={i.kicker} to={i.to} className="w-40 shrink-0 rounded-2xl border border-border bg-surface-1 p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wide text-primary">{i.kicker}</span>
            <span className="mt-1 block truncate text-sm font-semibold">{i.title}</span>
            <span className="block truncate text-[11px] text-muted-foreground">{i.sub}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
