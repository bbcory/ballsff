import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award, ChevronRight, Coins, Crown } from "lucide-react";
import { superlativeWinsQuery } from "@/lib/trade-history.functions";

/** League home: the latest finished week's superlative winners. */
export function WeekAwardsStrip({ leagueId }: { leagueId: string | null }) {
  const q = useQuery(superlativeWinsQuery(leagueId));
  const rows = q.data ?? [];
  const latest = rows.filter((r) => r.scope === "week").reduce((m, r) => Math.max(m, r.week), 0);
  const show = rows.filter((r) => r.scope === "week" && r.week === latest && r.points > 0).slice(0, 3);
  if (!show.length) return null;
  return (
    <Link to="/superlatives" search={{ view: "week" }} className="panel block px-3 py-2.5">
      <div className="flex items-center gap-2">
        <Award className="h-4 w-4 text-warning" />
        <p className="flex-1 text-[12px] font-bold">Week {latest} awards</p>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="mt-1.5 space-y-1">
        {show.map((r) => (
          <div key={r.award_key} className="flex items-center gap-2 text-[12px]">
            <span className="w-32 shrink-0 truncate text-muted-foreground">{r.title}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{r.team_name}</span>
            <span className="num text-primary">{r.display}</span>
          </div>
        ))}
      </div>
    </Link>
  );
}

/** Trophy Room: your superlative wins, plus a league leaderboard by awards won and points earned. */
export function SuperlativesTrophySection({ leagueId, myTeamId, mode }: { leagueId: string | null; myTeamId: string | null; mode: "mine" | "leaders" }) {
  const q = useQuery(superlativeWinsQuery(leagueId));
  const rows = q.data ?? [];
  if (mode === "mine") {
    const mine = rows.filter((r) => r.team_id === myTeamId);
    const pts = mine.reduce((a, r) => a + r.points, 0);
    return (
      <Link to="/superlatives" search={{ filter: "mine" }} className="panel mb-3 block p-4">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-warning" />
          <p className="flex-1 font-bold">Your superlatives</p>
          <span className="flex items-center gap-1 text-xs text-muted-foreground"><Coins className="h-3.5 w-3.5" />{pts} earned</span>
        </div>
        {mine.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {mine.slice(0, 8).map((r) => (
              <span key={`${r.scope}${r.week}${r.award_key}`} className="rounded-lg bg-surface-2 px-2 py-1 text-[11px]">
                <span className="font-semibold">{r.title}</span> <span className="text-muted-foreground">{r.scope === "week" ? `Wk ${r.week}` : "Season"}</span>
              </span>
            ))}
          </div>
        ) : <p className="mt-2 text-xs text-muted-foreground">No superlatives yet. Win a weekly award to earn BB Points.</p>}
      </Link>
    );
  }
  const by = new Map<string, { name: string; wins: number; pts: number }>();
  for (const r of rows) {
    if (r.points <= 0) continue;
    const e = by.get(r.team_id) ?? { name: r.team_name, wins: 0, pts: 0 };
    e.wins++; e.pts += r.points; by.set(r.team_id, e);
  }
  const list = [...by.entries()].sort((a, b) => b[1].pts - a[1].pts || b[1].wins - a[1].wins);
  if (!list.length) return null;
  return (
    <section className="panel mb-3 p-4">
      <p className="font-bold">Superlative leaders</p>
      <p className="text-xs text-muted-foreground">Positive awards won this season and BB Points earned from them.</p>
      <div className="mt-2 divide-y divide-border">
        {list.map(([id, e], i) => (
          <div key={id} className={`flex items-center gap-2 py-1.5 text-sm ${id === myTeamId ? "text-primary" : ""}`}>
            <span className="num w-5 text-xs font-bold">{i === 0 ? <Crown className="h-3.5 w-3.5 text-warning" /> : i + 1}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{e.name}</span>
            <span className="num text-xs text-muted-foreground">{e.wins} won</span>
            <span className="num w-12 text-right text-xs">{e.pts} pts</span>
          </div>
        ))}
      </div>
    </section>
  );
}
