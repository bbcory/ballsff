import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Crown } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { HeadToHead, LoreState, Section, TradesTab, useLore } from "@/components/history/lore";
import { headToHead, winPct } from "@/lib/league-lore";
import { careerSeasons, titleDrought } from "@/lib/history-season";
import { FinishBadge } from "@/components/history/season-views";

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
  const timeline = useMemo(() => {
    if (!q.data) return [];
    const newest = Math.max(...q.data.games.map((g) => g.season));
    const live = q.data.games.some((g) => g.season === newest && g.id.startsWith("n-")) ? newest : null;
    return careerSeasons(q.data.games, franchise, live);
  }, [q.data, franchise]);
  const drought = q.data && c ? titleDrought(q.data.games, franchise, c.titles) : null;
  const finals = timeline.filter((t) => t.finish?.kind === "champion" || t.finish?.kind === "runner-up").length;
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
              {timeline.map((t) => (
                <Link key={t.season} to="/history/season/$year" params={{ year: String(t.season) }} search={{ view: "standings" }} className="grid grid-cols-[2.6rem_minmax(0,1fr)_auto] items-center gap-x-2 border-b border-border/50 py-2 last:border-0 active:bg-surface-2">
                  <span className="text-sm font-black">{t.season}</span>
                  <span className="min-w-0">
                    {t.finish && <FinishBadge kind={t.finish.kind} label={t.finish.seed ? `${t.finish.label} · ${t.finish.seed} seed` : t.finish.label} />}
                  </span>
                  <span className="num text-right font-mono text-xs">{t.w}–{t.l}{t.t ? `–${t.t}` : ""} · {t.pf.toFixed(0)} PF <span className="text-muted-foreground">(#{t.pfRank})</span></span>
                </Link>
              ))}
              <p className="mt-2 text-[11px] text-muted-foreground">
                {c.titles.length ? `${c.titles.length} title${c.titles.length === 1 ? "" : "s"}${drought ? ` · last one ${drought} season${drought === 1 ? "" : "s"} ago` : drought === 0 ? " · defending champion" : ""}` : "Still chasing a first title"} · {finals} final{finals === 1 ? "" : "s"} · playoff record {c.pw}–{c.pl}
              </p>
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
