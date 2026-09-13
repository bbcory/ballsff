import type { EspnPlayerGame } from "@/lib/espn-players.server";

function ratingTone(rating: number) {
  if (rating >= 9) return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  if (rating >= 7) return "bg-lime-500/15 text-lime-400 border-lime-500/30";
  if (rating >= 5) return "bg-amber-500/15 text-amber-400 border-amber-500/30";
  if (rating >= 3) return "bg-orange-500/15 text-orange-400 border-orange-500/30";
  return "bg-destructive/15 text-destructive border-destructive/30";
}

/** Full-season game list: opponent, 1-10 matchup rating, projection or result. */
export function PlayerSchedule({ schedule, week }: { schedule: EspnPlayerGame[]; week: number }) {
  if (schedule.length === 0) {
    return <p className="p-4 text-sm text-muted-foreground">The NFL schedule for this player is not available right now.</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 pb-2">
        <span className="text-[10px] font-semibold uppercase text-muted-foreground">Week · Opponent</span>
        <span className="flex items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase text-muted-foreground">Matchup</span>
          <span className="flex items-center gap-1">
            {[
              { label: "Tough", tone: "border-orange-500/30 bg-orange-500/15 text-orange-400" },
              { label: "Even", tone: "border-amber-500/30 bg-amber-500/15 text-amber-400" },
              { label: "Smash", tone: "border-emerald-500/30 bg-emerald-500/15 text-emerald-400" },
            ].map((b) => (
              <span key={b.label} className={`rounded border px-1 py-px text-[8px] font-bold uppercase ${b.tone}`}>
                {b.label}
              </span>
            ))}
          </span>
          <span className="text-[10px] font-semibold uppercase text-muted-foreground">· Points</span>
        </span>
      </div>
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        {schedule.map((game) => {
          const current = game.week === week;
          return (
            <div
              key={game.week}
              className={`flex items-center gap-3 px-3 py-2.5 ${current ? "bg-primary/10" : game.bye ? "bg-muted/30" : ""}`}
            >
              <div className="w-9 shrink-0">
                <p className="num text-xs font-bold">W{game.week}</p>
              </div>
              <p className="min-w-0 flex-1 truncate text-sm">
                {game.bye ? <span className="text-muted-foreground">Bye week</span> : game.opponent}
              </p>
              {!game.bye && game.rating > 0 && (
                <span className={`num rounded border px-1.5 py-0.5 text-[10px] font-bold ${ratingTone(game.rating)}`}>
                  {game.rating}/10
                </span>
              )}
              <div className="w-16 text-right">
                {game.bye ? (
                  <p className="text-xs text-muted-foreground">—</p>
                ) : game.played && game.actual !== null ? (
                  <>
                    <p className="num text-sm font-bold">{game.actual.toFixed(1)}</p>
                    <p className="text-[9px] uppercase text-muted-foreground">Scored</p>
                  </>
                ) : (
                  <>
                    <p className="num text-sm font-bold text-muted-foreground">{game.projection.toFixed(1)}</p>
                    <p className="text-[9px] uppercase text-muted-foreground">{game.projectionIsEstimate ? "Est." : "Proj"}</p>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="px-1 pt-2 text-[10px] leading-relaxed text-muted-foreground">
        Matchup rating: 10 is the softest defense, 1 is the toughest. Weeks marked “Est.” use a projection estimated from the
        season outlook — ESPN only publishes a live projection for the current week.
      </p>
    </div>
  );
}
