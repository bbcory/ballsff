import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, ChevronRight, Repeat, Search, Sparkles, TrendingUp } from "lucide-react";
import { LAB_TOOLS, TOOL_GROUPS } from "@/components/lab/lab-tools";
import { usageMoves, TREND_LABEL, fmt } from "@/lib/trends-board";

import { supabase } from "@/integrations/supabase/client";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import * as B from "@/lib/lab-boards";
import { BigStat, Card, GradeChip, Loading, PlayerLine, Verdict } from "@/components/lab/lab-ui";
import { bestLineup, bestPickups, isOnIr, isOut, myTeam, type LabPlayer } from "@/lib/lab";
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
  const { league, roster, slots, free, pool, poolLoading, leagueLoading, useMyTeam } = useLab();
  const team = myTeam(league);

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
    const others = (league?.teams ?? []).filter((t) => t.id !== team?.id).map((t) => ({ id: t.id, name: t.name, roster: t.playerIds.map((id) => pool.players.find((p) => p.id === id)).filter(Boolean) as LabPlayer[] }));
    void others;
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
  const preview = useMemo(() => {
    if (!pool) return {};
    const cuff = B.handcuffBoard(pool.players, board)[0];
    const riser = B.waiverRisers(pool.players, board)[0];
    const tot = B.impliedTotals(board, pool.players)[0];
    const bye = B.byeWeeks(board, pool.week)[0];
    const tt = B.tradeTargets(pool.players, board).buy[0];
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
  }, [pool, board, free, league, intel]);

  const spotlight = useMemo(() => {
    if (!pool) return [];
    const out: { to: string; kicker: string; title: string; sub: string }[] = [];
    const tt = B.tradeTargets(pool.players, board).buy[0];
    if (tt) out.push({ to: "/lab/trade-targets", kicker: "Buy low", title: tt.player.name, sub: `${tt.player.pos} · ${tt.player.team}` });
    const riser = B.waiverRisers(pool.players, board)[0];
    if (riser) out.push({ to: "/lab/risers", kicker: "Top riser", title: riser.player.name, sub: `Usage +${riser.jump}%` });
    const tot = B.impliedTotals(board, pool.players)[0];
    if (tot) out.push({ to: "/lab/totals", kicker: "Highest total", title: tot.team, sub: `${tot.implied} implied points` });
    const cuff = B.handcuffBoard(pool.players, board)[0];
    if (cuff) out.push({ to: "/lab/handcuffs", kicker: "Top handcuff", title: cuff.backup.name, sub: `If out: ${cuff.ifOut}` });
    return out;
  }, [pool, board]);

  // Never block the home screen: tools render instantly, data fills in as it arrives.
  const warming = poolLoading || leagueLoading;
  void Loading;
  const projTotal = intel ? Math.round(intel.best.total * 10) / 10 : null;

  return (
    <div>
      <div className="-mx-3 mb-3 flex gap-1.5 overflow-x-auto px-3">
        <span className="flex h-8 shrink-0 items-center rounded-full border border-lab bg-lab px-3 text-[11px] font-semibold text-background">Football</span>
        {LAB_DAILY_SPORTS.map((s) => (
          <Link key={s.key} to="/lab/sport/$sport" params={{ sport: s.key }} search={{}} className="flex h-8 shrink-0 items-center rounded-full border border-border bg-surface-2 px-3 text-[11px] font-semibold text-muted-foreground">{s.label}</Link>
        ))}
      </div>
      <Link to="/lab/sport/$sport" params={{ sport: "nba" }} search={{ tab: "analytics" }} className="mb-3 flex items-center justify-between gap-3 border-l-2 border-chart-3 bg-surface-2 px-3 py-3"><span><span className="block text-sm font-semibold">Basketball · Court Intelligence</span><span className="text-xs text-muted-foreground">Player profiles, efficiency & recorded game trends</span></span><ChevronRight className="h-4 w-4 shrink-0 text-chart-3" /></Link>
      <Link to="/lab/search" className="mb-3 flex h-12 items-center gap-2 rounded-2xl border border-primary/40 bg-surface-1 px-3 text-sm text-muted-foreground shadow-[var(--shadow-glow)]">
        <Search className="h-4 w-4 text-primary" /> Search players, tools or ask a question
      </Link>
      <Link to="/lab/graphs" search={{ metric: "targets", pos: "ALL", window: 0, top: 0, player: undefined }} className="mb-4 flex min-h-14 items-center gap-3 border-y border-lab/30 py-3">
        <TrendingUp className="h-5 w-5 shrink-0 text-lab" /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Fantasy Graphs</span><span className="block text-xs text-muted-foreground">Targets, air yards, opportunity & production</span></span><ChevronRight className="h-4 w-4 shrink-0 text-lab" />
      </Link>

      <section className="mb-4 overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-primary/15 via-surface-1 to-surface-1 p-3">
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
          <p className="text-sm">Straight-up advice for any league: pick a tool below or search a player.{league ? <> Turn on <b>Use my team</b> in Start/Sit, Trade or Waivers for roster-specific help.</> : <> You can also <Link to="/lab/leagues" className="font-semibold text-primary">add a league</Link> for roster-specific help.</>}</p>
        )}
        {league && intel && (intel.todos.length > 0 || intel.lineupGain > 0.5) && (
          <ul className="mt-3 space-y-1.5 border-t border-border/60 pt-2">
            {intel.lineupGain > 0.5 && <li className="flex items-start gap-2 text-[13px]"><CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><span>Swap starters to gain about <b>{intel.lineupGain}</b>. <Link to="/lab/start-sit" search={{ ids: undefined }} className="font-semibold text-primary">See swaps</Link></span></li>}
            {intel.todos.slice(0, 4).map((t, i) => <li key={i}><Link to={t.to} search={{} as never} className="flex items-start gap-2 text-[13px]"><AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${t.tone === "bad" ? "text-destructive" : "text-warning"}`} /><span className="flex-1">{t.text}</span><ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /></Link></li>)}
          </ul>
        )}
      </section>

      {league && useMyTeam && (
        <section className="mb-4 rounded-2xl border border-border bg-surface-1 p-3">
          <h2 className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Week {pool?.week ?? "—"} checklist</h2>
          {[
            { to: "/lab/start-sit", label: "Set your lineup", sub: intel && intel.lineupGain > 0.5 ? `+${intel.lineupGain} pts available` : "Lineup looks optimal" },
            { to: "/lab/waivers", label: "Review waiver targets", sub: intel?.pickup ? `Best: ${intel.pickup.player.name} (+${intel.pickup.gain})` : "For your roster's needs" },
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
      {!league && !warming && (
        <Link to="/lab/leagues" className="mb-4 block rounded-2xl border border-lab/50 bg-lab/10 p-3">
          <span className="flex items-center justify-between gap-2">
            <span className="font-display text-lg uppercase leading-none">Make Lab yours</span>
            <span className="rounded-full bg-lab px-3 py-1 text-[11px] font-bold text-background">Add a league</span>
          </span>
          <span className="mt-1.5 block text-[12px] text-muted-foreground">Get a weekly checklist built from your roster: lineup swaps, the best add on your wire, injuries to your starters and how trades fit your team.</span>
        </Link>
      )}

      <section className="mb-4">
        <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">For this week's decisions</h2>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { to: "/lab/rankings", label: "Rankings" },
            { to: "/lab/weather", label: "Weather" },
            { to: "/lab/defenses", label: "D/ST streams" },
            { to: "/lab/totals", label: "Game totals" },
          ].map((t) => (
            <Link key={t.to} to={t.to} search={{} as never} className="flex h-11 items-center justify-center rounded-xl border border-border bg-surface-1 px-1 text-center text-[11px] font-semibold">{t.label}</Link>
          ))}
        </div>
      </section>

      {league && intel && intel.pickup && (
        <div className="mb-4 grid gap-2">
          {intel.pickup && (
            <Link to="/lab/waivers" className="flex items-center gap-3 rounded-2xl border border-border bg-surface-1 p-3">
              <Repeat className="h-5 w-5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 text-sm"><b>Best add:</b> {intel.pickup.player.name}{intel.pickup.drop ? `, drop ${intel.pickup.drop.name}` : ""}</span>
              <span className="shrink-0 font-display text-base text-success">+{intel.pickup.gain}</span>
            </Link>
          )}
        </div>
      )}
      {!warming && league && !roster.length && <Verdict tone="bad" title="We couldn't find your players">Open My leagues and check which team is yours.</Verdict>}

      <FeaturedTools preview={preview} />
      <Spotlight items={spotlight} />
      <div className="grid gap-3 sm:grid-cols-2">
        {TOOL_GROUPS.filter((g) => g.group !== "Key").map(({ group, icon: GIcon }) => (
          <section key={group} className="rounded-2xl border border-border bg-surface-1 px-3 py-2">
            <h2 className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground"><GIcon className="h-3.5 w-3.5 text-primary" />{group}</h2>
            {LAB_TOOLS.filter((t) => t.group === group).map((t) => (
              <Link key={t.key} to={t.to} className="flex h-12 items-center gap-3 border-b border-border last:border-0 active:opacity-70">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"><t.icon className="h-4 w-4" /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold leading-tight">{t.label}</span><span className="block truncate text-[11px] leading-tight text-muted-foreground">{preview[t.key] ?? t.blurb}</span></span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            ))}
          </section>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Card title={<span className="inline-flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" /> Trending</span>}>
          {(trending.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Nothing trending yet this week.</p> : (
            <ul className="space-y-1">{(trending.data ?? []).slice(0, 5).map((t, i) => (
              <li key={`${t.kind}:${t.key}`}>
                <Link to={t.kind === "trade" ? "/lab/trade" : "/lab/search"} search={(t.kind === "trade" ? { give: t.key.split(">")[0]?.split("+").join(","), get: t.key.split(">")[1]?.split("+").join(",") } : {}) as never} className="flex items-center gap-2 py-0.5 text-[13px]">
                  <span className="shrink-0 rounded bg-surface-2 px-1 text-[9px] font-bold uppercase text-muted-foreground">{t.kind === "trade" ? "Trade" : t.kind}</span>
                  <span className="min-w-0 flex-1 truncate">{t.label}</span>
                  {i < 2 && t.hits >= 3 && <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase text-destructive">Hot</span>}
                  <span className="shrink-0 text-[11px] text-muted-foreground">{t.hits} {t.hits === 1 ? "look" : "looks"}</span>
                </Link>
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
      <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary"><Sparkles className="h-3.5 w-3.5" />Key tools</h2>
      <div className="grid grid-cols-2 gap-2">
        {LAB_TOOLS.filter((t) => t.group === "Key").map((t) => (
          <Link key={t.key} to={t.to} className="relative flex h-32 flex-col justify-between overflow-hidden rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/20 via-surface-1 to-surface-1 p-3 shadow-[var(--shadow-glow)] active:scale-[0.98]">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><t.icon className="h-5 w-5" /></span>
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
