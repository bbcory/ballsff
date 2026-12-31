import { useState } from "react";
import { longAgo, STALE_GAME } from "@/lib/back-after";
import { arcadeOn } from "@/lib/rebuild/arcade";

/** Over the franchise when a game was left in the middle: go on with it, or let the coaches finish. Nothing behind it can be pressed. */
export function GameWaiting({ coaches, onGo, onFinish, since }: { coaches: string; onGo: () => void; onFinish: () => void; /** When the game was left, where going on with the season finishes it safely: then an old one is only a line. */ since?: number }) {
  // (Taken once: what the season writes while he is here must not make it loud again.)
  const [old] = useState(() => since !== undefined && arcadeOn() && longAgo(since, STALE_GAME));
  if (old)
    return (
      <div className="fixed inset-x-3 bottom-[calc(5.75rem+var(--safe-bottom,0px))] z-40 flex items-center gap-2 rounded-2xl border border-border bg-background p-3 text-[14px]">
        <p className="min-w-0 flex-1">A game is still waiting.</p>
        <button type="button" onClick={onGo} className="min-h-11 px-2 font-bold text-primary">Go on</button>
        <button type="button" onClick={onFinish} className="min-h-11 px-2 text-muted-foreground">Let the {coaches} finish</button>
      </div>
    );
  return (
    <div role="dialog" aria-modal="true" aria-label="Your game is waiting" className="fixed inset-0 z-[80] flex items-center justify-center bg-background/85 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-5 text-center">
        <p className="font-display text-3xl leading-none">Your game is waiting</p>
        <p className="mt-2 text-[15px] leading-snug">What you played stands.</p>
        <button type="button" onClick={onGo} className="mt-4 min-h-12 w-full rounded-2xl bg-primary px-4 font-bold text-primary-foreground">
          Go on
        </button>
        <button type="button" onClick={onFinish} className="mt-2 min-h-12 w-full rounded-2xl border border-border bg-surface px-4 font-bold">
          Let the {coaches} finish
        </button>
      </div>
    </div>
  );
}
