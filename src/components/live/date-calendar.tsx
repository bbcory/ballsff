import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { gameDaysQuery } from "@/lib/sports-scores-queries";
import type { SportKey } from "@/lib/sports-config";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(y ?? 2026, (m ?? 1) - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function shift(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y ?? 2026, (m ?? 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Month calendar for one league. Only days with games are tappable. */
export function DateCalendar({
  sport,
  selected,
  competition = "",
  onPick,
  onClose,
}: {
  sport: SportKey;
  selected: string;
  competition?: string;
  onPick: (date: string) => void;
  onClose: () => void;
}) {
  const [month, setMonth] = useState(selected.slice(0, 7));
  const { data, isFetching } = useQuery(gameDaysQuery(sport, month, competition));
  const days = new Set(data?.days ?? []);

  const [y, m] = month.split("-").map(Number);
  const year = y ?? new Date().getFullYear();
  const mon = m ?? 1;
  const first = new Date(year, mon - 1, 1).getDay();
  const count = new Date(year, mon, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= count; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full rounded-t-2xl border-t border-border bg-background p-4 pb-[calc(1rem+var(--safe-bottom,0px))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setMonth(shift(month, -1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-display text-sm uppercase tracking-wide">{monthLabel(month)}</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setMonth(shift(month, 1))}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-2"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-2"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase text-muted-foreground">
          {WEEKDAYS.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((date, i) => {
            if (!date) return <span key={`x${i}`} />;
            const has = days.has(date);
            const isSel = date === selected;
            return (
              <button
                key={date}
                type="button"
                disabled={!has}
                onClick={() => has && onPick(date)}
                className={`flex h-10 items-center justify-center rounded-lg text-sm tabular-nums ${
                  isSel
                    ? "bg-primary text-primary-foreground"
                    : has
                      ? "border border-border bg-surface-2 text-foreground"
                      : "text-muted-foreground/30"
                }`}
              >
                {Number(date.slice(8))}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-center text-[10px] uppercase tracking-wide text-muted-foreground">
          {isFetching ? "Loading schedule…" : "Only days with games can be picked"}
        </p>
      </div>
    </div>
  );
}
