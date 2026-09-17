import { Link } from "@tanstack/react-router";

import { GameViewers } from "@/components/live/game-viewers";

export interface GameCardGame {
  externalId: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  kickoff: string | null;
  status: "pre" | "in" | "post";
  period: number;
  clock: string;
  shortDetail: string;
  possession: string;
  isRedZone: boolean;
  downDistance: string;
}

function kickoffLabel(iso: string | null) {
  if (!iso) return "TBD";
  const d = new Date(iso);
  return d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
}

function TeamRow({
  code,
  score,
  leading,
  hasBall,
  pending,
}: {
  code: string;
  score: number;
  leading: boolean;
  hasBall: boolean;
  pending: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2">
        <span className={`font-display text-base uppercase ${leading ? "text-foreground" : "text-muted-foreground"}`}>
          {code}
        </span>
        {hasBall && <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-label="has the ball" />}
      </span>
      <span className={`tabular-nums text-lg font-semibold ${pending ? "text-muted-foreground" : leading ? "text-foreground" : "text-muted-foreground"}`}>
        {pending ? "–" : score}
      </span>
    </div>
  );
}

export function GameCard({ game, followed }: { game: GameCardGame; followed?: boolean }) {
  const pending = game.status === "pre";
  const live = game.status === "in";
  const status = live
    ? `Q${game.period} ${game.clock}`.trim()
    : game.status === "post"
      ? "Final"
      : kickoffLabel(game.kickoff);

  return (
    <Link
      to="/live/$gameId"
      params={{ gameId: game.externalId }}
      search={{ sport: "nfl" as const, date: undefined }}
      className="block rounded-2xl border border-border bg-surface-2 p-3 transition-colors active:bg-surface-2/70"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />}
          {status}
          {followed && <span className="text-primary">· Following</span>}
        </span>
        <span className="flex items-center gap-1.5">
        <GameViewers gameId={game.externalId} />
        {game.isRedZone && (
          <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-red-400">
            Red zone
          </span>
        )}
        </span>
      </div>
      <div className="space-y-1">
        <TeamRow
          code={game.away}
          score={game.awayScore}
          leading={game.awayScore >= game.homeScore}
          hasBall={live && game.possession === game.away}
          pending={pending}
        />
        <TeamRow
          code={game.home}
          score={game.homeScore}
          leading={game.homeScore >= game.awayScore}
          hasBall={live && game.possession === game.home}
          pending={pending}
        />
      </div>
      {live && game.downDistance && (
        <p className="mt-2 truncate text-[11px] text-muted-foreground">{game.downDistance}</p>
      )}
    </Link>
  );
}
