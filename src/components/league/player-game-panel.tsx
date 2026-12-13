/**
 * A player's game, in full: the score and clock (tap it to open the live game
 * feed in Scores), fantasy points against the projection, how each stat scored
 * under this league's rules, his whole stat line and the matchup grade. Used by
 * both taps on a lineup row: the points and the score chip.
 */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Radio } from "lucide-react";

import { MatchupGradeChip } from "@/components/league/matchup-grade-chip";
import type { PlayerRow } from "@/lib/lineup.server";
import { gradeLabel } from "@/lib/grade-tone";
import { easternDayOf } from "@/lib/scores-sport";
import { fullStatParts } from "@/lib/stat-line";

/** Wraps anything in a link to the live game when we know which game it is; plain otherwise. */
export function LiveGameLink({ gameId, kickoff, sport = "nfl", className, onNavigate, children }: {
  gameId: string | null | undefined;
  kickoff?: string | null | undefined;
  sport?: string;
  className?: string;
  onNavigate?: (() => void) | undefined;
  children: ReactNode;
}) {
  if (!gameId) return <div className={className}>{children}</div>;
  const date = easternDayOf(kickoff ?? null);
  return (
    <Link to="/live/$gameId" params={{ gameId }} search={{ sport, ...(date ? { date } : {}) } as never} onClick={onNavigate} className={className} aria-label="Open the live game">
      {children}
    </Link>
  );
}

function kickoffLabel(iso: string | null) {
  if (!iso) return "Not started";
  return new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
}

export function PlayerGamePanel({ player }: { player: PlayerRow }) {
  const live = player.gameStatus === "in";
  const done = player.gameStatus === "post";
  const period = player.period || 1;
  const clock = `${period > 4 ? "OT" : `Q${period}`}${player.clock ? ` ${player.clock}` : ""}`;
  const breakdown = player.breakdown ?? [];
  const diff = player.points - player.projected;
  const started = live || done;
  // The whole box (targets, carries, per-touch numbers), with zeros once the game is on.
  const stats = fullStatParts(player.stats, player.position, started);
  return (
    <div className="space-y-2.5">
      <LiveGameLink gameId={player.gameStatus === "bye" ? null : player.gameId} kickoff={player.kickoff} className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2.5">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-semibold">
            {live && (
              <span className={`relative flex h-2 w-2 ${player.isRedZone ? "text-destructive" : "text-success"}`} aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
              </span>
            )}
            <span className="truncate">{player.gameScore || player.opponent}</span>
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span>{live ? clock : done ? "Final" : player.gameStatus === "bye" ? "Bye week" : kickoffLabel(player.kickoff)}</span>
            {live && player.isRedZone && <span className="rounded border border-destructive/50 bg-destructive/20 px-1 text-[10px] font-bold uppercase text-destructive">Red zone</span>}
            {live && player.hasPossession && <span className="font-semibold text-foreground">His team has the ball</span>}
            {live && player.liveScript && <span>{player.liveScript}</span>}
          </span>
        </span>
        {player.gameId && player.gameStatus !== "bye" && (
          <span className="flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-primary">
            <Radio className="h-3.5 w-3.5" />{live ? "Live feed" : "Game"}<ChevronRight className="h-3.5 w-3.5" />
          </span>
        )}
      </LiveGameLink>

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { label: "Points", value: player.points },
          { label: live ? "On pace for" : done ? "Final" : "Projected", value: live ? player.liveProjected : done ? player.points : player.liveProjected },
          { label: "Pre-game proj", value: player.projected },
        ].map((t) => (
          <div key={t.label} className="rounded-lg border border-border px-2 py-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{t.label}</p>
            <p className="font-display text-xl tabular-nums">{t.value.toFixed(1)}</p>
          </div>
        ))}
      </div>
      {started && player.projected > 0 && (
        <p className={`text-center text-xs ${diff >= 0 ? "text-success" : "text-muted-foreground"}`}>
          {done
            ? diff >= 0 ? `Beat his projection by ${diff.toFixed(1)}.` : `Finished ${Math.abs(diff).toFixed(1)} under his projection.`
            : player.liveProjected >= player.projected ? `Tracking ${(player.liveProjected - player.projected).toFixed(1)} over his pre-game projection.` : `Tracking ${(player.projected - player.liveProjected).toFixed(1)} under his pre-game projection.`}
        </p>
      )}

      {breakdown.length > 0 && (
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">How he scored in this league</p>
          <ul className="divide-y divide-border/60 rounded-lg border border-border">
            {breakdown.map((p, i) => (
              <li key={`${p.label}-${i}`} className="flex items-center justify-between px-3 py-2 text-sm">
                <span><span className="font-semibold tabular-nums">{p.value}</span> <span className="text-muted-foreground">{p.label}</span></span>
                <span className={`font-display tabular-nums ${p.points < 0 ? "text-destructive" : ""}`}>{p.points > 0 ? "+" : ""}{p.points.toFixed(2).replace(/\.?0+$/, "")}</span>
              </li>
            ))}
            <li className="flex items-center justify-between bg-surface-2/60 px-3 py-2 text-sm font-semibold">
              <span>Total</span>
              <span className="font-display tabular-nums">{player.points.toFixed(1)}</span>
            </li>
          </ul>
        </div>
      )}

      {stats.length > 0 ? (
        <div>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{live ? "His game so far" : "Stat line"}</p>
          <dl className="grid grid-cols-3 gap-1.5">
            {stats.map((p) => (
              <div key={p.label} className="rounded-lg border border-border px-2 py-1.5">
                <dt className="truncate text-[9px] uppercase tracking-wide text-muted-foreground">{p.label}</dt>
                <dd className="font-display text-base tabular-nums">{p.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : breakdown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{started ? "No stats recorded yet." : player.gameStatus === "bye" ? "No game this week." : "Stats show here once the game starts."}</p>
      ) : null}

      {player.matchupDetail && player.gameStatus !== "bye" && (
        <div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
          <MatchupGradeChip detail={player.matchupDetail} compact={false} />
          <span className="min-w-0 text-xs">
            <span className="block text-[10px] font-bold uppercase text-muted-foreground">Matchup</span>
            <span className="block truncate font-semibold">{gradeLabel(player.matchupDetail.grade)} · {player.opponent}</span>
          </span>
        </div>
      )}
    </div>
  );
}
