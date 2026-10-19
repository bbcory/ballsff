import { useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeftRight, CalendarClock, Repeat, Sparkles, TrendingUp } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useLab } from "@/components/lab/lab-context";
import { Card, GradeChip, Loading, PlayerLine, Verdict } from "@/components/lab/lab-ui";
import { AskBox } from "@/components/lab/ask-box";
import { bestLineup, bestPickups, findTrades, isOnIr, isOut, myTeam, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/")({
  head: () => ({
    meta: [
      { title: "Lab Home — Your fantasy to-do list | BB Sports" },
      { name: "description", content: "This week's to-dos, your top moves and what other managers are asking." },
      { property: "og:title", content: "Lab Home — Your fantasy to-do list" },
      { property: "og:description", content: "This week's to-dos, your top moves and what other managers are asking." },
    ],
  }),
  component: LabHome,
});

function LabHome() {
  const { league, roster, slots, free, pool, poolLoading, leagueLoading } = useLab();
  const team = myTeam(league);
  const navigate = useNavigate();

  const intel = useMemo(() => {
    if (!pool || !roster.length) return null;
    const best = bestLineup(roster, slots);
    const starters = new Set(team?.starters.length ? team.starters : best.slots.map((s) => s.player?.id).filter(Boolean) as string[]);
    const starting = roster.filter((p) => starters.has(p.id));
    const todos: { tone: "bad" | "ok"; text: string }[] = [];
    for (const p of starting) {
      if (isOut(p.injury)) todos.push({ tone: "bad", text: `${p.name} is ${p.injury} — replace him in your lineup.` });
      else if (!p.opp) todos.push({ tone: "bad", text: `${p.name} is on bye this week.` });
      else if (p.injury) todos.push({ tone: "ok", text: `${p.name} is ${p.injury}. Check news before kickoff.` });
    }
    for (const p of roster.filter((x) => !starters.has(x.id) && isOnIr(x.injury))) todos.push({ tone: "ok", text: `${p.name} could go to an IR spot if your league has one.` });
    const curTotal = starting.reduce((s, p) => s + p.week, 0);
    const lineupGain = team?.starters.length ? Math.round((best.total - curTotal) * 10) / 10 : 0;
    const pickup = league && league.provider !== "manual" ? bestPickups(roster, free, slots, 1)[0] ?? null : null;
    const others = (league?.teams ?? []).filter((t) => t.id !== team?.id).map((t) => ({ id: t.id, name: t.name, roster: t.playerIds.map((id) => pool.players.find((p) => p.id === id)).filter(Boolean) as LabPlayer[] }));
    const trade = others.length ? findTrades(roster, others, slots, { limit: 1 })[0] ?? null : null;
    return { todos, lineupGain, pickup, trade, best };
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

  if (poolLoading || leagueLoading) return <Loading />;

  return (
    <div>
      <AskBox compact />
      {!league && (
        <Verdict tone="ok" title="Welcome to the Lab">
          Pick a scoring style and use any tool, or <Link to="/lab/leagues" className="font-semibold text-lab">add your team</Link> to get advice made for your roster.
        </Verdict>
      )}
      {league && intel && (
        <>
          <Card title="This week's to-dos" right={pool ? <span className="text-[11px] text-muted-foreground">Week {pool.week}</span> : null}>
            {intel.todos.length === 0 && intel.lineupGain <= 0.5 ? (
              <p className="text-sm text-success">You're all set — no lineup problems found.</p>
            ) : (
              <ul className="space-y-1.5">
                {intel.lineupGain > 0.5 && (
                  <li className="flex items-start gap-2 text-sm"><CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><span>Your lineup can gain about <b>{intel.lineupGain}</b> points. <Link to="/lab/start-sit" search={{ ids: undefined }} className="font-semibold text-lab">See swaps</Link></span></li>
                )}
                {intel.todos.slice(0, 6).map((t, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm"><AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${t.tone === "bad" ? "text-destructive" : "text-warning"}`} />{t.text}</li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Your top moves">
            <div className="space-y-2">
              {intel.trade && (
                <button type="button" onClick={() => void navigate({ to: "/lab/trade", search: { give: intel.trade!.give.map((p) => p.id).join(","), get: intel.trade!.get.map((p) => p.id).join(",") } })} className="flex w-full items-center gap-3 rounded-xl bg-surface-2 p-2.5 text-left">
                  <ArrowLeftRight className="h-5 w-5 shrink-0 text-lab" />
                  <span className="min-w-0 flex-1 text-sm"><b>Trade:</b> {intel.trade.give.map((p) => p.name).join(" + ")} for {intel.trade.get[0]!.name} ({intel.trade.teamName})</span>
                  <span className="shrink-0 text-xs font-bold text-success">+{intel.trade.myGain}/wk</span>
                </button>
              )}
              {intel.pickup && (
                <Link to="/lab/waivers" className="flex items-center gap-3 rounded-xl bg-surface-2 p-2.5">
                  <Repeat className="h-5 w-5 shrink-0 text-lab" />
                  <span className="min-w-0 flex-1 text-sm"><b>Pick up:</b> {intel.pickup.player.name}{intel.pickup.drop ? `, drop ${intel.pickup.drop.name}` : ""}</span>
                  <span className="shrink-0 text-xs font-bold text-success">+{intel.pickup.gain}/wk</span>
                </Link>
              )}
              {!intel.trade && !intel.pickup && <p className="text-sm text-muted-foreground">No clear upgrades right now — your roster is in good shape.</p>}
            </div>
          </Card>
          <Card title="Your starters this week">
            <div className="divide-y divide-border">
              {intel.best.slots.filter((s) => s.player).map((s) => (
                <PlayerLine key={s.player!.id} p={s.player!} sub={`${s.slot} · ${s.player!.team}${s.player!.opp ? ` vs ${s.player!.opp}` : " · bye"}`} right={<span className="font-display text-sm tabular-nums">{s.player!.week}</span>} />
              ))}
            </div>
          </Card>
        </>
      )}
      {league && !roster.length && (
        <Verdict tone="bad" title="We couldn't find your players">Open My leagues and check which team is yours.</Verdict>
      )}

      <Card title={<span className="inline-flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" /> Trending in the Lab</span>}>
        {(trending.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing trending yet this week.</p>
        ) : (
          <ul className="space-y-1">
            {(trending.data ?? []).slice(0, 8).map((t) => (
              <li key={`${t.kind}:${t.key}`} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate">{t.kind === "trade" ? "Trade: " : t.kind === "question" ? "Asked: " : ""}{t.label}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">{t.hits}×</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {pool && (
        <Card title={<span className="inline-flex items-center gap-1"><Sparkles className="h-3.5 w-3.5" /> Rising this week</span>}>
          <div className="divide-y divide-border">
            {[...pool.players].filter((p) => p.pos !== "K" && p.pos !== "DEF").sort((a, b) => b.trend - a.trend).slice(0, 5).map((p) => (
              <PlayerLine key={p.id} p={p} right={<span className="flex items-center gap-2"><span className="text-xs font-bold text-success">+{p.trend}</span><GradeChip score={p.value} /></span>} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
