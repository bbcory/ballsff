/** Tiny eye + count showing who is watching a game right now. */
import { useState } from "react";
import { Eye } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useGameViewers } from "@/lib/game-presence";

export function GameViewers({
  gameId,
  size = "sm",
  className = "",
}: {
  gameId: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const { viewersFor } = useGameViewers();
  const [open, setOpen] = useState(false);
  const watchers = viewersFor(gameId);
  if (watchers.length === 0) return null;

  const text = size === "md" ? "text-[11px]" : "text-[9px]";
  const icon = size === "md" ? "h-3.5 w-3.5" : "h-2.5 w-2.5";

  return (
    <>
      <button
        type="button"
        aria-label={`${watchers.length} watching now`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className={`flex shrink-0 items-center gap-0.5 rounded-full bg-muted/60 px-1.5 py-0.5 font-semibold tabular-nums text-muted-foreground ${text} ${className}`}
      >
        <Eye className={icon} />
        {watchers.length}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-base">Watching now</DialogTitle>
          </DialogHeader>
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {watchers.map((v) => (
              <li
                key={v.id}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm"
              >
                <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-success" />
                <span className="truncate">{v.name}</span>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
