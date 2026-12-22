import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { DraftBoard, LoreState, SuperlativeGrid, TradesTab, useLore } from "@/components/history/lore";
import { BracketView, RecapView, StandingsView, WeeksView } from "@/components/history/season-views";

const VIEWS = [
  { key: "recap", label: "Recap" },
  { key: "bracket", label: "Bracket" },
  { key: "standings", label: "Standings" },
  { key: "weeks", label: "Weeks" },
  { key: "draft", label: "Draft" },
  { key: "trades", label: "Trades" },
] as const;
type ViewKey = (typeof VIEWS)[number]["key"];

export const Route = createFileRoute("/_league/history_/season/$year")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.year} Season — League History — BB Sports` },
      { name: "description", content: `The ${params.year} season: champion, playoff bracket, standings, every week, the draft and the trades.` },
      { property: "og:title", content: `${params.year} Season — League History` },
      { property: "og:description", content: `Everything that happened in the ${params.year} season.` },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { view?: ViewKey | undefined } => ({ view: VIEWS.some((v) => v.key === s["view"]) ? (s["view"] as ViewKey) : undefined }),
  component: SeasonPage,
});

/**
 * One season, everything about it (History 2.0, Dec 21, 2026): a year switcher and six views. The
 * bracket, finishes, all-play and weekly boards are worked out on the phone from the history games.
 */
function SeasonPage() {
  const { year } = Route.useParams();
  const view = Route.useSearch().view ?? "recap";
  const season = Number(year);
  const q = useLore();
  const data = q.data;
  const s = data?.seasons.find((x) => x.season === season);
  const years = (data?.seasons ?? []).map((x) => x.season).sort((a, b) => a - b);
  const i = years.indexOf(season);
  const prev = i > 0 ? years[i - 1] : undefined;
  const next = i >= 0 && i < years.length - 1 ? years[i + 1] : undefined;
  return (
    <>
      <Link to="/history" className="mb-2 inline-block text-xs text-muted-foreground hover:text-foreground">‹ League History</Link>
      <div className="mb-3 flex items-center justify-between gap-2">
        {prev ? (
          <Link to="/history/season/$year" params={{ year: String(prev) }} search={{ view }} className="flex h-10 w-10 items-center justify-center rounded-full border border-border active:bg-surface-2" aria-label={`${prev} season`}>
            <ChevronLeft className="h-5 w-5" />
          </Link>
        ) : <span className="w-10" />}
        <div className="text-center">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Season</p>
          <h1 className="text-3xl font-black leading-none">{year}</h1>
        </div>
        {next ? (
          <Link to="/history/season/$year" params={{ year: String(next) }} search={{ view }} className="flex h-10 w-10 items-center justify-center rounded-full border border-border active:bg-surface-2" aria-label={`${next} season`}>
            <ChevronRight className="h-5 w-5" />
          </Link>
        ) : <span className="w-10" />}
      </div>
      <div className="-mx-1 no-scrollbar sticky top-0 z-10 mb-4 flex gap-1.5 overflow-x-auto overscroll-x-contain bg-background/95 px-1 py-1.5 backdrop-blur [touch-action:pan-x_pan-y]" data-no-swipe-back data-no-pull>
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            to="/history/season/$year"
            params={{ year }}
            search={{ view: v.key }}
            replace
            className={`min-h-9 shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold ${view === v.key ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}
          >
            {v.label}
          </Link>
        ))}
      </div>
      <LoreState q={q}>
        {!data || !s ? (
          <p className="panel p-6 text-center text-sm text-muted-foreground">No games found for {year}.</p>
        ) : view === "bracket" ? (
          <BracketView data={data} season={season} />
        ) : view === "standings" ? (
          <StandingsView data={data} season={season} />
        ) : view === "weeks" ? (
          <WeeksView data={data} season={season} />
        ) : view === "draft" ? (
          s.draft.picks.length ? <DraftBoard draft={s.draft} name={q.name} /> : <p className="panel p-6 text-center text-sm text-muted-foreground">No draft board saved for {year}.</p>
        ) : view === "trades" ? (
          <TradesTab season={season} />
        ) : (
          <>
            <RecapView data={data} season={season} />
            {s.superlatives.length > 0 && (
              <>
                <h2 className="mb-2 mt-2 text-lg font-black">Awards</h2>
                <SuperlativeGrid list={s.superlatives} name={q.name} />
              </>
            )}
          </>
        )}
      </LoreState>
    </>
  );
}
