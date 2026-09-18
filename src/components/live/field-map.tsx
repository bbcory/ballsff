/**
 * Small live field graphics.
 *
 * Football: a full 100-yard field with both end zones, yard markers, the first
 * down line and a ball that slides to its new spot as plays land. Hockey gets
 * the same idea on a rink using the location the feed publishes for the last
 * play. Everything is purely visual — no data of its own.
 */

import { cn } from "@/lib/utils";

function clampPct(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, value));
}

export function FootballField({
  ballPct,
  firstDownPct,
  homeCode,
  awayCode,
  possession,
  redZone = false,
  label,
  className,
}: {
  ballPct: number | null;
  firstDownPct?: number | null;
  homeCode?: string;
  awayCode?: string;
  possession?: string;
  redZone?: boolean;
  label?: string;
  className?: string;
}) {
  const ball = clampPct(ballPct);
  const first = clampPct(firstDownPct ?? null);
  if (ball === null) return null;

  // The playing surface sits between the two end zones, each a tenth of the
  // graphic, so a yard line maps cleanly onto the middle 80%.
  const toLeft = (pct: number) => 10 + (pct / 100) * 80;
  // Which way the offence is moving, so the arrow points somewhere sensible.
  const towardHome = first !== null ? first >= ball : true;

  return (
    <div className={cn("space-y-1", className)}>
      <div className="relative h-14 overflow-hidden rounded-md border border-border/70 bg-[hsl(var(--chart-2)/0.18)]">
        {/* End zones */}
        <div className="absolute inset-y-0 left-0 flex w-[10%] items-center justify-center bg-primary/25">
          <span className="rotate-180 text-[8px] font-bold uppercase tracking-wide text-foreground/70 [writing-mode:vertical-rl]">
            {awayCode ?? ""}
          </span>
        </div>
        <div className="absolute inset-y-0 right-0 flex w-[10%] items-center justify-center bg-primary/25">
          <span className="text-[8px] font-bold uppercase tracking-wide text-foreground/70 [writing-mode:vertical-rl]">
            {homeCode ?? ""}
          </span>
        </div>

        {/* Yard lines every 10, with numbers at the 20s */}
        {Array.from({ length: 9 }, (_, i) => (i + 1) * 10).map((yard) => (
          <span
            key={yard}
            className="absolute inset-y-1 w-px bg-foreground/20"
            style={{ left: `${toLeft(yard)}%` }}
          />
        ))}
        {[20, 50, 80].map((yard) => (
          <span
            key={`n${yard}`}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[8px] font-semibold tabular-nums text-foreground/35"
            style={{ left: `${toLeft(yard)}%` }}
          >
            {yard === 50 ? 50 : yard === 20 ? 20 : 20}
          </span>
        ))}

        {/* Red zone shading nearest the target end zone */}
        {redZone ? (
          <span
            className="absolute inset-y-0 w-[16%] bg-destructive/20"
            style={{ left: towardHome ? `${toLeft(80)}%` : `${toLeft(0)}%` }}
          />
        ) : null}

        {/* First down line */}
        {first !== null ? (
          <span
            className="absolute inset-y-0 w-[2px] bg-chart-2 transition-[left] duration-700 ease-out"
            style={{ left: `${toLeft(first)}%` }}
          />
        ) : null}

        {/* Line of scrimmage + ball */}
        <span
          className="absolute inset-y-0 w-[2px] bg-foreground/70 transition-[left] duration-700 ease-out"
          style={{ left: `${toLeft(ball)}%` }}
        />
        <span
          className="absolute top-1/2 flex size-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[50%/60%] bg-[#7a4a22] text-[7px] font-bold text-white shadow transition-[left] duration-700 ease-out"
          style={{ left: `${toLeft(ball)}%` }}
        >
          {towardHome ? "›" : "‹"}
        </span>
      </div>
      {label || possession ? (
        <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
          {[possession ? `${possession} ball` : "", label].filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}

/** Where the last play happened on the ice. */
export function RinkMap({
  x,
  y,
  className,
}: {
  x: number | null;
  y: number | null;
  className?: string;
}) {
  const px = clampPct(x);
  const py = clampPct(y);
  if (px === null || py === null) return null;
  return (
    <div
      className={cn(
        "relative h-12 overflow-hidden rounded-full border border-border/70 bg-[hsl(var(--chart-1)/0.12)]",
        className,
      )}
    >
      <span className="absolute inset-y-0 left-1/2 w-px bg-destructive/50" />
      <span className="absolute inset-y-0 left-[22%] w-px bg-primary/50" />
      <span className="absolute inset-y-0 right-[22%] w-px bg-primary/50" />
      <span className="absolute left-1/2 top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-destructive/50" />
      <span
        className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground shadow transition-all duration-700 ease-out"
        style={{ left: `${px}%`, top: `${py}%` }}
      />
    </div>
  );
}
