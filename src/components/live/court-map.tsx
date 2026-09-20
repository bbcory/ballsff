/**
 * Basketball half court with every shot the feed has published.
 *
 * Makes are filled, misses are hollow, the newest shots are brighter and the
 * very last one pulses. Tapping a team name shows only that team's shots.
 * Purely visual — the shots come in as props.
 */

import { useState } from "react";

import { cn } from "@/lib/utils";

export interface CourtShot {
  key: string | number;
  /** 0-100 across the floor, 0-100 from the baseline the hoop sits on. */
  x: number;
  y: number;
  made: boolean | null;
  team: string;
  label?: string;
}

function pct(value: number) {
  return Math.max(0, Math.min(100, value));
}

export function CourtMap({
  shots,
  homeCode,
  awayCode,
  caption,
  className,
}: {
  shots: CourtShot[];
  homeCode?: string;
  awayCode?: string;
  caption?: string;
  className?: string;
}) {
  const [team, setTeam] = useState<string>("");
  if (shots.length === 0) return null;

  const forTeam = team ? shots.filter((s) => s.team === team) : shots;
  const shown = forTeam.slice(0, 20);
  const tabs = [
    { code: "", label: "Both" },
    ...[awayCode, homeCode].filter((c): c is string => Boolean(c)).map((c) => ({ code: c, label: c })),
  ];

  // Hot zones: a 3x3 grid of the floor, tinted where shots are dropping.
  const zones = Array.from({ length: 9 }, () => ({ made: 0, total: 0 }));
  for (const s of forTeam) {
    const col = Math.min(2, Math.max(0, Math.floor(pct(s.x) / 34)));
    const row = Math.min(2, Math.max(0, Math.floor(pct((s.y * 47) / 38) / 34)));
    const zone = zones[row * 3 + col];
    if (!zone) continue;
    zone.total += 1;
    if (s.made) zone.made += 1;
  }



  return (
    <div className={cn("space-y-1", className)}>
      {tabs.length > 1 ? (
        <div className="flex gap-1">
          {tabs.map((t) => (
            <button
              key={t.code || "both"}
              type="button"
              onClick={() => setTeam(t.code)}
              className={`h-6 flex-1 rounded-md border text-[10px] font-semibold uppercase tracking-wide ${
                team === t.code
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border bg-background text-muted-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      ) : null}

      {/* 50ft across and the front 38ft of the floor, where shots come from. */}
      <div className="relative aspect-[50/38] w-full overflow-hidden rounded-md border border-border/70 bg-[hsl(var(--chart-2)/0.12)]">
        {/* Hot zones — a faint tint where a team is shooting well from */}
        {zones.map((z, i) =>
          z.total >= 2 && z.made / z.total >= 0.5 ? (
            <span
              key={`z${i}`}
              className="absolute bg-primary/10"
              style={{
                left: `${(i % 3) * 33.4}%`,
                top: `${Math.floor(i / 3) * 33.4}%`,
                width: "33.4%",
                height: "33.4%",
              }}
            />
          ) : null,
        )}
        {/* Backboard and rim at the top */}

        <span className="absolute left-1/2 top-[2.5%] h-[2px] w-[12%] -translate-x-1/2 bg-foreground/50" />
        <span className="absolute left-1/2 top-[5%] size-2.5 -translate-x-1/2 rounded-full border-2 border-destructive/70" />
        {/* Paint */}
        <span className="absolute left-1/2 top-0 h-[49%] w-[32%] -translate-x-1/2 border border-foreground/25" />
        {/* Free throw circle */}
        <span className="absolute left-1/2 top-[49%] size-[24%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/25" />
        {/* Three point arc */}
        <span className="absolute left-1/2 top-[5%] h-[64%] w-[94%] -translate-x-1/2 rounded-b-full border-x border-b border-foreground/30" />
        {/* Half court line */}
        <span className="absolute inset-x-0 bottom-0 h-px bg-foreground/25" />

        {shown.map((s, i) => {
          const fresh = i < 6;
          const last = i === 0;
          return (
            <span
              key={s.key}
              title={s.label ?? ""}
              className={cn(
                "absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border",
                s.made ? "bg-primary" : "bg-transparent",
                s.made ? "border-primary" : "border-muted-foreground",
                fresh ? "opacity-100" : "opacity-40",
                last && "size-2.5 animate-pulse shadow",
              )}
              style={{ left: `${pct(s.x)}%`, top: `${pct((s.y * 47) / 38)}%` }}
            />
          );
        })}
      </div>

      <p className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wide text-muted-foreground">
        <span className="truncate">{caption ?? ""}</span>
        <span className="shrink-0">Filled = make</span>
      </p>
    </div>
  );
}
