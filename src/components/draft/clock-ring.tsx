/** Countdown ring for the pick clock, with a pulse when time is nearly up. */
import { useEffect, useState } from "react";
import { formatClock } from "./shared";

export function ClockRing({
  expiresAt,
  secondsPerPick,
  paused,
}: {
  expiresAt: string | null;
  secondsPerPick: number;
  paused?: boolean;
}) {
  const [left, setLeft] = useState(() => remaining(expiresAt));

  useEffect(() => {
    if (paused || !expiresAt) return;
    const t = setInterval(() => setLeft(remaining(expiresAt)), 1000);
    return () => clearInterval(t);
  }, [expiresAt, paused]);

  if (paused || !expiresAt) return null;

  const total = Math.max(1, secondsPerPick);
  const pct = Math.max(0, Math.min(1, left / total));
  const urgent = left <= 10;
  const size = 34;
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${urgent ? "animate-pulse" : ""}`}
      aria-label={`${formatClock(left)} left on the clock`}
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
        {formatClock(left)}
      </span>
    </span>
  );
}

function remaining(expiresAt: string | null): number {
  if (!expiresAt) return 0;
  return Math.max(0, (new Date(expiresAt).getTime() - Date.now()) / 1000);
}
