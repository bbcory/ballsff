/** Football, the passer in the last two minutes of a half: call a timeout or spike the ball. Under the scoreboard on the right, away from both thumbs, and only until the snap (rules: lib/rebuild/coach-clock.ts). */
import { Fragment } from "react";

export function TwoMinute({ left, spike, onTimeout, onSpike }: { /** Timeouts he has; null: the clock stands, there is nothing to stop. */ left: number | null; spike: boolean; onTimeout: () => void; onSpike: () => void }) {
  if (!left && !spike) return null;
  const box = "pointer-events-auto flex h-11 items-center gap-2 border-b-[3px] border-primary bg-background/90 px-3 font-display text-base uppercase leading-none text-foreground active:brightness-125";
  return (
    <Fragment>
      {!!left && (
        <button type="button" onClick={onTimeout} aria-label={`Timeout, ${left} left`} className={box}>
          Timeout
          <span className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className={`h-1.5 w-3 -skew-x-12 ${i < left ? "bg-primary" : "bg-foreground/25"}`} />
            ))}
          </span>
        </button>
      )}
      {spike && (
        <button type="button" onClick={onSpike} className={box}>
          Spike
        </button>
      )}
    </Fragment>
  );
}
