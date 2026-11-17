/** Countdown ring for the pick clock, with a pulse when time is nearly up. */
import { useEffect, useState } from "react";
import { formatClock } from "./shared";

export function ClockRing({
  expiresAt,
  secondsPerPick,
  paused,
  autopicking,
  skewMs,
}: {
  expiresAt: string | null;
  secondsPerPick: number;
  paused?: boolean;
  /** Time ran out and the autopick is being made: show AUTO, not a new countdown. */
  autopicking?: boolean | undefined;
  /** Server time minus this phone's time, so a phone whose clock is off still counts down right. */
  skewMs?: number | undefined;
}) {
  const skew = skewMs ?? 0;
  const [left, setLeft] = useState(() => remaining(expiresAt, skew));

  useEffect(() => {
    if (paused || !expiresAt) return;
    setLeft(remaining(expiresAt, skew)); // a new clock shows at once, not a second later
    const t = setInterval(() => setLeft(remaining(expiresAt, skew)), 250);
    return () => clearInterval(t);
  }, [expiresAt, paused, skew]);

  if (autopicking && !paused) {
    return (
      <span className="relative inline-flex h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-full border-2 border-destructive px-1 bb-pulse" aria-label="Time's up, autopicking">
        <span className="text-[8px] font-black uppercase text-destructive">Auto</span>
      </span>
    );
  }

  if (paused || !expiresAt) return null;

  const total = Math.max(1, secondsPerPick);
  // Pick 1's head start: the ring holds full until the real clock begins.
  const shown = Math.min(left, total);
  const pct = Math.max(0, Math.min(1, shown / total));
  const urgent = left <= 10;
  const size = 34;
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${urgent ? "bb-pulse" : ""}`}
      aria-label={`${formatClock(shown)} left on the clock`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth="3" className="text-border" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className={urgent ? "text-destructive" : "text-primary"}
        />
      </svg>
      <span className={`num absolute text-[10px] font-bold ${urgent ? "text-destructive" : "text-foreground"}`}>
        {formatClock(shown)}
      </span>
    </span>
  );
}

function remaining(expiresAt: string | null, skewMs = 0): number {
  if (!expiresAt) return 0;
  return Math.max(0, (new Date(expiresAt).getTime() - (Date.now() + skewMs)) / 1000);
}
