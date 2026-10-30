import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Crown } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { HeadToHead, LoreState, Section, TradesTab, useLore } from "@/components/history/lore";
import { headToHead, standings, winPct } from "@/lib/league-lore";

export const Route = createFileRoute("/_league/history_/manager/$franchise")({
  head: () => ({
    meta: [
      { title: "Manager Career — BB Sports" },
      { name: "description", content: "A franchise's full career: record, titles, best seasons, rivalries, draft picks and trades." },
      { property: "og:title", content: "Manager Career — BB Sports" },
      { property: "og:description", content: "All-time record, titles and rivalries for one franchise." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ManagerPage,
});

function ManagerPage() {
  const { franchise } = Route.useParams();
  const q = useLore();
  const c = q.data?.careers.find((x) => x.team === franchise);
  const team = q.data?.teams.find((t) => t.id === franchise);
  const rivals = useMemo(() => {
    if (!q.data) return [];
    return q.data.teams.filter((t) => t.id !== franchise).map((t) => ({ id: t.id, ...headToHead(q.data!.games, franchise, t.id) })).filter((r) => r.games.length).sort((a, b) => b.games.length - a.games.length);
  }, [q.data, franchise]);
  const picks = (q.data?.seasons ?? []).flatMap((s) => s.draft.picks.filter((p) => p.team === franchise && p.round <= 2).map((p) => ({ ...p, season: s.season })));
  return (
    <>
      <Link to="/history" search={{ tab: "managers" }} className="mb-2 inline-block text-xs text-muted-foreground hover:text-foreground">‹ All managers</Link>
      <PageHeader eyebrow={team?.current === false ? "Former member" : "Career"} title={q.name(franchise)} description={team?.aliases.length ? `Also known as ${team.aliases.join(", ")}` : "Every season, every rivalry, every deal."} />
      <LoreState q={q}>
        {!c ? <p className="panel p-6 text-center text-sm text-muted-foreground">No games on record yet.</p> : (
          <>
            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Record", `${c.w}–${c.l}${c.t ? `–${c.t}` : ""}`],
                ["Win %", `${(winPct(c) * 100).toFixed(1)}%`],
                ["Titles", c.titles.length ? `${c.titles.length} (${c.titles.join(", ")})` : "0"],
                ["Playoffs", `${c.playoffs} trips · ${c.pw}–${c.pl}`],
                ["Points for", c.pf.toFixed(0)],
                ["Points against", c.pa.toFixed(0)],
                ["Best week", c.high.toFixed(1)],
                ["Best season", c.best ? `${c.best.season} (${c.best.w}–${c.best.l})` : "—"],
              ].map(([k, v]) => (
                <div key={k} className="panel p-3"><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{k}</p><p className="font-black">{v}</p></div>
              ))}
            </div>
            <Section title="Season by season">
              {[...c.seasons].sort((a, b) => b - a).map((yr) => {
                const st = standings(q.data!.games, yr);
                const i = st.findIndex((r) => r.team === franchise);
                const r = st[i];
                return (
                  <Link key={yr} to="/history/season/$year" params={{ year: String(yr) }} className="flex items-center justify-between border-b border-border/50 py-1.5 text-sm last:border-0">
                    <span>{yr} {c.titles.includes(yr) && <Crown className="inline h-3.5 w-3.5 text-primary" />}</span>
                    <span className="font-mono text-xs">{r ? `${r.w}–${r.l} · #${i + 1} of ${st.length} · ${r.pf.toFixed(0)} PF` : ""}</span>
                  </Link>
                );
              })}
            </Section>
            <Section title="Rivalries">
              {rivals.map((r) => (
                <div key={r.id} className="flex justify-between border-b border-border/50 py-1.5 text-sm last:border-0">
                  <span className="font-semibold">vs {q.name(r.id)}</span>
                  <span className={`font-mono text-xs ${r.aw > r.bw ? "text-primary" : r.aw < r.bw ? "text-destructive" : ""}`}>{r.aw}–{r.bw}{r.ties ? `–${r.ties}` : ""}</span>
                </div>
              ))}
            </Section>
            <h2 className="mb-2 mt-6 text-lg font-black">Every matchup vs…</h2>
            <HeadToHead initialA={franchise} />
            {picks.length > 0 && (
              <Section title="Early draft picks (rounds 1–2)">
                {picks.map((p) => <div key={`${p.season}${p.overall}`} className="flex justify-between border-b border-border/50 py-1.5 text-sm last:border-0"><span>{p.season} · {p.round}.{p.overall} <b>{p.name}</b></span><span className="font-mono text-xs">{p.pts ? p.pts.toFixed(0) : ""}</span></div>)}
              </Section>
            )}
            <h2 className="mb-2 mt-6 text-lg font-black">Trades</h2>
            <TradesTab team={franchise} />
          </>
        )}
      </LoreState>
    </>
  );
}
