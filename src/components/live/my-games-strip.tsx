import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";

import { ScoreBox } from "@/components/live/score-box";
import { useAuth } from "@/lib/auth";
import { myDayQuery } from "@/lib/my-day.functions";
import { playersNote } from "@/lib/my-day";
import { SPORT_LONG_NAMES, type SportKey } from "@/lib/sports-config";

/**
 * Scores, every sport: today's games with your fantasy players or your favorite teams, live first
 * (Dec 22, 2026, Cory: "every game with one of my fantasy players or favorite teams, on one screen").
 * The full list, with tomorrow and events, is My Day.
 */
export function MyGamesStrip() {
  const { user } = useAuth();
  const day = useQuery({ ...myDayQuery, enabled: Boolean(user) });
  const games = (day.data?.games ?? []).filter((g) => g.group === "live" || g.group === "today" || g.group === "final");
  if (!user || games.length === 0) return null;
  const live = games.filter((g) => g.group === "live").length;
  return (
    <section className="mb-3">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <h2 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
          <Trophy className="h-3.5 w-3.5 text-primary" />My games
          {live > 0 ? <span className="rounded-full bg-destructive/15 px-1.5 text-[9px] font-extrabold tracking-wider text-destructive">{live} live</span> : null}
        </h2>
        <Link to="/today" className="text-[10px] font-semibold uppercase text-primary">See all</Link>
      </div>
      <div className="-mx-2 flex gap-1.5 overflow-x-auto px-2 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {games.slice(0, 12).map((g) => (
          <div key={`${g.sport}:${g.externalId}`} className="w-[172px] shrink-0">
            <ScoreBox
              game={g}
              date={g.gameDate}
              competition={g.competition}
              favorite={Boolean(g.mine)}
              favoriteCodes={g.mine ? [g.mine] : []}
              leagueLabel={SPORT_LONG_NAMES[g.sport as SportKey] ?? ""}
              note={playersNote(g.players)}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
