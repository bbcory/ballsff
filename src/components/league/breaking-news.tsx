import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, RefreshCw, Zap } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { breakingNewsQuery } from "@/lib/news-queries";

const STORE_KEY = "bb.breaking-news.open";

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (!Number.isFinite(mins)) return "";
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

/** Live league-wide injury and news wire. Drag the handle down to hide it, up to bring it back. */
export function BreakingNews({ limit = 8, sport = "nfl" }: { limit?: number; sport?: "nfl" | "nba" | "nhl" | "mlb" | "ncaaf" }) {
  const { data, isFetching, refetch, dataUpdatedAt } = useQuery(breakingNewsQuery(limit, sport));
  const [open, setOpen] = useState(true);
  const dragStart = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORE_KEY);
      if (saved !== null) setOpen(saved === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  function toggle(next: boolean) {
    setOpen(next);
    try {
      localStorage.setItem(STORE_KEY, next ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }

  const items = data?.items ?? [];
  if (items.length === 0) return null;

  const checked = data?.checkedAt ?? new Date(dataUpdatedAt).toISOString();

  return (
    <section className="panel mb-4 overflow-hidden">
      <div
        onTouchStart={(e) => {
          dragStart.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          const start = dragStart.current;
          dragStart.current = null;
          const end = e.changedTouches[0]?.clientY;
          if (start == null || end == null) return;
          const delta = end - start;
          if (delta > 28) toggle(false);
          else if (delta < -28) toggle(true);
        }}
      >
        <button
          type="button"
          onClick={() => toggle(!open)}
          aria-expanded={open}
          className="flex min-h-11 w-full items-center gap-2 px-4 py-3 text-left"
        >
          <Zap className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg uppercase tracking-tight">Breaking news</h2>
            <p className="text-[11px] text-muted-foreground">
              {isFetching ? "Checking now…" : `Checked ${timeAgo(checked)}`}
            </p>
          </div>
          <span
            role="button"
            tabIndex={0}
            aria-label="Refresh news"
            onClick={(e) => {
              e.stopPropagation();
              void refetch();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                void refetch();
              }
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
        <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-border" aria-hidden />
      </div>

      {open && (
        <div className="space-y-2 px-4 pb-4">
          {items.map((item) => (
            <a
              key={item.id}
              href={item.url || undefined}
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-border bg-surface-2 p-3"
            >
              <div className="mb-1 flex items-center gap-2">
                {item.severity === "injury" ? (
                  <Badge variant="destructive" className="text-[10px]">
                    Injury
                  </Badge>
                ) : null}
                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {timeAgo(item.publishedAt)}
                </span>
              </div>
              <p className="text-sm font-semibold leading-snug">{item.headline}</p>
              {item.summary ? (
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.summary}</p>
              ) : null}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
