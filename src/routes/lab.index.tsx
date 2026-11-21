import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowUp, CalendarClock, ChevronRight, Search } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { LoadError, Verdict } from "@/components/lab/lab-ui";
import { Delta, Desk, DeskHead, DeskTable, Num, PosTag, Spark, Stat, StatStrip } from "@/components/lab/desk";
import { ActInLeague, appLeagueId } from "@/components/lab/league-actions";
import { BallerOrb } from "@/components/baller/orb";
import { useBallerOn } from "@/components/baller/use-baller-on";
import { buildForecasts, forecastBoard } from "@/lib/prediction-engine";
import * as B from "@/lib/lab-boards";
import { bestLineup, bestPickups, isOnIr, isOut, myTeam, type LabPlayer } from "@/lib/lab";
import { LAB_DAILY_SPORTS } from "@/lib/lab-daily";

export const Route = createFileRoute("/lab/")({
  head: () => ({
    meta: [
      { title: "Lab — Your fantasy desk | BB Sports" },
      { name: "description", content: "Ask Big Baller, find any player or stat, and see this week's moves, pickups, trades and matchups at a glance." },
      { property: "og:title", content: "Lab — Your fantasy desk" },
      { property: "og:description", content: "Ask Big Baller, find any player or stat, and see this week's moves, pickups, trades and matchups at a glance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LabHome,
});

const SKILL = new Set(["QB", "RB", "WR", "TE"]);

/**
 * Lab home (Nov 2026 rework, "data desk"): Big Baller's ask bar is the front door, one Find
 * field reaches any player, stat or tool, then one desk table per decision section. Every
 * number comes from the loaded pool/intel; sections hide rather than show made-up rows.
 */
function LabHome() {
  const { league, roster, slots, free, pool, poolLoading, poolError, leagueLoading, useMyTeam, refetch, teamRoster } = useLab();
  const board = useLabIntel().data ?? null;
  const navigate = useNavigate();
  const openPlayer = (p: LabPlayer) => void navigate({ to: "/lab/player/$id", params: { id: p.id } });
  const team = myTeam(league);

  const mine = useMemo(() => {
    if (!pool || !roster.length) return null;
    const best = bestLineup(roster, slots);
    const starters = new Set(team?.starters.length ? team.starters : (best.slots.map((s) => s.player?.id).filter(Boolean) as string[]));
    const starting = roster.filter((p) => starters.has(p.id));
    const todos: { tone: "bad" | "ok"; text: string; to: string }[] = [];
    for (const p of starting) {
      if (isOut(p.injury)) todos.push({ tone: "bad", text: `${p.name} is ${p.injury}. Replace him in your lineup.`, to: "/lab/start-sit" });
      else if (!p.opp) todos.push({ tone: "bad", text: `${p.name} is on bye this week.`, to: "/lab/start-sit" });
      else if (p.injury) todos.push({ tone: "ok", text: `${p.name} is ${p.injury}. Check news before kickoff.`, to: "/status" });
    }
    for (const p of roster.filter((x) => !starters.has(x.id) && isOnIr(x.injury))) todos.push({ tone: "ok", text: `${p.name} could go to an IR spot if your league has one.`, to: "/lab/waivers" });
    const curTotal = starting.reduce((s, p) => s + p.week, 0);
    const lineupGain = team?.starters.length ? Math.round((best.total - curTotal) * 10) / 10 : 0;
    const pickup = league && league.provider !== "manual" ? bestPickups(roster, free, slots, 1)[0] ?? null : null;
    return { todos, lineupGain, pickup, total: Math.round(best.total * 10) / 10 };
  }, [pool, roster, slots, team, free, league]);

  // The prediction engine is the heaviest thing on this screen. Run it after the first paint, when
  // the phone is idle, so the home shows straight away and the buy/sell table fills in a moment later.
  const [forecasts, setForecasts] = useState<ReturnType<typeof buildForecasts>>([]);
  useEffect(() => {
    if (!pool) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const run = () => setForecasts(buildForecasts(pool.players, board));
    if (w.requestIdleCallback) { const id = w.requestIdleCallback(run, { timeout: 1500 }); return () => w.cancelIdleCallback?.(id); }
    const t = setTimeout(run, 250);
    return () => clearTimeout(t);
  }, [pool, board]);

  const desk = useMemo(() => {
    if (!pool) return null;
    const skill = pool.players.filter((p) => SKILL.has(p.pos));
    const moves = skill.filter((p) => p.week > 0 && p.projMove).sort((a, b) => Math.abs(b.projMove ?? 0) - Math.abs(a.projMove ?? 0)).slice(0, 6);
    const pickups = B.waiverRisers(league ? free : skill.filter((p) => (board?.rostered?.[p.id] ?? 0) < 60), board).slice(0, 5);
    const buys = forecastBoard(forecasts, "buy_low", "ALL", 3, "starter");
    const sells = forecastBoard(forecasts, "sell_high", "ALL", 3, "starter");
    const trades = [...buys.map((f) => ({ f, call: "BUY" as const })), ...sells.map((f) => ({ f, call: "SELL" as const }))];
    const ros = B.rosRanks(pool.players).slice(0, 150)
      .map((r) => ({ ...r, prev: board?.rosPrev?.[r.player.id] ?? null }))
      .filter((r) => r.prev != null && r.prev !== r.rank)
      .sort((a, b) => (b.prev! - b.rank) - (a.prev! - a.rank))
      .slice(0, 6);
    const totals = B.impliedTotals(board, pool.players).slice(0, 6);
    const leaders = B.leaders(pool.players, board, "tgt", "season").slice(0, 6);
    return { moves, pickups, trades, ros, totals, leaders };
  }, [pool, board, league, free, forecasts]);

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

  const warming = (poolLoading || leagueLoading) && !poolError;
  const leagueId = appLeagueId(league);
  const byId = useMemo(() => new Map((pool?.players ?? []).map((p) => [p.id, p])), [pool]);
  const star = [...teamRoster].sort((a, b) => b.value - a.value)[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3">
        <span className="flex h-8 shrink-0 items-center rounded-md border border-lab/60 bg-lab/15 px-3 font-mono text-[11px] font-bold uppercase tracking-wide">Football</span>
        {LAB_DAILY_SPORTS.map((s) => (
          <Link key={s.key} to="/lab/sport/$sport" params={{ sport: s.key }} search={{}} className="flex h-8 shrink-0 items-center rounded-md border border-border px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{s.label}</Link>
        ))}
      </div>

      <BallerFrontDoor
        prompts={[
          league ? "Who should I start this week?" : "Who are the best starts this week?",
          league ? "Best waiver add for my team?" : "Best waiver adds this week?",
          star ? `Trade or hold ${star.name}?` : "Who's a buy-low right now?",
        ]}
      />

      <Link to="/lab/search" className="desk-field text-muted-foreground">
        <Search className="h-4 w-4 text-lab" />
        <span className="text-[14px]">Find a player, team, stat or tool</span>
      </Link>

      {poolError && !pool ? <LoadError message={poolError} onRetry={refetch} /> : null}

      {/* Your week */}
      <section>
        <DeskHead label={`Your week · Wk ${pool?.week ?? "—"}`} to={league ? "/lab/start-sit" : undefined} more="Lineup" />
        {warming && !mine ? (
          <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[10px] border border-border bg-border" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse bg-surface" />)}
          </div>
        ) : league && useMyTeam && mine ? (
          <>
            <StatStrip cols={3}>
              <Stat label="Best lineup" value={<Num v={mine.total} />} sub="projected" tone="lab" />
              <Stat label="Lineup gain" value={mine.lineupGain > 0.5 ? `+${mine.lineupGain}` : "0.0"} tone={mine.lineupGain > 0.5 ? "good" : undefined} sub={mine.lineupGain > 0.5 ? "points left on the bench" : "lineup is set"} />
              <Stat label="Top pickup" value={mine.pickup ? `+${mine.pickup.gain}` : "—"} sub={mine.pickup ? mine.pickup.player.name.split(" ").slice(-1)[0] : "none better"} />
            </StatStrip>
            {mine.lineupGain > 0.5 || mine.todos.length ? (
              <Desk flush className="mt-2">
                <ul className="divide-y divide-border">
                  {mine.lineupGain > 0.5 ? (
                    <li className="flex min-h-11 items-center gap-2 px-3 py-2 text-[13px]">
                      <CalendarClock className="h-4 w-4 shrink-0 text-warning" />
                      <span className="flex-1">Swap starters to gain about <b className="font-mono">{mine.lineupGain}</b>.</span>
                      {leagueId ? <ActInLeague league={league} action={{ kind: "lineup" }} className="shrink-0 font-semibold text-lab" /> : <Link to="/lab/start-sit" search={{ ids: undefined }} className="shrink-0 font-semibold text-lab">See swaps</Link>}
                    </li>
                  ) : null}
                  {mine.todos.slice(0, 4).map((t, i) => (
                    <li key={i}>
                      <Link to={t.to as never} search={{} as never} className="flex min-h-11 items-center gap-2 px-3 py-2 text-[13px]">
                        <AlertTriangle className={`h-4 w-4 shrink-0 ${t.tone === "bad" ? "text-destructive" : "text-warning"}`} />
                        <span className="flex-1">{t.text}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Desk>
            ) : null}
          </>
        ) : !league ? (
          <Link to="/lab/leagues" className="desk-panel flex min-h-12 items-center justify-between px-3 text-[13px]">
            <span><span className="font-semibold">Add your league</span><span className="block text-[11.5px] text-muted-foreground">Your lineup, your waiver wire and how trades fit your team.</span></span>
            <ChevronRight className="h-4 w-4 text-lab" />
          </Link>
        ) : league && !useMyTeam ? (
          <p className="desk-empty">"Use my team" is off, so the Lab is showing general advice. Turn it on from any tool.</p>
        ) : null}
        {!warming && league && !roster.length && useMyTeam ? <Verdict tone="bad" title="We couldn't find your players">Open My leagues and check which team is yours.</Verdict> : null}
      </section>

      {desk ? (
        <div className="grid gap-5 desk:grid-cols-2">
          <section>
            <DeskHead label="This week · projection moves" to="/lab/rankings" more="Rankings" />
            <Desk flush className="px-2">
              <DeskTable
                rows={desk.moves} rowKey={(p) => p.id} onRow={openPlayer} empty="No projection moves since the week opened."
                cols={[
                  { key: "p", label: "Player", align: "left", cell: (p) => <PlayerCell p={p} /> },
                  { key: "opp", label: "Opp", align: "left", wide: true, cell: (p) => <span className="font-mono text-[11.5px] text-muted-foreground">{p.opp ?? "BYE"}</span> },
                  { key: "proj", label: "Proj", cell: (p) => <Num v={p.week} /> },
                  { key: "mv", label: "Move", cell: (p) => <Delta v={p.projMove ?? null} /> },
                ]}
              />
            </Desk>
          </section>

          <section>
            <DeskHead label={league ? "Pickups · your free agents" : "Pickups · usage jumps"} to="/lab/waivers" more="Waivers" />
            <Desk flush className="px-2">
              <DeskTable
                rows={desk.pickups} rowKey={(m) => m.player.id} onRow={(m) => openPlayer(m.player)} empty="No usage jumps among available players this week."
                cols={[
                  { key: "p", label: "Player", align: "left", cell: (m) => <PlayerCell p={m.player} /> },
                  { key: "use", label: "Usage", cell: (m) => <span className="font-mono">{Math.round(m.before)}→{Math.round(m.now)}{m.kind === "targets" ? " tgt" : " car"}</span> },
                  { key: "j", label: "Jump", cell: (m) => <Delta v={m.jump} digits={0} suffix="%" /> },
                  { key: "own", label: "Own", wide: true, cell: (m) => { const o = board?.rostered?.[m.player.id]; return o != null ? `${Math.round(o)}%` : <span className="desk-dim">—</span>; } },
                ]}
              />
            </Desk>
          </section>

          <section>
            <DeskHead label="Trades · buy low / sell high" to="/lab/trade-targets" more="Buy/Sell" />
            <Desk flush className="px-2">
              <DeskTable
                rows={desk.trades} rowKey={(t) => `${t.call}:${t.f.id}`} onRow={(t) => openPlayer(t.f.player)} empty={forecasts.length ? "No strong buy or sell calls right now." : "Working out buy and sell calls…"}
                cols={[
                  { key: "p", label: "Player", align: "left", cell: (t) => <PlayerCell p={t.f.player} /> },
                  { key: "c", label: "Call", align: "center", cell: (t) => <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${t.call === "BUY" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>{t.call}</span> },
                  { key: "v", label: "Value", cell: (t) => <span className="font-mono">{t.f.player.value}</span> },
                  { key: "conf", label: "Conf", wide: true, cell: (t) => <span className="font-mono">{Math.round(t.f.confidence)}</span> },
                ]}
              />
            </Desk>
          </section>

          <section>
            <DeskHead label="Long term · rest-of-season movers" to="/lab/ros" more="ROS" />
            <Desk flush className="px-2">
              <DeskTable
                rows={desk.ros} rowKey={(r) => r.player.id} onRow={(r) => openPlayer(r.player)} empty="No rest-of-season moves since last week."
                cols={[
                  { key: "p", label: "Player", align: "left", cell: (r) => <PlayerCell p={r.player} /> },
                  { key: "rk", label: "Rank", cell: (r) => <span className="font-mono">#{r.rank}</span> },
                  { key: "mv", label: "Move", cell: (r) => <Delta v={r.prev! - r.rank} digits={0} /> },
                  { key: "pw", label: "Per wk", wide: true, cell: (r) => <Num v={r.player.perWeek} /> },
                ]}
              />
            </Desk>
          </section>

          <section>
            <DeskHead label="Matchups · team totals" to="/lab/totals" more="Totals" />
            <Desk flush className="px-2">
              <DeskTable
                rows={desk.totals} rowKey={(t) => t.team} onRow={() => void navigate({ to: "/lab/totals" })} empty="Team totals aren't posted yet this week."
                cols={[
                  { key: "t", label: "Team", align: "left", cell: (t) => <span className="font-mono font-bold">{t.team}</span> },
                  { key: "o", label: "Opp", align: "left", cell: (t) => <span className="font-mono text-[11.5px] text-muted-foreground">{t.opp}</span> },
                  { key: "i", label: "Implied", cell: (t) => <span className="font-bold"><Num v={t.implied} /></span> },
                  { key: "s", label: "Spread", wide: true, cell: (t) => (t.spread == null ? <span className="desk-dim">—</span> : t.spread > 0 ? `+${t.spread}` : `${t.spread}`) },
                ]}
              />
            </Desk>
          </section>

          <section>
            <DeskHead label="Stats · target leaders" to="/lab/leaders" more="Leaders" />
            <Desk flush className="px-2">
              <DeskTable
                rows={desk.leaders} rowKey={(r) => r.player.id} onRow={(r) => openPlayer(r.player)} empty="No stats recorded yet."
                cols={[
                  { key: "p", label: "Player", align: "left", cell: (r) => <PlayerCell p={r.player} /> },
                  { key: "t", label: "Tgt", cell: (r) => <span className="font-bold">{r.value}</span> },
                  { key: "pg", label: "Per g", cell: (r) => <Num v={r.perGame} /> },
                  { key: "sp", label: "Last 6", align: "right", wide: true, cell: (r) => <Spark values={[...(board?.usage?.[r.player.id] ?? [])].sort((a, b) => a.w - b.w).slice(-6).map((w) => w.tgt)} bars /> },
                ]}
              />
            </Desk>
          </section>
        </div>
      ) : warming ? (
        <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse rounded-[10px] bg-surface" />)}</div>
      ) : null}

      {(trending.data ?? []).length ? (
        <section>
          <DeskHead label="Most looked at · 7 days" />
          <Desk flush>
            <ul className="divide-y divide-border">
              {(trending.data ?? []).slice(0, 5).map((t) => {
                const p = t.kind === "player" ? byId.get(t.key) : undefined;
                const inner = (
                  <>
                    <span className="w-12 shrink-0 font-mono text-[9.5px] font-bold uppercase text-muted-foreground">{t.kind === "trade" ? "Trade" : t.kind === "question" ? "Ask" : "Player"}</span>
                    <span className="min-w-0 flex-1 truncate">{t.label}</span>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{t.hits}</span>
                  </>
                );
                const cls = "flex min-h-11 w-full items-center gap-2 px-3 text-left text-[13px]";
                if (t.kind === "trade") return <li key={`${t.kind}:${t.key}`}><Link to="/lab/trade" search={{ give: t.key.split(">")[0]?.split("+").join(",") || undefined, get: t.key.split(">")[1]?.split("+").join(",") || undefined }} className={cls}>{inner}</Link></li>;
                if (t.kind === "question") return <li key={`${t.kind}:${t.key}`}><Link to="/lab/ask" search={{ q: t.label.slice(0, 200) }} className={cls}>{inner}</Link></li>;
                return <li key={`${t.kind}:${t.key}`}><button type="button" onClick={() => (p ? openPlayer(p) : undefined)} className={cls}>{inner}</button></li>;
              })}
            </ul>
          </Desk>
        </section>
      ) : null}
    </div>
  );
}

function PlayerCell({ p }: { p: LabPlayer }) {
  return (
    <span className="flex min-w-0 max-w-[11rem] items-center gap-1.5 sm:max-w-[14rem]">
      <PosTag pos={p.pos} />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold">{p.name}</span>
        <span className="block font-mono text-[10px] text-muted-foreground">{p.team || "FA"}{p.injury ? ` · ${p.injury}` : ""}</span>
      </span>
    </span>
  );
}

/**
 * Big Baller as the Lab's front door: ask here, land in his chat with the question already
 * sent (go=1). When he's switched off this bar hides and Find carries the questions.
 */
function BallerFrontDoor({ prompts }: { prompts: string[] }) {
  const on = useBallerOn();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  if (!on) return null;
  const ask = (text: string) => {
    const t = text.trim();
    if (t.length < 2) return;
    void navigate({ to: "/baller", search: { q: t, go: "1" } });
  };
  return (
    <section className="desk-panel p-3">
      <div className="mb-2.5 flex items-center gap-2.5">
        <BallerOrb size={30} mood="idle" />
        <div className="min-w-0">
          <p className="font-display text-[19px] uppercase leading-none">Ask Big Baller</p>
          <p className="mt-0.5 text-[11.5px] text-muted-foreground">He reads the Lab's numbers and your team, then gives you the call.</p>
        </div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="desk-field pr-1.5">
        <label htmlFor="lab-ask" className="sr-only">Ask Big Baller</label>
        <input id="lab-ask" value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} placeholder="Trade or hold, who to start, who to add…" enterKeyHint="send" autoComplete="off" />
        <button type="submit" aria-label="Ask" disabled={q.trim().length < 2} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-lab text-background disabled:opacity-40">
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
      <div className="-mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3">
        {prompts.map((p) => (
          <button key={p} type="button" onClick={() => ask(p)} className="flex min-h-9 shrink-0 items-center rounded-md border border-border px-2.5 text-[12px] font-semibold text-muted-foreground">{p}</button>
        ))}
      </div>
    </section>
  );
}
