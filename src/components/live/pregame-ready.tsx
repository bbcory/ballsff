import { useEffect, useState } from "react";
import { Radio } from "lucide-react";

const WINDOW_MS = 30 * 60_000;

function countdown(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * The 30 minutes before a scheduled start: the official time, a countdown,
 * and the play feed already standing by so it fills the moment play begins.
 */
export function PregameReady({ startTime, statusDetail }: { startTime: string | null; statusDetail?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(t);
  }, []);
  if (!startTime || now == null) return null;
  const start = new Date(startTime).getTime();
  const left = start - now;
  if (left > WINDOW_MS) return null;
  const delayed = /delay|postpon/i.test(statusDetail ?? "");
  const late = left <= 0;
  const official = new Date(start).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

  return (
    <section className="mt-2 overflow-hidden rounded-md border border-primary/30 bg-primary/5" aria-live="polite">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60" />
          <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold uppercase leading-tight text-foreground">
            {delayed ? statusDetail : late ? "Starting any moment" : "Game will begin soon"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            Scheduled {official}
            {late && !delayed ? " · games often start a few minutes after the listed time" : ""}
          </p>
        </div>
        {!late ? (
          <span className="shrink-0 rounded bg-surface-2 px-2 py-1 text-[15px] font-bold tabular-nums text-primary">{countdown(left)}</span>
        ) : null}
      </div>
      <div className="border-t border-border/60 bg-card/60 px-3 py-3">
        <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase text-muted-foreground">
          <Radio className="size-3 text-primary" aria-hidden />
          Live feed ready
        </div>
        <ul className="mt-2 space-y-1.5" aria-hidden>
          {[0, 1].map((i) => (
            <li key={i} className="flex items-center gap-2 rounded-md border border-border/60 bg-surface-2/40 px-2 py-2">
              <span className="size-8 shrink-0 animate-pulse rounded-full bg-muted" />
              <span className="flex-1 space-y-1">
                <span className="block h-2.5 w-2/3 animate-pulse rounded bg-muted" />
                <span className="block h-2 w-1/3 animate-pulse rounded bg-muted/70" />
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-muted-foreground">Plays show up here the moment it starts — no need to refresh.</p>
      </div>
    </section>
  );
}
