/**
 * Tapping the score/clock chip on a player row opens this: the player's live
 * box score from the NFL game he is actually playing in. Separate from the
 * full player card (news / schedule / season log), which still opens when you
 * tap the name or headshot.
 */
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { PlayerRow } from "@/lib/lineup.server";
import { statParts } from "@/lib/stat-line";

export function LiveGameSheet({
  player,
  open,
  onOpenChange,
}: {
  player: PlayerRow | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  if (!player) return null;
  const parts = statParts(player.stats, player.position);
  const live = player.gameStatus === "in";
  const period = player.period || 1;
  const clock = `${period > 4 ? "OT" : `Q${period}`}${player.clock ? ` ${player.clock}` : ""}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">{player.name} — game stats</DialogTitle>
        </DialogHeader>

        <div className="rounded-lg border border-border bg-surface-2 px-3 py-2">
          <p className="flex items-center gap-2 text-sm font-semibold">
            {live && (
              <span className={`relative flex h-2 w-2 ${player.isRedZone ? "text-destructive" : "text-success"}`} aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
              </span>
            )}
            {player.gameScore || player.opponent}
          </p>
          <p className="text-xs text-muted-foreground">
            {player.gameStatus === "in" ? clock : player.gameStatus === "post" ? "Final" : player.gameStatus === "bye" ? "Bye week" : "Not started"}
            {player.isRedZone && <span className="ml-2 rounded border border-destructive/50 bg-destructive/20 px-1 text-[10px] font-bold uppercase text-destructive">Red zone</span>}
          </p>
        </div>

        {parts.length ? (
          <dl className="grid grid-cols-2 gap-2">
            {parts.map((p) => (
              <div key={p.label} className="rounded-lg border border-border px-3 py-2">
                <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{p.label}</dt>
                <dd className="font-display text-lg tabular-nums">{p.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">No stats recorded yet.</p>
        )}

        <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
          <span className="text-muted-foreground">Fantasy points</span>
          <span className="font-display text-lg tabular-nums">{player.points.toFixed(1)}</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
          <span className="text-muted-foreground">Live projection</span>
          <span className="font-display text-lg tabular-nums">{player.liveProjected.toFixed(1)}</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
