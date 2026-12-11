/**
 * Matchup screen: where both teams stand against this week's league median (Dec 11, 2026). Only
 * in leagues with the league median game on (standings-rules.ts), regular-season weeks only.
 * Uses the scoreboard the screen already loaded, so it moves live with the scores.
 */
import { useQuery } from "@tanstack/react-query";

import { leagueSettingsQuery, scoreboardQuery } from "@/lib/engine-queries";
import { weekMedian } from "@/lib/standings-rules";

export function MedianLine({ leagueId, week, homeId, awayId }: { leagueId: string | null; week: number; homeId: string; awayId: string | null }) {
  const settings = useQuery(leagueSettingsQuery(leagueId));
  const on = Boolean(settings.data?.settings?.schedule?.median_game);
  const board = useQuery({ ...scoreboardQuery(leagueId, week), enabled: Boolean(leagueId) && on });
  if (!on || !board.data) return null;
  const games = (board.data.games ?? []).filter((g) => !g.isPlayoff);
  const game = games.find((g) => g.home.id === homeId || g.away.id === homeId);
  if (!game) return null;
  const scores = games.flatMap((g) => [Number(g.home.actual ?? 0), Number(g.away.actual ?? 0)]);
  if (scores.every((x) => x === 0)) return null;
  const med = weekMedian(scores);
  if (med == null) return null;
  const sides = [game.home, game.away].filter((s) => s.id === homeId || s.id === awayId || !awayId);
  const final = !board.data.live && board.isFetched;
  return (
    <section className="rounded-xl border border-border bg-card px-3 py-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">League median {final ? "" : "right now"}</p>
        <p className="num font-display text-lg leading-none">{med.toFixed(1)}</p>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {sides.map((s) => {
          const pts = Number(s.actual ?? 0);
          const diff = pts - med;
          const above = diff > 1e-9, below = diff < -1e-9;
          return (
            <div key={s.id} className={`rounded-lg border px-2 py-1.5 ${above ? "border-success/40 bg-success/10" : below ? "border-destructive/30 bg-destructive/5" : "border-border bg-surface-2"}`}>
              <p className="truncate text-[11px] font-semibold">{s.name}</p>
              <p className={`text-[11px] font-bold tabular-nums ${above ? "text-success" : below ? "text-destructive" : "text-muted-foreground"}`}>
                {above ? `+${diff.toFixed(1)} · ${final ? "won" : "winning"} vs median` : below ? `${diff.toFixed(1)} · ${final ? "lost" : "losing"} vs median` : "On the median"}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
