import { Radio, CalendarClock, CheckCircle2, Star } from "lucide-react";

import { ScoreBox, type ScoreBoxGame } from "@/components/live/score-box";
import { usePinnedGames } from "@/lib/pinned-games";
import { useHiddenGames } from "@/lib/hidden-games";
import { PremiumGameRow } from "@/components/live/premium-live";

interface Props {
  games: ScoreBoxGame[];
  date?: string;
  favorites: string[];
  competition?: string;
  /** "list" = premium one-row-per-game panels; "grid" = classic two-column boxes. */
  variant?: "grid" | "list";
  /** Game already shown as the featured card above the list. */
  excludeId?: string | null;
  /** Small league tag per game (soccer's all-competitions day). */
  leagueLabel?: ((game: ScoreBoxGame) => string) | undefined;
}

const GROUPS = [
  { status: "in", title: "Live now", Icon: Radio, tone: "text-destructive" },
  { status: "pre", title: "Upcoming", Icon: CalendarClock, tone: "text-primary" },
  { status: "post", title: "Final", Icon: CheckCircle2, tone: "text-muted-foreground" },
] as const;

/** A full slate separated by game state so users can scan the day immediately.
 *  Favorite-team and pinned games lead in their own "My games" group. */
export function ScoreSchedule({ games: allGames, date, favorites, competition = "", variant = "grid", excludeId = null, leagueLabel }: Props) {
  const games = excludeId ? allGames.filter((g) => g.externalId !== excludeId) : allGames;
  const { pinned, toggle } = usePinnedGames();
  const { toggle: toggleHide } = useHiddenGames();
  const isMine = (g: ScoreBoxGame) =>
    pinned.includes(g.externalId) || favorites.includes(g.home.code) || favorites.includes(g.away.code);
  const mine = games.filter(isMine);
  const rest = games.filter((g) => !isMine(g));
  const box = (game: ScoreBoxGame) => (
    <ScoreBox
      key={game.externalId}
      game={game}
      date={date}
      favorite={favorites.includes(game.home.code) || favorites.includes(game.away.code)}
      favoriteCodes={favorites}
      competition={competition}
      pinned={pinned.includes(game.externalId)}
      onTogglePin={() => toggle(game.externalId)}
      onToggleHide={() => toggleHide(game.externalId)}
      leagueLabel={leagueLabel?.(game) ?? ""}
    />
  );
  if (variant === "list") {
    const row = (game: ScoreBoxGame) => (
      <PremiumGameRow
        key={game.externalId}
        game={game}
        date={date}
        competition={competition}
        favoriteCodes={favorites}
        pinned={pinned.includes(game.externalId)}
        onTogglePin={() => toggle(game.externalId)}
        onToggleHide={() => toggleHide(game.externalId)}
        leagueLabel={leagueLabel?.(game) ?? ""}
      />
    );
    const LIST_TITLES = { in: "Live", pre: "Later", post: "Final" } as const;
    const groups = [
      { key: "mine", title: "My games", tone: "text-primary", rows: mine },
      ...GROUPS.map(({ status, tone }) => ({ key: status, title: LIST_TITLES[status], tone: status === "post" ? "text-muted-foreground" : tone, rows: rest.filter((g) => g.status === status) })),
    ].filter((g) => g.rows.length > 0);
    return (
      <div className="space-y-4">
        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`score-group-${g.key}`}>
            <h2 id={`score-group-${g.key}`} className={`mb-2 flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-[0.2em] ${g.tone}`}>
              {g.key === "in" ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" /> : null}
              {g.title} · {g.rows.length} {g.rows.length === 1 ? "game" : "games"}
            </h2>
            {/* Computer (desk:): two games per row instead of one long list. */}
            <div className="panel divide-y divide-border/60 overflow-hidden p-0 desk:grid desk:grid-cols-2 desk:divide-y-0 desk:[&>*]:border-b desk:[&>*]:border-border/60 desk:[&>*:nth-child(odd)]:border-r">{g.rows.map(row)}</div>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {mine.length > 0 && (
        <section aria-labelledby="score-group-mine">
          <div className="mb-1.5 flex items-center gap-1.5 border-b border-primary/40 pb-1.5">
            <Star className="h-3.5 w-3.5 fill-primary text-primary" />
            <h2 id="score-group-mine" className="text-[11px] font-bold uppercase text-primary">My games</h2>
            <span className="text-[10px] tabular-nums text-muted-foreground">{mine.length}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 desk:grid-cols-4 desk:gap-2">{mine.map(box)}</div>
        </section>
      )}
      {GROUPS.map(({ status, title, Icon, tone }) => {
        const rows = rest.filter((game) => game.status === status);
        if (rows.length === 0) return null;
        return (
          <section key={status} aria-labelledby={`score-group-${status}`}>
            <div className="mb-1.5 flex items-center gap-1.5 border-b border-border/70 pb-1.5">
              <Icon className={`h-3.5 w-3.5 ${tone}`} />
              <h2 id={`score-group-${status}`} className={`text-[11px] font-bold uppercase ${tone}`}>
                {title}
              </h2>
              <span className="text-[10px] tabular-nums text-muted-foreground">{rows.length}</span>
              {status === "in" && <span className="ml-auto h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />}
            </div>
            <div className="grid grid-cols-2 gap-1.5 desk:grid-cols-4 desk:gap-2">{rows.map(box)}</div>
          </section>
        );
      })}
    </div>
  );
}
