import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award as AwardIcon, ChevronDown, Crown } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery } from "@/lib/engine-queries";
import { superlativesQuery } from "@/lib/trade-history.functions";
import type { Award, AwardCategory } from "@/lib/superlatives";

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
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery(superlativesQuery(activeLeagueId));
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const myTeamId = bundle.data?.myTeamId ?? null;
  const [cat, setCat] = useState<(typeof CATS)[number]["key"]>("all");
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

  const list = d.awards.filter((a) => (cat === "all" ? true : cat === "mine" ? a.rows[0]?.teamId === myTeamId : a.category === cat));
  const myWins = d.awards.filter((a) => a.rows[0]?.teamId === myTeamId).length;

  return (
    <div className="space-y-3 px-3 py-3">
      <div className="panel px-3 py-3">
        <div className="flex items-center gap-2">
          <AwardIcon className="h-5 w-5 text-primary" />
          <div className="min-w-0 flex-1">
            <h1 className="text-[15px] font-bold">Superlatives</h1>
            <p className="text-[11px] text-muted-foreground">Season to date · through Week {d.throughWeek} · {d.awards.length} awards</p>
          </div>
          {myTeamId && <span className="num rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">You: {myWins}</span>}
        </div>
        {wins.length > 0 && (
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto">
            {wins.map(([t, n], i) => (
              <span key={t} className={`shrink-0 rounded-lg border border-border bg-surface-2 px-2 py-1 text-[11px] ${t === myTeamId ? "border-primary/50" : ""}`}>
                {i === 0 && <Crown className="mr-1 inline h-3 w-3 text-warning" />}
                <span className="font-semibold">{name.get(t)}</span> <span className="num text-muted-foreground">{n}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto">
        {CATS.map((c) => (
          <button key={c.key} type="button" onClick={() => setCat(c.key)}
            className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${cat === c.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
            {c.label}
          </button>
        ))}
      </div>

      {list.length === 0 && <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">No awards here yet.</p>}
      {list.map((a) => <AwardCard key={a.key} award={a} name={name} myTeamId={myTeamId} />)}
      <p className="px-1 text-[10px] leading-snug text-muted-foreground">
        Built from final scores, saved weekly lineups, the draft board and trade retros. Trade value counts points above waiver level. Nothing is estimated beyond the projections the app already stores.
      </p>
    </div>
  );
}

function AwardCard({ award, name, myTeamId }: { award: Award; name: Map<string, string>; myTeamId: string | null }) {
  const [open, setOpen] = useState(false);
  const [top, ...rest] = award.rows;
  if (!top) return null;
  const myIdx = award.moment ? award.rows.findIndex((r) => r.teamId === myTeamId) : award.rows.findIndex((r) => r.teamId === myTeamId);
  const mine = myIdx >= 0 ? award.rows[myIdx] : null;
  const shown = open ? rest : rest.slice(0, 2);
  return (
    <div className="panel overflow-hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full px-3 pt-2.5 text-left">
        <div className="flex items-center gap-2">
          <p className="flex-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{award.title}</p>
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
        <div className="mt-1 flex items-end gap-2">
          <Crown className="mb-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="min-w-0 flex-1">
            <p className={`truncate text-[15px] font-bold ${top.teamId === myTeamId ? "text-primary" : ""}`}>{name.get(top.teamId)}</p>
            {top.detail && <p className="truncate text-[11px] text-muted-foreground">{top.detail}</p>}
          </div>
          <p className="num text-[18px] font-bold text-primary">{top.display}</p>
        </div>
        <p className="pb-2 pt-1 text-[10px] leading-snug text-muted-foreground">{award.blurb}</p>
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
