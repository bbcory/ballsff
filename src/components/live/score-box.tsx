import { Link } from "@tanstack/react-router";

import { periodText, type SportKey } from "@/lib/sports-config";

export interface ScoreBoxTeam {
  code: string;
  name: string;
  logo: string;
  record: string;
  rank: number | null;
  score: number;
}

export interface ScoreBoxGame {
  sport: SportKey;
  externalId: string;
  startTime: string | null;
  status: "pre" | "in" | "post";
  statusDetail: string;
  period: number;
  periodLabel: string;
  clock: string;
  possession: string;
  isRedZone: boolean;
  situation: string;
  spread: string;
  overUnder: string;
  home: ScoreBoxTeam;
  away: ScoreBoxTeam;
}

function timeLabel(iso: string | null) {
  if (!iso) return "TBD";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function Side({
  team,
  game,
  winning,
}: {
  team: ScoreBoxTeam;
  game: ScoreBoxGame;
  winning: boolean;
}) {
  const pre = game.status === "pre";
  const hasBall = game.status === "in" && game.possession && game.possession === team.code;
  return (
    <div className="flex items-center gap-2">
      {team.logo ? (
        <img src={team.logo} alt="" loading="lazy" className="h-6 w-6 shrink-0 object-contain" />
      ) : (
        <span className="h-6 w-6 shrink-0 rounded-full bg-surface-2" />
      )}
      <span className="flex min-w-0 flex-1 items-baseline gap-1">
        {team.rank != null && <span className="text-[9px] font-semibold text-muted-foreground">{team.rank}</span>}
        <span
          className={`truncate font-display text-sm uppercase leading-none ${
            pre || winning ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          {team.code}
        </span>
        {hasBall && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="has possession" />}
      </span>
      <span
        className={`shrink-0 tabular-nums ${
          pre
            ? "text-[11px] text-muted-foreground"
            : `text-base font-semibold ${winning ? "text-foreground" : "text-muted-foreground"}`
        }`}
      >
        {pre ? team.record || "—" : team.score}
      </span>
    </div>
  );
}

/** Compact box score. Four of these fill a page of the scoreboard. */
export function ScoreBox({ game }: { game: ScoreBoxGame }) {
  const live = game.status === "in";
  const status = live
    ? `${periodText(game.sport, game.period, game.periodLabel)} ${game.clock}`.trim()
    : game.status === "post"
      ? "Final"
      : timeLabel(game.startTime);

  const homeWin = game.home.score >= game.away.score;

  return (
    <Link
      to="/live/$gameId"
      params={{ gameId: game.externalId }}
      search={{ sport: game.sport }}
      className="flex flex-col justify-between rounded-xl border border-border/70 bg-surface-2/70 p-2.5 transition-colors active:bg-surface-2"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />}
          {status}
        </span>
        {game.isRedZone && (
          <span className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-destructive">
            RZ
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <Side team={game.away} game={game} winning={!homeWin} />
        <Side team={game.home} game={game} winning={homeWin} />
      </div>

      {(game.spread || game.overUnder || (live && game.situation)) && (
        <p className="mt-1.5 truncate border-t border-border/60 pt-1.5 text-[10px] text-muted-foreground">
          {live && game.situation
            ? game.situation
            : [game.spread, game.overUnder ? `O/U ${game.overUnder}` : ""].filter(Boolean).join(" · ")}
        </p>
      )}
    </Link>
  );
}
