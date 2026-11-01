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
import { MicroFootballField } from "@/components/live/field-map";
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
  timeouts = null,
}: {
  timeouts?: number | null;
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
        {timeouts != null && live ? (
          <span className={`mt-0.5 flex gap-1 ${align === "right" ? "justify-end" : ""}`} aria-label={`${timeouts} timeouts left`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`h-1 w-2.5 rounded-full ${i < timeouts ? "bg-warning" : "bg-muted-foreground/25"}`} />
            ))}
          </span>
        ) : null}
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
  fallbackBallPct,
}: {
  sport: SportKey;
  game: GameHeaderGame;
  card: SituationCard | null;
  pre: boolean;
  fallbackBallPct?: number | null | undefined;
}) {
  if (pre || card?.kind === "final") return null;

  let left: React.ReactNode = null;
  let right: React.ReactNode = null;

  if (card?.kind === "football") {
    const f = card as FootballSituation;
    const offense = f.possession === game.home.code ? game.home : f.possession === game.away.code ? game.away : null;
    const ballPct = f.ballPct ?? fallbackBallPct ?? null;
    const raw = (f.downDistance || game.situation || "").trim();
    if (ballPct == null && !raw) {
      if (!game.situation) return null;
      return (
        <div className="flex min-h-7 items-center border-t border-border/50 bg-surface-2/70 px-3 py-1 pl-4"><BigChip>{game.situation}</BigChip></div>
      );
    }
    const down = raw.replace(/\s+at\s+.*$/i, "");
    const spot = f.ballSpot || raw.match(/\s+at\s+(.*)$/i)?.[1] || "";
    const winLeader = f.winPct == null ? null : f.winPct >= 50 ? { code: game.home.code, pct: f.winPct } : { code: game.away.code, pct: 100 - f.winPct };
    const driveLine = [f.possession ? `${f.possession} drive` : "", f.driveSummary].filter(Boolean).join(" · ");
    return (
      <div className="border-t border-border/50 bg-surface-2/70 px-3 pb-1 pl-4 pt-1.5">
      <div className="flex items-center gap-3">
        <MicroFootballField
          className="min-w-0 flex-1"
          ballPct={ballPct}
          firstDownPct={f.firstDownPct}
          logo={offense?.logo}
          code={offense?.code ?? f.possession}
          color={offense?.color}
          redZone={f.isRedZone}
        />
        <div className="shrink-0 text-right leading-none">
          <p className={`font-display text-[17px] font-bold tabular-nums ${f.isRedZone ? "text-destructive" : "text-foreground"}`}>{down || "—"}</p>
          {spot ? <p className="mt-1 text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">{spot}</p> : null}
        </div>
      </div>
      {driveLine || winLeader || f.isRedZone ? (
        <div className="mt-0.5 flex items-center gap-2 text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">
          {f.isRedZone ? <span className="rounded bg-destructive px-1 text-[9px] font-bold leading-4 text-destructive-foreground">Red zone</span> : null}
          {driveLine ? <span className="min-w-0 truncate">{driveLine}</span> : null}
          {winLeader ? <span className="ml-auto shrink-0 text-foreground">{winLeader.code} <span className="text-primary">{Math.round(winLeader.pct)}%</span> win</span> : null}
        </div>
      ) : null}
      </div>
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
  fallbackBallPct,
}: {
  fallbackBallPct?: number | null | undefined;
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
            timeouts={card?.kind === "football" ? card.timeouts.away : null}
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
            timeouts={card?.kind === "football" ? card.timeouts.home : null}
          />
        </div>
      </div>

      <DetailStrip sport={sport} game={game} card={card} pre={pre} fallbackBallPct={fallbackBallPct} />
    </section>
  );
}
