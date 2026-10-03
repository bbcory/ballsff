/**
 * The scoreboard at the top of every game page. Rebuilt to match the
 * broadcast-premium play cards below it: team-color accent bar, big display
 * numerals, and a sport-specific detail strip (down & distance, count,
 * bonus, power play…) so the top of the screen carries as much information
 * as the rest of it.
 */
import { Link } from "@tanstack/react-router";

import { sportHasTeamProfiles, startEventLabel, type SportKey } from "@/lib/sports-config";
import { GameViewers } from "@/components/live/game-viewers";
import { GameActions } from "@/components/live/game-actions";
import type {
  BasketballSituation,
  FootballSituation,
  HockeySituation,
  MlbSituation,
  SoccerSituation,
  SituationCard,
} from "@/lib/live-situation-types";

export interface GameHeaderSide {
  code: string;
  name: string;
  logo: string;
  color: string;
  record: string;
  rank: number | null;
  score: number;
}

export interface GameHeaderGame {
  sport: SportKey;
  externalId: string;
  startTime: string | null;
  status: "pre" | "in" | "post";
  seasonType: string;
  possession: string;
  isRedZone: boolean;
  situation: string;
  broadcast: string;
  home: GameHeaderSide;
  away: GameHeaderSide;
}

const BigChip = ({ children }: { children: React.ReactNode }) => (
  <span className="shrink-0 rounded bg-muted px-2 py-0.5 font-display text-[16px] font-bold leading-6 tabular-nums text-foreground">
    {children}
  </span>
);

const TinyChip = ({ children }: { children: React.ReactNode }) => (
  <span className="shrink-0 rounded bg-muted/70 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-4 text-muted-foreground">
    {children}
  </span>
);

function TeamSide({
  team,
  game,
  align,
  dimmed,
  live,
  ufc,
  pre,
  date,
  hasBall,
  redZone,
}: {
  team: GameHeaderSide;
  game: GameHeaderGame;
  align: "left" | "right";
  dimmed: boolean;
  live: boolean;
  ufc: boolean;
  pre: boolean;
  date?: string | undefined;
  hasBall: boolean;
  redZone: boolean;
}) {
  const hasProfiles = sportHasTeamProfiles(game.sport);
  const score = pre ? "–" : ufc ? (team.score > 0 ? "W" : "") : team.score;
  const meta = [team.rank != null ? `#${team.rank}` : "", team.record].filter(Boolean).join(" · ");

  const body = (
    <div className={`flex min-w-0 flex-1 items-center gap-2 ${align === "right" ? "flex-row-reverse" : ""}`}>
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border/50 bg-surface"
        style={team.color ? { backgroundColor: `${team.color}1f` } : undefined}
      >
        {team.logo ? (
          <img src={team.logo} alt="" loading="lazy" className="h-8 w-8 object-contain" />
        ) : (
          <span className="h-6 w-6 rounded-full bg-surface-2" />
        )}
      </span>
      <div className={`min-w-0 flex-1 ${align === "right" ? "text-right" : ""}`}>
        <p className="truncate font-display text-[17px] font-bold uppercase leading-none text-foreground">
          {team.name || team.code}
        </p>
        {meta ? <p className="text-[10px] leading-tight text-muted-foreground">{meta}</p> : null}
      </div>
      {redZone ? (
        <span className="shrink-0 rounded bg-destructive/20 px-1 py-0.5 text-[8px] font-bold uppercase leading-3 text-destructive">
          RZ
        </span>
      ) : null}
      {hasBall ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="has possession" /> : null}
      <span
        className={`shrink-0 font-display text-[34px] font-bold leading-none tabular-nums transition-colors ${
          dimmed ? "text-muted-foreground" : "text-foreground"
        }`}
      >
        {score}
      </span>
    </div>
  );

  if (!team.code || !hasProfiles) return body;
  return (
    <Link
      to="/live/team/$sport/$teamId"
      params={{ sport: game.sport, teamId: team.code }}
      search={{ date }}
       className="flex min-w-0 flex-1"
    >
      {body}
    </Link>
  );
}

/** The sport-specific strip under the team rows: down & distance, count, bonus… */
function DetailStrip({
  sport,
  game,
  card,
  pre,
}: {
  sport: SportKey;
  game: GameHeaderGame;
  card: SituationCard | null;
  pre: boolean;
}) {
  if (pre || card?.kind === "final") return null;

  let left: React.ReactNode = null;
  let right: React.ReactNode = null;

  if (card?.kind === "football") {
    const f = card as FootballSituation;
    const timeouts = [f.timeouts.away, f.timeouts.home].some((t) => t != null);
    if (!f.downDistance && !f.ballSpot && !timeouts && game.situation) {
      // The situation feed has no drive detail yet; the raw string still beats nothing.
      left = <BigChip>{game.situation}</BigChip>;
    } else {
      left = (
        <>
          {f.downDistance ? <BigChip>{f.downDistance}</BigChip> : null}
          {f.ballSpot ? (
            <span className="truncate text-[11px] uppercase tracking-wide text-muted-foreground">{f.ballSpot}</span>
          ) : null}
        </>
      );
    }
    right = (
      <>
        {f.isRedZone ? (
          <span className="rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold uppercase leading-4 text-destructive-foreground">
            Red zone
          </span>
        ) : null}
        {timeouts ? (
          <span className="text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">
            TO {f.timeouts.away ?? "-"}/{f.timeouts.home ?? "-"}
          </span>
        ) : null}
      </>
    );
  } else if (card?.kind === "mlb") {
    const m = card as MlbSituation;
    left = (
      <>
        <BigChip>{`${m.balls}-${m.strikes}`}</BigChip>
        <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Count</span>
        <span className="text-[11px] font-semibold uppercase tabular-nums text-foreground">
          {m.outs} out{m.outs === 1 ? "" : "s"}
        </span>
        {[
          m.bases.first ? "1B" : "",
          m.bases.second ? "2B" : "",
          m.bases.third ? "3B" : "",
        ].filter(Boolean).map((b) => (
          <TinyChip key={b}>{b}</TinyChip>
        ))}
      </>
    );
  } else if (card?.kind === "basketball") {
    const b = card as BasketballSituation;
    right = (
      <>
        {b.clutch ? (
          <span className="rounded bg-destructive px-1.5 py-0.5 text-[9px] font-bold uppercase leading-4 text-destructive-foreground">
            Clutch
          </span>
        ) : null}
        {b.bonus.away ? <TinyChip>A bonus</TinyChip> : null}
        {b.bonus.home ? <TinyChip>H bonus</TinyChip> : null}
        <span className="text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">
          F {b.fouls.away ?? "-"}/{b.fouls.home ?? "-"} · TO {b.timeouts.away ?? "-"}/{b.timeouts.home ?? "-"}
        </span>
      </>
    );
  } else if (card?.kind === "hockey") {
    const h = card as HockeySituation;
    left = h.strength ? (
      <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold uppercase leading-4 text-primary">
        {h.strength}
      </span>
    ) : null;
    right = h.emptyNet ? <TinyChip>{h.emptyNet}</TinyChip> : null;
  } else if (card?.kind === "soccer") {
    const s = card as SoccerSituation;
    left = (
      <span className="text-[11px] font-semibold uppercase tabular-nums text-foreground">
        Poss {s.possession.home ?? "–"}-{s.possession.away ?? "–"}
      </span>
    );
    right = (
      <span className="text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">
        Shots {s.shots.home}-{s.shots.away} · On target {s.shots.homeOnTarget}-{s.shots.awayOnTarget}
      </span>
    );
  } else if (game.situation && (sport === "nfl" || sport === "ncaaf")) {
    // The situation feed has not loaded yet; the raw string still beats nothing.
    left = <BigChip>{game.situation}</BigChip>;
  }

  if (!left && !right) return null;
  return (
    <div className="flex min-h-7 flex-wrap items-center gap-1.5 border-t border-border/50 bg-surface-2/70 px-3 py-1 pl-4">
      {left}
      <span className="ml-auto flex flex-wrap items-center justify-end gap-1.5">{right}</span>
    </div>
  );
}

export function GameHeader({
  sport,
  competition,
  game,
  statusLine,
  live,
  card,
  gameId,
  signedIn,
  following,
  refreshing,
  onRefresh,
  onFollow,
  date,
}: {
  sport: SportKey;
  competition: string;
  game: GameHeaderGame;
  statusLine: string;
  live: boolean;
  card: SituationCard | null;
  gameId: string;
  signedIn: boolean;
  following: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onFollow: () => void;
  date?: string | undefined;
}) {
  const ufc = sport === "ufc";
  const pre = game.status === "pre";
  const done = game.status === "post";
  const homeWin = game.home.score > game.away.score;
  const tie = game.home.score === game.away.score;
  const leader = tie || pre ? null : homeWin ? game.home : game.away;
  const accent = leader?.color ?? "";

  const startLabel = startEventLabel(sport);
  const status = live
    ? statusLine
    : done
      ? "Final"
      : game.startTime
        ? `${startLabel} ${new Date(game.startTime).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
        : statusLine || "Scheduled";

  const seasonTag =
    game.seasonType === "preseason" ? "Preseason" : game.seasonType === "postseason" ? "Playoffs" : "";

  return (
    <section className="z-20 overflow-hidden rounded-md border border-border/70 bg-surface-2/95 shadow-sm backdrop-blur">
      <div className="relative">
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 w-1"
          style={{ backgroundColor: accent || "transparent", opacity: done ? 0.5 : 1 }}
        />

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1 pb-0.5 pl-4 pr-3 pt-1.5">
          <span className="min-w-0 truncate text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            {[seasonTag, game.broadcast].filter(Boolean).join(" · ")}
          </span>
          <span
            className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide ${
              live ? "text-destructive" : done ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />}
            {status}
          </span>
          <span className="flex items-center justify-end gap-1">
            <GameViewers gameId={gameId} />
            <GameActions
              sport={sport}
              competition={competition}
              gameId={gameId}
              signedIn={signedIn}
              following={following}
              refreshing={refreshing}
              onRefresh={onRefresh}
              onFollow={onFollow}
              iconOnly
            />
          </span>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] items-center gap-2 px-3 pb-3 pl-4 pt-1">
          <TeamSide
            team={game.away}
            game={game}
            align="left"
            dimmed={done || live ? (!tie && !homeWin) : false}
            live={live}
            ufc={ufc}
            pre={pre}
            date={date}
            hasBall={live && Boolean(game.possession) && game.possession === game.away.code}
            redZone={live && game.isRedZone && game.possession === game.away.code}
          />
          <span aria-hidden className="h-9 bg-border/60" />
          <TeamSide
            team={game.home}
            game={game}
            align="right"
            dimmed={done || live ? (!tie && homeWin) : false}
            live={live}
            ufc={ufc}
            pre={pre}
            date={date}
            hasBall={live && Boolean(game.possession) && game.possession === game.home.code}
            redZone={live && game.isRedZone && game.possession === game.home.code}
          />
        </div>
      </div>

      <DetailStrip sport={sport} game={game} card={card} pre={pre} />
    </section>
  );
}
