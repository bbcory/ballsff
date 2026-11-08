import { Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Public, intentionally high-level explanation of the proprietary BB Score. */
export function BBScoreInfo({ className }: { className?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="What is BB Score?"
          className={cn("h-7 w-7 rounded-full text-muted-foreground", className)}
        >
          <Info className="h-3.5 w-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm gap-3 rounded-lg p-4">
        <DialogHeader className="pr-7 text-left">
          <DialogTitle className="font-display text-lg uppercase">What is BB Score?</DialogTitle>
          <DialogDescription className="text-[13px] leading-relaxed">
            BB Score is BB Sports&apos; 0–100 rating of a player&apos;s impact in one game.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-[13px] leading-relaxed text-muted-foreground">
          <p>
            It considers the player&apos;s full performance and game context, updates while the game is live, and
            becomes final after the game.
          </p>
          <p>
            50 is a normal game. 66+ is a top-10% game, 75+ is top 4%, 88+ is top 0.5%, and 92+ happens about
            once in every 650 player-games.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}