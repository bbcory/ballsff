/**
 * Tap a player's fantasy score to see how he got there — each stat and the
 * points it earned under this league's scoring (like ESPN's score breakdown).
 */
import { useState } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  const parts = player.breakdown ?? [];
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
        <DialogContent className="max-w-sm" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="text-base">{player.name} — {player.points.toFixed(1)} pts</DialogTitle>
          </DialogHeader>
          <p className="-mt-2 text-xs text-muted-foreground">
            {player.position} · {player.nflTeam || "FA"} · {player.gameStatus === "post" ? "Final" : player.gameStatus === "in" ? "Live" : player.opponent}
          </p>
          {parts.length ? (
            <ul className="divide-y divide-border/60 rounded-lg border border-border">
              {parts.map((p, i) => (
                <li key={`${p.label}-${i}`} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>
                    <span className="font-semibold tabular-nums">{p.value}</span>{" "}
                    <span className="text-muted-foreground">{p.label}</span>
                  </span>
                  <span className={`font-display tabular-nums ${p.points < 0 ? "text-destructive" : ""}`}>
                    {p.points > 0 ? "+" : ""}{p.points.toFixed(2).replace(/\.?0+$/, "")}
                  </span>
                </li>
              ))}
              <li className="flex items-center justify-between bg-surface-2/50 px-3 py-2 text-sm font-semibold">
                <span>Total</span>
                <span className="font-display tabular-nums">{player.points.toFixed(1)}</span>
              </li>
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No scoring plays yet.</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
