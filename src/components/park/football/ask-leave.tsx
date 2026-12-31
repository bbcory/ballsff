/** One short question before a drill is left (227, new look): nothing of it is kept. The old look leaves at once, as it did. */
import { useState, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";

export function useAskLeave(onLeave: () => void): [() => void, ReactNode] {
  const [asking, setAsking] = useState(false);
  const ask = () => (arcadeOn() ? setAsking(true) : onLeave());
  const box = asking ? (
    <div role="alertdialog" aria-label="Leave the drill?" className="pointer-events-auto absolute inset-0 z-[90] flex items-center justify-center bg-background/85" onPointerDown={(e) => e.stopPropagation()}>
      <div className="w-[min(320px,85%)] rounded-2xl border border-border bg-background p-4 text-center">
        <p className="text-[16px] font-semibold text-foreground">Leave? This drill isn't kept.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setAsking(false)} className="h-12 rounded-xl border border-border bg-surface text-sm font-semibold text-foreground">
            Stay
          </button>
          <button type="button" onClick={onLeave} className="h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
            Leave
          </button>
        </div>
      </div>
    </div>
  ) : null;
  return [ask, box];
}
