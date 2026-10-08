import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Rss } from "lucide-react";
import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { SPORTS_WIRE, WIRE_SPORT_LABELS, wireSourcesFor, type WireSport } from "@/lib/sports-wire";

export const Route = createFileRoute("/live/wire")({
  head: () => ({
    meta: [
      { title: `Sports Wire — Bluesky News Follows | ${APP_NAME}` },
      {
        name: "description",
        content:
          "A curated list of Bluesky accounts to follow for fast sports news: insiders, reporters, stats and newsrooms across NFL, NBA, MLB, NHL, soccer and college football.",
      },
      { property: "og:title", content: `Sports Wire — Bluesky News Follows | ${APP_NAME}` },
      {
        property: "og:description",
        content: "Curated Bluesky follows for fast sports news, filterable by sport.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SportsWirePage,
});

type Filter = WireSport | "all";

const FILTERS: Filter[] = ["all", "nfl", "nba", "mlb", "nhl", "soccer", "ncaaf"];

function SportsWirePage() {
  const [filter, setFilter] = useState<Filter>("all");
  const sources = useMemo(() => wireSourcesFor(filter), [filter]);

  return (
    <LiveShell title="Sports Wire">
      <div className="space-y-4 px-4 pb-8 pt-3">
        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-2 p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Rss className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm tracking-wide text-foreground">Follow the news where it breaks</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              Our curated Bluesky follows for fast, reliable updates in every sport. Tap any card to open the
              profile and follow it. Accounts marked <span className="font-semibold text-foreground">Bot</span> are
              automated mirrors, not the person themselves.
            </p>
          </div>
        </div>

        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                filter === f
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface-2 text-muted-foreground active:text-foreground"
              }`}
            >
              {f === "all" ? "All" : WIRE_SPORT_LABELS[f]}
            </button>
          ))}
        </div>

        <ul className="space-y-2">
          {sources.map((s) => (
            <li key={s.url}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3 transition-colors active:border-primary/40"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 font-display text-sm tracking-wide text-primary">
                  {s.name
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-semibold text-foreground">{s.name}</p>
                    {s.bot && (
                      <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/15 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-amber-400">
                        Bot
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {s.role} · {WIRE_SPORT_LABELS[s.sport]}
                  </p>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
              </a>
            </li>
          ))}
        </ul>

        <p className="text-center text-[10px] text-muted-foreground">
          {sources.length} of {SPORTS_WIRE.length} follows · opens Bluesky in a new tab
        </p>
      </div>
    </LiveShell>
  );
}
