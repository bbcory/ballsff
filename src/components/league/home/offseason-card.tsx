/** Football league home in the off-season: the sports that are on and what to do before next season. */
import { Link } from "@tanstack/react-router";
import { CalendarHeart, Crown, Radio, Swords, Ticket, Trophy } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { isFootballOffseason, isMockSeason, SPORT_NAME, sportsInSeason } from "@/lib/offseason";

export function OffseasonCard() {
  const { activeLeague, leagues, switchLeague } = useActiveLeague();
  const now = new Date();
  if ((activeLeague?.sport ?? "nfl") !== "nfl" || !isFootballOffseason(now, activeLeague?.status)) return null;
  const onNow = sportsInSeason(now);
  const myOthers = leagues.filter((l) => l.sport && onNow.includes(l.sport as never));
  const missing = onNow.filter((s) => !myOthers.some((l) => l.sport === s));
  const row = "flex items-center gap-3 rounded-lg border border-border bg-surface-2 p-3 text-left";

  return (
    <section className="panel mb-3 p-4">
      <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground"><CalendarHeart className="h-4 w-4" />While football's off</h2>
      <div className="mt-3 grid gap-2">
        {myOthers.map((l) => (
          <button key={l.id} type="button" onClick={() => switchLeague(l.id)} className={row}>
            <Trophy className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{l.name}</span><span className="text-[11px] text-muted-foreground">Your {SPORT_NAME[l.sport as keyof typeof SPORT_NAME]} league is in season</span></span>
          </button>
        ))}
        {missing.length > 0 && (
          <Link to="/leagues" className={row}>
            <Swords className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Start a {SPORT_NAME[missing[0]!]} league with this group</span><span className="text-[11px] text-muted-foreground">Same screens and tools, with daily lineups</span></span>
          </Link>
        )}
        {onNow[0] && (
          <Link to="/live" search={{ sport: onNow[0], date: undefined, tab: "scores" }} className={row}>
            <Radio className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Live {SPORT_NAME[onNow[0]]} scores</span><span className="text-[11px] text-muted-foreground">Box scores, play cards and BB Score</span></span>
          </Link>
        )}
        <Link to="/keepers" className={row}>
          <Crown className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Keeper planner</span><span className="text-[11px] text-muted-foreground">Who's worth keeping, what it costs and where they'd go next year</span></span>
        </Link>
        {activeLeague?.isDynasty && (
          <Link to="/dynasty" className={row}>
            <Crown className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Dynasty off-season</span><span className="text-[11px] text-muted-foreground">Rookie picks, team windows and the rookie draft</span></span>
          </Link>
        )}
        {activeLeague?.isDynasty && (
          <Link to="/dynasty-mock" className={row}>
            <Swords className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Dynasty mock draft</span><span className="text-[11px] text-muted-foreground">Mock a startup off the live dynasty rankings</span></span>
          </Link>
        )}
        {isMockSeason(now) && (
          <Link to="/mock-draft" className={row}>
            <Swords className="h-4 w-4 shrink-0 text-primary" />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Mock draft season</span><span className="text-[11px] text-muted-foreground">Practice against the AI before your real draft</span></span>
          </Link>
        )}
        <Link to="/stubs" className={row}>
          <Ticket className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Going to a game?</span><span className="text-[11px] text-muted-foreground">Log it in Stubs and collect badges</span></span>
        </Link>
      </div>
    </section>
  );
}
