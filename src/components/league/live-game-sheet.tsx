/**
 * Tapping the score/clock chip on a player row opens this: his game in full
 * (score and clock with a link into the live game feed, points against the
 * projection, league scoring, stat line). Separate from the full player card
 * (news / schedule / season log), which opens from the name or headshot.
 */
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PlayerGamePanel } from "@/components/league/player-game-panel";
import type { PlayerRow } from "@/lib/lineup.server";

export function LiveGameSheet({ player, open, onOpenChange }: { player: PlayerRow | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  if (!player) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-sm overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">{player.name} — game</DialogTitle>
        </DialogHeader>
        <p className="-mt-2 text-xs text-muted-foreground">{player.position} · {player.nflTeam || "FA"}</p>
        <PlayerGamePanel player={player} />
      </DialogContent>
    </Dialog>
  );
}
