/**
 * Tap a player's fantasy score to see how he got there — each stat and the
 * points it earned under this league's scoring (like ESPN's score breakdown).
 */
import { useState } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PlayerGamePanel } from "@/components/league/player-game-panel";
import type { PlayerRow } from "@/lib/lineup.server";

const OUT = /^(O|OUT|INACTIVE|IR|D|DOUBTFUL|PUP|NFI|SUS|SUSP|SUSPENDED|DNR|NA)$/i;

/** "BYE" / "OUT" when the player won't play this week, else null. */
export function notPlayingLabel(p: PlayerRow | null | undefined): string | null {
  if (!p) return null;
  if (p.eliminated) return "OUT";
  if (p.gameStatus === "bye") return "BYE";
  if (p.gameStatus === "pre" && OUT.test((p.injury ?? "").trim())) return "OUT";
  return null;
}

export function PointsBreakdownButton({ player, className = "" }: { player: PlayerRow; className?: string }) {
  const [open, setOpen] = useState(false);
  const show = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen(true);
  };
  return (
    <>
      <span
        role="button"
        tabIndex={0}
        aria-label={`${player.name} points breakdown`}
        onClick={show}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") show(e); }}
        className={`cursor-pointer underline decoration-dotted decoration-muted-foreground/60 underline-offset-2 ${className}`}
      >
        {player.points.toFixed(1)}
      </span>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[88vh] max-w-sm overflow-y-auto" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="text-base">{player.name} — {player.points.toFixed(1)} pts</DialogTitle>
          </DialogHeader>
          <p className="-mt-2 text-xs text-muted-foreground">{player.position} · {player.nflTeam || "FA"}</p>
          <PlayerGamePanel player={player} />
        </DialogContent>
      </Dialog>
    </>
  );
}
