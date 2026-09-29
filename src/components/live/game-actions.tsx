import { BellRing, MoreHorizontal, RefreshCw, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GameAlertMenu } from "@/components/live/game-alert-menu";

export function GameActions({
  sport,
  competition = "",
  gameId,
  signedIn,
  following,
  refreshing,
  onFollow,
  onRefresh,
}: {
  sport: string;
  competition?: string;
  gameId: string;
  signedIn: boolean;
  following: boolean;
  refreshing: boolean;
  onFollow: () => void;
  onRefresh: () => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-[10px] uppercase">
          <MoreHorizontal className="h-4 w-4" /> Actions
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-2">
        <p className="px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase text-muted-foreground">Game actions</p>
        {signedIn && (
          <Button type="button" variant="ghost" className="h-10 w-full justify-start gap-2 px-2" onClick={onFollow}>
            <Star className={`h-4 w-4 ${following ? "fill-primary text-primary" : ""}`} />
            {following ? "Following game" : "Follow game"}
          </Button>
        )}
        <Button type="button" variant="ghost" className="h-10 w-full justify-start gap-2 px-2" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh now
        </Button>
        {signedIn && sport !== "ufc" && (
          <div className="mt-1 border-t border-border/70 pt-2">
            <div className="mb-1 flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase text-muted-foreground">
              <BellRing className="h-3.5 w-3.5" /> Notifications
            </div>
            <GameAlertMenu sport={sport} competition={competition} externalGameId={gameId} compact />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}