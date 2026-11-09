import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award as AwardIcon, ChevronDown, Crown, Coins } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery } from "@/lib/engine-queries";
import { superlativesQuery } from "@/lib/trade-history.functions";
import type { Award, AwardCategory } from "@/lib/superlatives";
import { AwardArt, tierForAward } from "@/components/finale/award-art";

export const Route = createFileRoute("/_league/superlatives")({
  head: () => ({
    meta: [
      { title: "Superlatives — BB Sports" },
      { name: "description", content: "Season-to-date league awards: best draft, best trader, luckiest team, biggest bench blunders and more." },
      { property: "og:title", content: "Superlatives — BB Sports" },
      { property: "og:description", content: "Season-to-date league awards: best draft, best trader, luckiest team, biggest bench blunders and more." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { view?: "week" | "season" | undefined; filter?: "mine" | undefined } => ({
    view: s["view"] === "week" ? "week" : s["view"] === "season" ? "season" : undefined,
    filter: s["filter"] === "mine" ? "mine" : undefined,
  }),
  component: SuperlativesPage,
});

const CATS: { key: AwardCategory | "all" | "mine"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "mine", label: "My awards" },
  { key: "draft", label: "Draft" },
  { key: "office", label: "Front office" },
  { key: "expect", label: "Expectations" },
  { key: "coach", label: "Coaching" },
  { key: "luck", label: "Luck" },
  { key: "scoring", label: "Scoring" },
];
const MEDAL = ["text-warning", "text-muted-foreground", "text-primary"];

function SuperlativesPage() {
  const search = Route.useSearch();
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery(superlativesQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const myTeamId = bundle.data?.myTeamId ?? null;
  const [view, setView] = useState<"season" | "week">(search.view ?? "season");
  const [cat, setCat] = useState<(typeof CATS)[number]["key"]>(search.filter === "mine" ? "mine" : "all");
  const [weekIdx, setWeekIdx] = useState(0);
  const [showStats, setShowStats] = useState(false);
  const d = q.data;
  const name = useMemo(() => new Map((d?.teams ?? []).map((t) => [t.id, t.name])), [d]);

  const wins = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of d?.awards ?? []) { const t = a.rows[0]?.teamId; if (t) m.set(t, (m.get(t) ?? 0) + 1); }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [d]);

  if (q.isLoading) return <p className="panel mx-3 my-4 px-4 py-10 text-center text-sm text-muted-foreground">Tallying the season…</p>;
  if (!d) return <p className="panel mx-3 my-4 px-4 py-10 text-center text-sm text-muted-foreground">Couldn't load superlatives.</p>;
  if (!d.throughWeek) return <p className="panel mx-3 my-4 px-4 py-10 text-center text-sm text-muted-foreground">Awards start once Week 1 is final.</p>;

  const weekly = d.weekly ?? [];
  const wk = weekly[Math.min(weekIdx, Math.max(0, weekly.length - 1))];
  const myWins = d.awards.filter((a) => a.rows[0]?.teamId === myTeamId).length;
  const myWeekWins = (wk?.awards ?? []).filter((a) => a.rows[0]?.teamId === myTeamId).length;
  const list = d.awards.filter((a) => (cat === "all" ? true : cat === "mine" ? a.rows[0]?.teamId === myTeamId : a.category === cat));
  const fun = cat === "all" ? list.filter((a) => a.fun) : list;
  const stats = cat === "all" ? list.filter((a) => !a.fun) : [];

  return (
    <div className="space-y-3 px-3 py-3">
      <div className="panel px-3 py-3">
        <div className="flex items-center gap-2">
          <AwardIcon className="h-5 w-5 text-warning" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold">Superlatives</p>
            <p className="text-[11px] text-muted-foreground">{d.season} season · through Week {d.throughWeek}</p>
          </div>
          {myTeamId && (
            <button type="button" onClick={() => { setView("season"); setCat("mine"); }}
              className={`rounded-lg px-2.5 py-1.5 text-center ${myWins ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
              <span className="num block text-[18px] font-bold leading-none">{myWins}</span>
              <span className="block text-[9px] font-bold uppercase">My awards</span>
            </button>
          )}
        </div>
        {wins.length > 0 && view === "season" && (
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto no-scrollbar">
            {wins.map(([t, n], i) => (
              <span key={t} className={`shrink-0 rounded-lg border border-border bg-surface-2 px-2 py-1 text-[11px] ${t === myTeamId ? "border-primary/50" : ""}`}>
                {i === 0 && <Crown className="mr-1 inline h-3 w-3 text-warning" />}
                <span className="font-semibold">{name.get(t)}</span> <span className="num text-muted-foreground">{n}</span>
              </span>
            ))}
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
          {(["season", "week"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)}
              className={`rounded-md py-1.5 text-[12px] font-semibold ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {v === "season" ? "Season" : "This week"}
            </button>
          ))}
        </div>
      </div>

      {view === "week" ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {weekly.map((w, i) => (
              <button key={w.week} type="button" onClick={() => setWeekIdx(i)}
                className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${i === weekIdx ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
                Wk {w.week}
              </button>
            ))}
          </div>
          {myTeamId && myWeekWins > 0 && <p className="px-1 text-[12px] font-semibold text-primary">You won {myWeekWins} award{myWeekWins === 1 ? "" : "s"} in Week {wk?.week}.</p>}
          {!wk?.awards.length && <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">No weekly awards for this week yet.</p>}
          {wk?.awards.map((a) => <AwardCard key={a.key} award={a} name={name} myTeamId={myTeamId} reward={a.negative || weekIdx !== 0 ? null : 25} />)}
          <p className="px-1 text-[10px] leading-snug text-muted-foreground">Winners of positive weekly awards earn 25 BB Points for the latest finished week, and a badge the first time they win Boom, Top Score, Best Waiver Add or Player of the Week.</p>
        </>
      ) : (
        <>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {CATS.map((c) => (
              <button key={c.key} type="button" onClick={() => setCat(c.key)}
                className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${cat === c.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
                {c.label}{c.key === "mine" && myWins > 0 ? ` · ${myWins}` : ""}
              </button>
            ))}
          </div>

          {list.length === 0 && <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">{cat === "mine" ? "You aren't leading any award yet." : "No awards here yet."}</p>}
          {fun.map((a) => <AwardCard key={a.key} award={a} name={name} myTeamId={myTeamId} reward={null} />)}
          {stats.length > 0 && (
            <button type="button" onClick={() => setShowStats((o) => !o)} className="panel flex w-full items-center justify-between px-3 py-2.5 text-[12px] font-semibold text-primary">
              {showStats ? "Hide stat awards" : `More stat awards (${stats.length})`}
              <ChevronDown className={`h-4 w-4 transition-transform ${showStats ? "rotate-180" : ""}`} />
            </button>
          )}
          {showStats && stats.map((a) => <AwardCard key={a.key} award={a} name={name} myTeamId={myTeamId} reward={null} />)}
          <p className="px-1 text-[10px] leading-snug text-muted-foreground">
            Season awards are a race until the regular season ends; then positive winners earn 150 BB Points, and some earn a permanent badge. Awards with no real data yet stay hidden. Built from final scores, saved weekly lineups, the draft board, logged moves and trade retros.
          </p>
          <Link to="/trophy-room" className="block px-1 text-[11px] font-semibold text-primary">See awards in the Trophy Room →</Link>
        </>
      )}
    </div>
  );
}

function AwardCard({ award, name, myTeamId, reward }: { award: Award; name: Map<string, string>; myTeamId: string | null; reward: number | null }) {
  const [open, setOpen] = useState(false);
  const [top, ...rest] = award.rows;
  if (!top) return null;
  const myIdx = award.rows.findIndex((r) => r.teamId === myTeamId);
  const mine = myIdx >= 0 ? award.rows[myIdx] : null;
  const shown = open ? rest : rest.slice(0, 2);
  return (
    <div className="panel overflow-hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full px-3 pb-2.5 pt-2.5 text-left">
        <div className="flex items-center gap-2">
          <AwardArt awardKey={award.key} tier={tierForAward(award)} size={34} className="shrink-0" />
          <p className="flex-1 text-[13px] font-bold">{award.title}</p>
          {reward && <span className="flex items-center gap-0.5 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"><Coins className="h-3 w-3" />+{reward}</span>}
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <Crown className="h-4 w-4 shrink-0 text-warning" />
          <p className={`min-w-0 flex-1 truncate text-[16px] font-bold ${top.teamId === myTeamId ? "text-primary" : ""}`}>{name.get(top.teamId)}</p>
          <p className="num text-[20px] font-bold text-primary">{top.display}</p>
        </div>
        {top.detail && <p className="mt-0.5 text-[11px] text-muted-foreground">{top.detail}</p>}
        {award.why && <p className="mt-1.5 text-[12px] italic leading-snug">{award.why}</p>}
        {open && <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{award.blurb}</p>}
      </button>
      <div className="divide-y divide-border border-t border-border">
        {shown.map((r, i) => (
          <div key={`${r.teamId}-${i}`} className={`flex items-center gap-2 px-3 py-1.5 ${r.teamId === myTeamId ? "bg-primary/10" : ""}`}>
            <span className={`num w-5 text-[11px] font-bold ${MEDAL[i + 1] ?? "text-muted-foreground"}`}>{i + 2}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold">{name.get(r.teamId)}</p>
              {r.detail && <p className="truncate text-[10px] text-muted-foreground">{r.detail}</p>}
            </div>
            <span className="num text-[12px]">{r.display}</span>
          </div>
        ))}
      </div>
      {!open && mine && myIdx > 2 && (
        <div className="flex items-center gap-2 border-t border-border bg-primary/10 px-3 py-1.5">
          <span className="num w-5 text-[11px] font-bold text-primary">{myIdx + 1}</span>
          <p className="min-w-0 flex-1 truncate text-[12px] font-semibold">You · {name.get(mine.teamId)}</p>
          <span className="num text-[12px]">{mine.display}</span>
        </div>
      )}
      {rest.length > 2 && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="w-full border-t border-border py-1.5 text-[11px] font-semibold text-primary">
          {open ? "Show less" : `Full ${award.moment ? "top 10" : "league"} leaderboard`}
        </button>
      )}
    </div>
  );
}
