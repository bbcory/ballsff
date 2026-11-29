/**
 * Shared live game treatment for a player row: a pulsing dot while his game is
 * being played, the real NFL score and clock, a red-zone tag when his team has
 * the ball inside the 20, and a position-aware stat line.
 */
import { useState } from "react";
import { Check } from "lucide-react";

import type { PlayerRow } from "@/lib/lineup.server";
import { LiveGameSheet } from "./live-game-sheet";


/** Border/background tone for the whole row based on live state. */
export function liveRowTone(player: PlayerRow | null | undefined) {
  if (!player) return "";
  if (player.isStale) return "";
  if (player.isRedZone) return "border-destructive/60 bg-destructive/10";
  if (player.gameStatus === "in") return "border-success/40 bg-success/5";
  if (player.gameStatus === "post") return "bg-muted/50";
  return "";
}

/** His game is over: the points are final. */
export function isDone(player: PlayerRow | null | undefined) {
  return player?.gameStatus === "post";
}

/** Solid "✓ Final" pill shown where the projection was once a player's game has ended. */
export function FinalTag({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 rounded bg-foreground/15 px-1 text-[9px] font-bold uppercase leading-4 tracking-wide text-foreground/80 ${className}`}>
      <Check className="h-2.5 w-2.5" strokeWidth={3} />Final
    </span>
  );
}

function kickoffLabel(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
}

/** "CIN 17-14 · Q3 4:12" while live, "Final" after, kickoff before. */
export function gameContextLabel(player: PlayerRow) {
  if (player.eliminated) return "OUT · team eliminated";
  if (player.gameStatus === "bye") return "BYE";
  if (player.gameStatus === "in" && player.isStale) return player.gameScore ? `${player.gameScore} · delayed` : "Scores delayed";
  if (player.gameStatus === "in") {
    const period = player.period || 1;
    const quarter = period > 4 ? "OT" : `Q${period}`;
    const clock = `${quarter}${player.clock ? ` ${player.clock}` : ""}`;
    return player.gameScore ? `${player.gameScore} · ${clock}` : clock;
  }

  if (player.gameStatus === "post") return player.gameScore ? `Final ${player.gameScore}` : "Final";
  const time = kickoffLabel(player.kickoff);
  return time ? `${player.opponent} ${time}` : player.opponent;
}

export function LiveDot({ player }: { player: PlayerRow }) {
  if (player.gameStatus !== "in" || player.isStale) return null;
  return (
    <span className={`relative flex h-1.5 w-1.5 shrink-0 ${player.isRedZone ? "text-destructive" : "text-success"}`} aria-hidden>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-70" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
    </span>
  );
}

export function RedZoneTag({ player }: { player: PlayerRow }) {
  if (!player.isRedZone || player.isStale) return null;
  return (
    <span className="rounded border border-destructive/50 bg-destructive/20 px-1 text-[9px] font-bold uppercase leading-tight text-destructive">
      RZ
    </span>
  );
}

/** Game context + stat line, stacked, truncating before it can push the row. */
export function LivePlayerMeta({
  player,
  align = "left",
  interactive = true,
}: {
  player: PlayerRow;
  align?: "left" | "right";
  /** Off inside the lineup editor, where the whole row is a move target. */
  interactive?: boolean;
}) {
  const justify = align === "right" ? "justify-end" : "";
  const [open, setOpen] = useState(false);
  const tappable = interactive && (player.gameStatus === "in" || player.gameStatus === "post");

  const openSheet = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen(true);
  };

  return (
    <>
      <span
        role={tappable ? "button" : undefined}
        tabIndex={tappable ? 0 : undefined}
        aria-label={tappable ? `${player.name} game stats` : undefined}
        onClick={tappable ? openSheet : undefined}
        onKeyDown={tappable ? (e) => { if (e.key === "Enter" || e.key === " ") openSheet(e); } : undefined}
        className={`flex items-center gap-1 text-[10px] text-muted-foreground ${justify} ${tappable ? "cursor-pointer underline decoration-dotted underline-offset-2 hover:text-foreground" : ""}`}
      >
        <LiveDot player={player} />
        <span className="truncate">{gameContextLabel(player)}</span>
        <RedZoneTag player={player} />
      </span>
      {player.statLine && (
        <span className={`block truncate text-[10px] ${player.gameStatus === "in" && !player.isStale ? "text-foreground/80" : "text-muted-foreground"} ${align === "right" ? "text-right" : ""}`}>
          {player.statLine}
        </span>
      )}
      {tappable && <LiveGameSheet player={player} open={open} onOpenChange={setOpen} />}
    </>
  );
}

