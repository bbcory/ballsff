import type { ReactNode } from "react";
import { LockKeyhole } from "lucide-react";

import { PlayerAvatar } from "@/components/league/player-avatar";
import { MatchupGradeChip } from "@/components/league/matchup-grade-chip";
import { gameContextLabel } from "@/components/league/live-player-meta";
import type { PlayerRow } from "@/lib/lineup.server";
import { PointsBreakdownButton, notPlayingLabel } from "@/components/league/points-breakdown";

export const SLOT_LABEL: Record<string, string> = { DEF: "D/ST", BN: "BE", IR: "IR" };

const OUT = /^(O|OUT|IR|D|DOUBTFUL|PUP|SUS|SUSPENDED|NA)$/i;

/** Tone for the row's left status edge: live, red zone, out, questionable. */
function edgeTone(player: PlayerRow | null, starter: boolean) {
  if (!player) return starter ? "bg-destructive" : "bg-transparent";
  if (player.isRedZone && !player.isStale) return "bg-destructive";
  if (player.gameStatus === "in" && !player.isStale) return "bg-success";
  if (starter && (player.eliminated || player.gameStatus === "bye" || OUT.test(player.injury))) return "bg-destructive";
  if (/^(Q|QUESTIONABLE)$/i.test(player.injury)) return "bg-warning";
  return "bg-transparent";
}

/** Rough share of the game played, from the period alone (clocks differ by sport). */
export function gameProgress(player: PlayerRow | null, totalPeriods: number): number | null {
  if (!player || player.gameStatus !== "in" || player.isStale || !player.period) return null;
  return Math.min(0.97, Math.max(0.03, (player.period - 0.5) / totalPeriods));
}

/** One tight lineup row: slot, headshot, player, game, points and projection. */
export function LineupRow({
  slot,
  player,
  starter,
  locked,
  changed,
  onTap,
  totalPeriods = 4,
}: {
  slot: string;
  player: PlayerRow | null;
  starter: boolean;
  locked: boolean;
  changed?: boolean;
  onTap: () => void;
  /** 4 quarters, 3 hockey periods, 9 innings. */
  totalPeriods?: number;
}) {
  const live = player?.gameStatus === "in" && !player.isStale;
  const progress = gameProgress(player, totalPeriods);
  const injury = player?.injury && !/^(ACTIVE|A)$/i.test(player.injury) ? player.injury : "";
  return (
    <button
      type="button"
      onClick={onTap}
      className="relative grid h-[46px] w-full grid-cols-[2.4rem_2.1rem_minmax(0,1fr)_auto] items-center gap-2 pl-2.5 pr-3 text-left transition-colors active:bg-surface-2"
    >
      <span className={`absolute inset-y-1.5 left-0 w-[3px] rounded-r ${edgeTone(player, starter)}`} />
      {progress !== null && (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-success/15">
          <span className="block h-full bg-success/70" style={{ width: `${Math.round(progress * 100)}%` }} />
        </span>
      )}
      <span
        className={`flex h-6 items-center justify-center rounded-md text-[10px] font-bold uppercase tracking-wide ${
          starter ? "bg-primary/15 text-primary" : "bg-surface-2 text-muted-foreground"
        } ${changed ? "ring-1 ring-primary" : ""}`}
      >
        {SLOT_LABEL[slot] ?? slot}
      </span>
      {player ? (
        <PlayerAvatar playerId={player.id} headshot={player.headshot} name={player.name} position={player.position} proTeam={player.nflTeam} size={32} />
      ) : (
        <span className="h-8 w-8 rounded-full border border-dashed border-border" />
      )}
      <span className="min-w-0">
        <span className="flex min-w-0 items-center gap-1">
          <span className={`truncate text-[13px] font-semibold leading-tight ${player ? "" : "text-muted-foreground"}`}>
            {player?.name ?? "Empty"}
          </span>
          {injury && <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase leading-4 text-destructive">{injury}</span>}
          {locked && <LockKeyhole className="h-3 w-3 shrink-0 text-muted-foreground" />}
        </span>
        <span className="flex min-w-0 items-center gap-1 text-[11px] leading-tight text-muted-foreground">
          {player ? (
            <>
              <span className="shrink-0 font-medium text-foreground/70">{player.position} · {player.nflTeam || "FA"}</span>
              <span className={`truncate ${live ? "text-success" : ""}`}>
                {live && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-success align-middle" />}
                {gameContextLabel(player)}
              </span>
            </>
          ) : (
            <span>Tap to fill this spot</span>
          )}
        </span>
      </span>
      <span className="flex flex-col items-end">
        <span className={`font-display text-base leading-none tabular-nums ${player && player.points > 0 ? "" : "text-muted-foreground"}`}>
          {player?.breakdown && (player.points !== 0 || player.gameStatus === "in" || player.gameStatus === "post") ? <PointsBreakdownButton player={player} /> : player ? player.points.toFixed(1) : "—"}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[10px] tabular-nums text-muted-foreground">
          {notPlayingLabel(player) ? (
            <span className="font-bold uppercase text-destructive">{notPlayingLabel(player)}</span>
          ) : (
            <>
              {player?.matchupDetail && <MatchupGradeChip detail={player.matchupDetail} interactive={false} />}
              {player ? player.liveProjected.toFixed(1) : ""}
              {player?.liveScript ? (
                <span className="font-bold uppercase text-warning" title={player.liveScript}>
                  {player.liveScript === "Overtime" ? "OT" : player.liveScript === "2-min drill" ? "2M" : player.liveScript === "Heading to OT" ? "OT?" : player.liveScript === "Blowout" ? "BLW" : player.liveScript === "Comeback mode" ? "CMB" : "CLK"}
                </span>
              ) : null}
            </>
          )}
        </span>
      </span>
    </button>
  );
}

export function RowGroup({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <header className="flex h-8 items-center justify-between border-b border-border bg-surface-2/40 px-3">
        <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{title}</h2>
        {right}
      </header>
      <ul className="divide-y divide-border/60">{children}</ul>
    </section>
  );
}
