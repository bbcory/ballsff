import { Link } from "@tanstack/react-router";

import { periodText, type SportKey } from "@/lib/sports-config";

export interface ScoreBoxTeam {
  code: string;
  name: string;
  logo: string;
  color: string;
  record: string;
  rank: number | null;
  score: number;
}

export interface ScoreBoxGame {
  sport: SportKey;
  externalId: string;
  startTime: string | null;
  status: "pre" | "in" | "post";
  seasonType?: string;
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

function Side({ team, game, winning }: { team: ScoreBoxTeam; game: ScoreBoxGame; winning: boolean }) {
  const pre = game.status === "pre";
  const hasBall = game.status === "in" && Boolean(team.code) && game.possession === team.code;
  return (
    <div className="flex items-center gap-2">
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
        style={team.color ? { backgroundColor: `${team.color}22` } : undefined}
      >
        {team.logo ? (
          <img src={team.logo} alt="" loading="lazy" className="h-[22px] w-[22px] object-contain" />
        ) : (
          <span className="h-4 w-4 rounded-full bg-surface-2" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-1">
        {team.rank != null && <span className="text-[9px] font-semibold text-muted-foreground">{team.rank}</span>}
        <span
          className={`truncate font-display text-sm uppercase leading-none tracking-wide ${
            pre || winning ? "text-foreground" : "text-muted-foreground"
          }`}
        >
          {team.code || team.name}
        </span>
        {hasBall && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="has possession" />}
      </span>
      <span
        className={`shrink-0 tabular-nums ${
          pre
            ? "text-[11px] text-muted-foreground"
            : `text-lg font-semibold leading-none ${winning ? "text-foreground" : "text-muted-foreground"}`
        }`}
      >
        {pre ? team.record || "—" : team.score}
      </span>
    </div>
  );
}

/** Compact box score. Four of these fill a page of the scoreboard. */
export function ScoreBox({ game, date }: { game: ScoreBoxGame; date?: string | undefined }) {
  const live = game.status === "in";
  const done = game.status === "post";
  const status = live
    ? `${periodText(game.sport, game.period, game.periodLabel)} ${game.clock}`.trim()
    : done
      ? "Final"
      : timeLabel(game.startTime);

  const homeWin = game.home.score >= game.away.score;
  const accent = (homeWin ? game.home.color : game.away.color) || "";
  const footer = live && game.situation
    ? game.situation
    : [game.spread, game.overUnder ? `O/U ${game.overUnder}` : "", !live && !done ? game.statusDetail : ""]
        .filter(Boolean)
        .join(" · ");

  return (
    <Link
      to="/live/$gameId"
      params={{ gameId: game.externalId }}
      search={{ sport: game.sport, date: date ?? undefined }}
      className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-2.5 pl-3 transition-colors ${
        live
          ? "border-destructive/40 bg-surface-2 shadow-[0_0_0_1px_hsl(var(--destructive)/0.12)]"
          : done
            ? "border-border/60 bg-surface-2/50"
            : "border-border/70 bg-surface-2/80"
      } active:bg-surface-2`}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: accent || "transparent", opacity: done ? 0.45 : 1 }}
      />

      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span
          className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide ${
            live ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />}
          {status}
        </span>
        <span className="flex items-center gap-1">
          {game.seasonType === "preseason" && (
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
              Preseason
            </span>
          )}
          {game.seasonType === "postseason" && (
            <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-primary">
              Playoffs
            </span>
          )}
          {game.isRedZone && (
            <span className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-destructive">
              RZ
            </span>
          )}
          {live && (
            <span className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-destructive">
              Live
            </span>
          )}
        </span>
      </div>

      <div className="space-y-1.5">
        <Side team={game.away} game={game} winning={!homeWin} />
        <Side team={game.home} game={game} winning={homeWin} />
      </div>

      {footer && (
        <p className="mt-1.5 truncate border-t border-border/50 pt-1.5 text-[10px] text-muted-foreground">{footer}</p>
      )}
    </Link>
  );
}
