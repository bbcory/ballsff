/**
 * The scoreboard at the top of every game page. Rebuilt to match the
 * broadcast-premium play cards below it: team-color accent bar, big display
 * numerals, and a sport-specific detail strip (down & distance, count,
 * bonus, power play…) so the top of the screen carries as much information
 * as the rest of it.
 */
import { EspnImg } from "@/components/espn-img";
import { Link } from "@tanstack/react-router";
import { Bell, Share2, Star, Ticket } from "lucide-react";
import { toast } from "sonner";

import { sportHasTeamProfiles, startEventLabel, type SportKey } from "@/lib/sports-config";
import { GameViewers } from "@/components/live/game-viewers";
import { ShareButton } from "@/components/chat/share-button";
import type { ShareInput } from "@/lib/chat-share";
import { GameActions } from "@/components/live/game-actions";
import { MicroFootballField } from "@/components/live/field-map";
import { GameAlertMenu } from "@/components/live/game-alert-menu";
import { FavoriteTeamsRow } from "@/components/live/favorite-teams-row";
import { PremiumField, PremiumWinBar, TeamTile } from "@/components/live/premium-live";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useDesignMode } from "@/components/design-mode";
import { cn } from "@/lib/utils";
import type {
  BasketballSituation,
  FootballSituation,
  HockeySituation,
  MlbSituation,
  SoccerSituation,
  SituationCard,
} from "@/lib/live-situation-types";
import { RollingNumber } from "@/components/rolling-number";
import { HalftimeBadge, HalftimeStrip } from "@/components/live/halftime-status";
import type { HalftimePhase } from "@/lib/halftime";
import { haptic } from "@/lib/haptics";
import { useEffect, useRef } from "react";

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

/** "CIN 76% win" from the football situation, for the halftime strip. */
function winLineFor(card: SituationCard | null, game: GameHeaderGame): string | null {
  if (card?.kind !== "football") return null;
  const f = card as FootballSituation;
  if (f.winPct == null) return null;
  const home = f.winPct >= 50;
  return `${home ? game.home.code : game.away.code} ${Math.round(home ? f.winPct : 100 - f.winPct)}% win`;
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
          <EspnImg src={team.logo} px={32} alt="" className="h-8 w-8 object-contain" />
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
  rich = false,
}: {
  sport: SportKey;
  game: GameHeaderGame;
  card: SituationCard | null;
  pre: boolean;
  fallbackBallPct?: number | null | undefined;
  /** New feed: a few more of the sport's own facts, since the big situation panel is folded away. */
  rich?: boolean;
}) {
  if (pre || card?.kind === "final") return null;
  let extra: React.ReactNode = null;

  let left: React.ReactNode = null;
  let right: React.ReactNode = null;

  if (card?.kind === "football") {
    const f = card as FootballSituation;
    const offense = f.possession === game.home.code ? game.home : f.possession === game.away.code ? game.away : null;
    const ballPct = f.ballPct ?? fallbackBallPct ?? null;
    // The game row's situation string is only trusted when it reads like a down.
    const situationDown = /^\s*(1st|2nd|3rd|4th)\s*&/i.test(game.situation ?? "") ? game.situation : "";
    const raw = (f.downDistance || situationDown || "").trim();
    const down = raw.replace(/\s+at\s+.*$/i, "");
    const spot = f.ballSpot || raw.match(/\s+at\s+(.*)$/i)?.[1] || "";
    const winLeader = f.winPct == null ? null : f.winPct >= 50 ? { code: game.home.code, pct: f.winPct } : { code: game.away.code, pct: 100 - f.winPct };
    const driveLine = [f.possession ? `${f.possession} drive` : "", f.driveSummary].filter(Boolean).join(" · ");
    return (
      <div className="border-t border-border/50 bg-surface-2/70 px-3 pb-1 pl-4 pt-1.5">
      {ballPct != null || raw ? (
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
      ) : null}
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
    if (rich && (m.pitcher || m.batter)) {
      extra = (
        <span className="min-w-0 truncate">
          {m.pitcher ? <>P <span className="text-foreground">{m.pitcher.name}</span>{m.pitcher.detail ? ` ${m.pitcher.detail}` : ""}</> : null}
          {m.pitcher && m.batter ? " · " : null}
          {m.batter ? <>AB <span className="text-foreground">{m.batter.name}</span>{m.batter.detail ? ` ${m.batter.detail}` : ""}</> : null}
        </span>
      );
    }
  } else if (card?.kind === "basketball") {
    const b = card as BasketballSituation;
    if (rich && b.run) left = <span className="text-[11px] font-semibold uppercase tabular-nums text-primary">{b.run}</span>;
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
    if (rich && h.penalties[0]) extra = <span className="min-w-0 truncate">{h.penalties[0].team} · {h.penalties[0].text}</span>;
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
    if (rich) extra = <span>Corners {s.corners.home}-{s.corners.away} · Cards {s.cards.home}-{s.cards.away}</span>;
  } else if (game.situation && (sport === "nfl" || sport === "ncaaf")) {
    // The situation feed has not loaded yet; the raw string still beats nothing.
    left = <BigChip>{game.situation}</BigChip>;
  }

  if (!left && !right && !extra) return null;
  return (
    <div className="border-t border-border/50 bg-surface-2/70 px-3 py-1 pl-4">
      {left || right ? (
        <div className="flex min-h-7 flex-wrap items-center gap-1.5">
          {left}
          <span className="ml-auto flex flex-wrap items-center justify-end gap-1.5">{right}</span>
        </div>
      ) : null}
      {extra ? <p className="flex min-w-0 items-center gap-1 pb-0.5 text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">{extra}</p> : null}
    </div>
  );
}

/** The game as a chat share: both sides, the score and a live link that keeps updating in the chat. */
function gameShareInput(sport: SportKey, competition: string, game: GameHeaderGame, status: string): ShareInput {
  const comp = competition && competition !== "all" ? `&competition=${encodeURIComponent(competition)}` : "";
  const pre = game.status === "pre";
  const side = (t: GameHeaderSide) => ({
    name: t.name || t.code,
    short: t.code,
    logo: t.logo || null,
    color: t.color || null,
    score: pre ? null : String(t.score),
    sub: t.record || null,
  });
  return {
    kind: "game",
    path: `/live/${encodeURIComponent(game.externalId)}?sport=${sport}${comp}`,
    title: pre ? `${game.away.name || game.away.code} at ${game.home.name || game.home.code}` : `${game.away.code} ${game.away.score}, ${game.home.code} ${game.home.score}`,
    subtitle: [game.broadcast, game.seasonType === "postseason" ? "Playoffs" : ""].filter(Boolean).join(" · ") || null,
    sides: [side(game.away), side(game.home)],
    badge: game.status === "post" ? "Final" : status || null,
    accent: game.home.color || null,
    live: { sport, gameId: game.externalId, competition: competition && competition !== "all" ? competition : null },
  };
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
  stubsSearch,
  compact = false,
  halftime = null,
}: {
  /** Halftime / second-half-restart state (lib/halftime.ts), or null. */
  halftime?: HalftimePhase | undefined;
  /** New feed preview: one score row plus the thin field strip (no big field or win bar). */
  compact?: boolean;
  /** Search params for the "I was there" Stubs link (premium header), or null to hide it. */
  stubsSearch?: Record<string, string | undefined> | null | undefined;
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
  const premium = useDesignMode() === "premium";
  const ufc = sport === "ufc";
  const pre = game.status === "pre";
  const done = game.status === "post";
  const homeWin = game.home.score > game.away.score;
  const tie = game.home.score === game.away.score;
  const leader = tie || pre ? null : homeWin ? game.home : game.away;
  const accent = leader?.color ?? "";

  const startLabel = startEventLabel(sport);
  const status = live
    ? halftime?.kind === "halftime" ? "Halftime" : statusLine
    : done
      ? "Final"
      : game.startTime
        ? `${startLabel} ${new Date(game.startTime).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
        : statusLine || "Scheduled";

  const seasonTag =
    game.seasonType === "preseason" ? "Preseason" : game.seasonType === "postseason" ? "Playoffs" : "";

  if (premium) {
    return (
      <PremiumHeader
        sport={sport}
        competition={competition}
        game={game}
        status={status}
        live={live}
        pre={pre}
        done={done}
        ufc={ufc}
        card={card}
        gameId={gameId}
        signedIn={signedIn}
        following={following}
        onFollow={onFollow}
        date={date}
        seasonTag={seasonTag}
        fallbackBallPct={fallbackBallPct}
        stubsSearch={stubsSearch ?? null}
        compact={compact}
        halftime={halftime}
      />
    );
  }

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
            <ShareButton size="sm" className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border text-muted-foreground" share={() => gameShareInput(sport, competition, game, status)} />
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
              teams={{ away: game.away, home: game.home }}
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

/* ------------------------------------------------------------------ */
/* Premium header: the big scoreboard card from the premium design.   */

function PremiumTeam({ team, game, align, date, timeouts, hasBall, compact = false }: {
  compact?: boolean;
  team: GameHeaderSide;
  game: GameHeaderGame;
  align: "left" | "right";
  date?: string | undefined;
  timeouts: number | null;
  hasBall: boolean;
}) {
  const body = (
    <div className={cn("flex min-w-0 items-center gap-2.5", align === "right" && "flex-row-reverse text-right")}>
      <TeamTile team={team} size={compact ? 30 : 38} />
      <div className="min-w-0">
        <p className={cn("flex items-center gap-1 truncate font-bold leading-tight", compact ? "text-[14px]" : "text-[15px]")}>
          {align === "right" && hasBall ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="has possession" /> : null}
          <span className="truncate">{team.rank != null ? <span className="mr-1 text-[11px] text-muted-foreground">#{team.rank}</span> : null}{shortName(team)}</span>
          {align === "left" && hasBall ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="has possession" /> : null}
        </p>
        <p className={cn("flex items-center gap-1 text-[11px] text-muted-foreground", align === "right" && "justify-end")}>
          {team.record}
          {timeouts != null ? (
            <span className="ml-1 flex gap-0.5" aria-label={`${timeouts} timeouts left`}>
              {[0, 1, 2].map((i) => <span key={i} className={cn("h-1.5 w-1.5 rounded-full", i < timeouts ? "bg-foreground/85" : "border border-muted-foreground/50")} />)}
            </span>
          ) : null}
        </p>
      </div>
    </div>
  );
  if (!team.code || !sportHasTeamProfiles(game.sport)) return body;
  return (
    <Link to="/live/team/$sport/$teamId" params={{ sport: game.sport, teamId: team.code }} search={{ date }} className="min-w-0">
      {body}
    </Link>
  );
}

/** "Kansas City Chiefs" -> "Chiefs" so both names fit beside a big score. */
function shortName(team: GameHeaderSide) {
  const name = team.name || team.code;
  const words = name.split(" ");
  return words.length > 1 && name.length > 12 ? words[words.length - 1] : name;
}

function PremiumHeader({
  sport, competition, game, status, live, pre, done, ufc, card, gameId, signedIn, following, onFollow, date, seasonTag, fallbackBallPct, stubsSearch, compact = false, halftime = null,
}: {
  halftime?: HalftimePhase | undefined;
  sport: SportKey;
  competition: string;
  game: GameHeaderGame;
  status: string;
  live: boolean;
  pre: boolean;
  done: boolean;
  ufc: boolean;
  card: SituationCard | null;
  gameId: string;
  signedIn: boolean;
  following: boolean;
  onFollow: () => void;
  date?: string | undefined;
  seasonTag: string;
  fallbackBallPct?: number | null | undefined;
  compact?: boolean;
  stubsSearch: Record<string, string | undefined> | null;
}) {
  const tie = game.home.score === game.away.score;
  const homeWin = game.home.score > game.away.score;
  const football = card?.kind === "football" ? (card as FootballSituation) : null;
  const ballPct = football ? football.ballPct ?? fallbackBallPct ?? null : null;
  const situationDown = /^\s*(1st|2nd|3rd|4th)\s*&/i.test(game.situation ?? "") ? game.situation : "";
  const down = (football?.downDistance || situationDown || "").trim();
  const driveLine = football?.driveSummary ? `Drive: ${football.driveSummary}` : "";
  const score = (t: GameHeaderSide) => (pre ? "–" : ufc ? (t.score > 0 ? "W" : "") : t.score);
  // A score change in the game you're watching gets a small tap.
  const scoreKey = `${game.away.score}-${game.home.score}`;
  const lastScore = useRef(scoreKey);
  useEffect(() => { if (lastScore.current !== scoreKey) { lastScore.current = scoreKey; if (live) haptic("medium"); } }, [scoreKey, live]);

  const share = async () => {
    const url = typeof window === "undefined" ? "" : window.location.href;
    const title = `${game.away.code} ${game.away.score}, ${game.home.code} ${game.home.score}`;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch { /* closed the share sheet */ }
  };
  const icon = compact
    // Preview: lighter, smaller extras (no ring), so the row reads as a caption.
    ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2 [&_svg]:!size-[15px]"
    : "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2/60 text-muted-foreground active:bg-surface-2";

  return (
    <section className={compact ? "z-20 overflow-hidden border-b border-border/60 px-1 pb-1.5" : "panel z-20 overflow-hidden px-3 pb-2.5 pt-2"}>
      {/* One slim row for the extras (TV, viewers, follow, alerts, share, Stubs), so the score sits high and the feed starts right below. */}
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="min-w-0 flex-1 truncate">{[seasonTag, game.broadcast].filter(Boolean).join(" · ")}</span>
        <GameViewers gameId={gameId} />
        {signedIn ? (
          <button type="button" onClick={onFollow} aria-pressed={following} aria-label={following ? "Following game" : "Follow game"} className={cn(icon, following && "border-primary/50 bg-primary/10 text-primary")}>
            <Star className={cn("h-4 w-4", following && "fill-primary")} />
          </button>
        ) : null}
        {signedIn && sport !== "ufc" ? (
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" aria-label="Alerts and favorite teams" className={icon}><Bell className="h-4 w-4" /></button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-2">
              <GameAlertMenu sport={sport} competition={competition} externalGameId={gameId} compact />
              <div className="mt-1 border-t border-border/70 px-1 pb-1"><FavoriteTeamsRow sport={sport} away={game.away} home={game.home} signedIn={signedIn} /></div>
            </PopoverContent>
          </Popover>
        ) : null}
        <ShareButton className={icon} label={undefined} share={() => gameShareInput(sport, competition, game, status)} />
        <button type="button" onClick={() => void share()} aria-label="Share game" className={icon}><Share2 className="h-4 w-4" /></button>
        {stubsSearch ? (
          <Link to="/stubs/new" search={stubsSearch as never} aria-label={live ? "I'm here — check in to Stubs" : "I was there — add to Stubs"} className={icon}>
            <Ticket className="h-4 w-4 -rotate-12" />
          </Link>
        ) : null}
      </div>

      <div className={cn("grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2", compact ? "mt-0.5" : "mt-1.5")}>
        <PremiumTeam team={game.away} game={game} align="left" date={date} timeouts={live && football ? football.timeouts.away : null} hasBall={live && game.possession === game.away.code && Boolean(game.possession)} compact={compact} />
        <div className="flex flex-col items-center">
          <div className={cn("flex items-center gap-1.5 font-display leading-none tabular-nums", compact ? "text-[30px]" : "text-[38px]")}>
            <span className={cn(!pre && !tie && homeWin && "text-muted-foreground")}><RollingNumber value={score(game.away)} /></span>
            <span className="text-[22px] text-muted-foreground">–</span>
            <span className={cn(!pre && !tie && !homeWin && "text-muted-foreground")}><RollingNumber value={score(game.home)} /></span>
          </div>
          {live && halftime?.kind === "halftime" ? (
            <HalftimeBadge phase={halftime} sport={sport} compact={compact} />
          ) : (
          <span className={cn("mt-0.5 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.12em]", live ? "text-destructive" : done ? "text-foreground" : "text-muted-foreground")}>
            {live ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" /> : null}
            {status}
          </span>
          )}
        </div>
        <PremiumTeam team={game.home} game={game} align="right" date={date} timeouts={live && football ? football.timeouts.home : null} hasBall={live && game.possession === game.home.code && Boolean(game.possession)} compact={compact} />
      </div>

      {live && halftime?.kind === "halftime" ? (
        <div className={cn("border-t border-border/40", compact ? "mt-1.5" : "mt-2")}>
          <HalftimeStrip phase={halftime} sport={sport} away={game.away} home={game.home} winLine={winLineFor(card, game)} />
        </div>
      ) : compact && !pre ? (
        // One thin strip with the sport's own live facts (football: field, down, drive, win %;
        // baseball: count, outs, bases, pitcher/batter; hoops: run, fouls, bonus; hockey; soccer).
        <>
        {live && halftime?.kind === "resumed" ? <HalftimeStrip phase={halftime} sport={sport} away={game.away} home={game.home} className="mt-1.5" /> : null}
        <div className="mt-1.5 border-t border-border/40 [&>div]:rounded-none [&>div]:border-t-0 [&>div]:bg-transparent [&>div]:px-0 [&>div]:pl-0">
          <DetailStrip sport={sport} game={game} card={card} pre={pre} fallbackBallPct={fallbackBallPct} rich />
        </div>
        </>
      ) : live && football && (down || ballPct != null) ? (
        <div className="mt-2">
          {halftime?.kind === "resumed" ? <HalftimeStrip phase={halftime} sport={sport} away={game.away} home={game.home} className="mb-1.5" /> : null}
          <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
            <span className={cn("flex min-w-0 items-center gap-1.5 font-bold", football.isRedZone ? "text-destructive" : "text-primary")}>
              {football.isRedZone ? <span className="shrink-0 rounded bg-destructive px-1.5 text-[9px] font-extrabold uppercase leading-4 tracking-wider text-destructive-foreground">Red zone</span> : null}
              <span className="truncate">{down}</span>
            </span>
            {driveLine ? <span className="min-w-0 truncate text-muted-foreground">{driveLine}</span> : null}
          </div>
          <PremiumField ballPct={ballPct} firstDownPct={football.firstDownPct} away={game.away} home={game.home} redZone={football.isRedZone} attacking={football.attacking ?? null} spot={football.ballSpot} yardsToGoal={football.yardsToGoal ?? null} />
          {football.winPct != null ? <PremiumWinBar className="mt-2" homePct={football.winPct} away={game.away} home={game.home} /> : null}
        </div>
      ) : !pre && !football ? (
        <div className="-mx-3 -mb-2.5 mt-2 [&>div]:rounded-none [&>div]:bg-transparent [&>div]:px-3">
          <DetailStrip sport={sport} game={game} card={card} pre={pre} fallbackBallPct={fallbackBallPct} />
        </div>
      ) : null}
    </section>
  );
}
