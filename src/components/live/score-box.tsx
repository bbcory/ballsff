import { myPlayersInGame, useMyLiveFantasy } from "@/components/live/fantasy-mark";
import { EspnImg } from "@/components/espn-img";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Pin, Star, Trophy } from "lucide-react";

import { periodText, sportHasClock, sportHasTeamProfiles, startEventLabel, type SportKey } from "@/lib/sports-config";
import { GameViewers } from "@/components/live/game-viewers";
import { RollingNumber } from "@/components/rolling-number";
import { RedCardMarks, SoccerScorers } from "@/components/live/soccer-bits";
import type { SoccerEvent } from "@/lib/soccer-events";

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
  broadcast?: string;
  leaders?: Array<{ team: string; label: string; player: string; stat: string; headshot: string }>;
  home: ScoreBoxTeam;
  away: ScoreBoxTeam;
  /** Soccer: league the match belongs to (cross-competition day view). */
  competition?: string;
  /** Soccer: goals, cards and shootout kicks. */
  events?: SoccerEvent[];
  /** Spoiler shield: the viewer hid this game (lib/spoiler-shield.ts). Scores and state are blanked. */
  hidden?: boolean;
}

export function timeLabel(iso: string | null) {
  if (!iso) return "TBD";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** "Q3 4:12", "Top 6th", "Final" or "7:30 PM" — the one-line state of a game. */
export function gameStatusText(game: Pick<ScoreBoxGame, "sport" | "status" | "period" | "periodLabel" | "clock" | "statusDetail" | "startTime"> & { hidden?: boolean | undefined }) {
  if (game.hidden) return "Scores hidden";
  if (game.status === "post") return "Final";
  if (game.status === "pre") return `${startEventLabel(game.sport)} ${timeLabel(game.startTime)}`.trim();
  return sportHasClock(game.sport)
    ? `${periodText(game.sport, game.period, game.periodLabel)} ${game.clock}`.trim()
    : game.statusDetail || periodText(game.sport, game.period, game.periodLabel);
}

function Side({
  team,
  game,
  winning,
  favorite,
  bumped,
  decided = false,
}: {
  team: ScoreBoxTeam;
  game: ScoreBoxGame;
  winning: boolean;
  favorite: boolean;
  bumped: boolean;
  decided?: boolean;
}) {
  const pre = game.status === "pre";
  const done = game.status === "post";
  const ufc = game.sport === "ufc";
  const hasBall = game.status === "in" && Boolean(team.code) && game.possession === team.code;
  // The whole card opens the game (thumbs kept landing on the logo and opening
  // the team page by mistake). Team pages are one tap away from the game header.
  return (
    <div className="flex min-h-8 min-w-0 items-center gap-1.5">
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm"
        style={team.color ? { backgroundColor: `${team.color}22` } : undefined}
      >
        {team.logo ? (
          <EspnImg src={team.logo} px={24} alt="" className="h-6 w-6 object-contain" />
        ) : (
          <span className="h-5 w-5 rounded-full bg-surface-2" />
        )}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-0.5">
        {team.rank != null && <span className="text-[10px] font-semibold text-muted-foreground">{team.rank}</span>}
        <span
          className={`truncate text-[13px] uppercase leading-none ${
            pre ? "font-semibold text-foreground" : winning ? "font-bold text-foreground" : "font-medium text-muted-foreground"
          }`}
        >
          {team.code || team.name}
        </span>
        {favorite && <Star className="h-2.5 w-2.5 shrink-0 fill-primary text-primary" />}
        {hasBall && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="has possession" />}
        {game.sport === "soccer" ? <RedCardMarks events={game.events} side={team === game.home ? "home" : "away"} /> : null}
      </span>
      {pre && (
        <span className="shrink-0 text-right text-[10px] leading-none text-muted-foreground">{team.record || ""}</span>
      )}
      {!pre && (
        <span
          className={`min-w-7 shrink-0 text-right text-[19px] leading-none tabular-nums transition-colors ${
            bumped ? "font-extrabold text-primary" : winning ? "font-extrabold text-foreground" : "font-semibold text-muted-foreground"
          }`}
        >
          {ufc ? (winning ? "W" : "") : <RollingNumber value={team.score} />}
        </span>
      )}
      {done && decided && (
        <span aria-label={winning ? "winner" : undefined} className={`-ml-0.5 w-1.5 shrink-0 text-[9px] leading-none ${winning ? "text-primary" : "text-transparent"}`}>◂</span>
      )}
    </div>
  );
}

/** Compact box score. Updates in place as the score changes. */
export function ScoreBox({
  game,
  date,
  favorite = false,
  favoriteCodes = [],
  competition = "",
  pinned = false,
  onTogglePin,
  onToggleHide,
  leagueLabel = "",
  note,
}: {
  game: ScoreBoxGame;
  date?: string | undefined;
  leagueLabel?: string;
  /** A line under the teams, e.g. your fantasy players in this game (My games). */
  note?: string | undefined;
  favorite?: boolean;
  favoriteCodes?: string[];
  competition?: string;
  pinned?: boolean;
  onTogglePin?: () => void;
  /** Spoiler shield: hide or show this game's score. */
  onToggleHide?: (() => void) | undefined;
}) {
  const live = game.status === "in";
  const done = game.status === "post";
  const pre = game.status === "pre";
  const mine = myPlayersInGame(useMyLiveFantasy(game.sport), game.home.code, game.away.code);

  // Flash the box for a couple of seconds whenever a score moves.
  const prev = useRef(`${game.home.score}-${game.away.score}`);
  const [bumped, setBumped] = useState(false);
  useEffect(() => {
    const now = `${game.home.score}-${game.away.score}`;
    if (prev.current !== now) {
      prev.current = now;
      if (game.status !== "pre") {
        setBumped(true);
        const t = setTimeout(() => setBumped(false), 2500);
        return () => clearTimeout(t);
      }
    }
    return undefined;
  }, [game.home.score, game.away.score, game.status]);

  // Baseball has no clock, so its inning state (e.g. "Top 6th") is the status.
  const startLabel = startEventLabel(game.sport);
  const liveStatus = sportHasClock(game.sport)
    ? `${periodText(game.sport, game.period, game.periodLabel)} ${game.clock}`.trim()
    : game.statusDetail || periodText(game.sport, game.period, game.periodLabel);
  const status = game.hidden ? "Scores hidden" : live ? liveStatus : done ? "Final" : `${startLabel} ${timeLabel(game.startTime)}`;

  const tie = game.home.score === game.away.score && game.sport !== "ufc";
  const homeWin = game.home.score >= game.away.score;
  const accent = (homeWin ? game.home.color : game.away.color) || "";
  // Top performer per side (first category the league lists). No betting lines.
  const topLeaders = [game.away.code, game.home.code]
    .map((code) => (game.leaders ?? []).find((l) => l.team === code))
    .filter((l): l is NonNullable<typeof l> => Boolean(l));
  const footer = live && game.situation ? game.situation : !live && !done ? game.broadcast ?? "" : "";

  return (
    <Link
      to="/live/$gameId"
      params={{ gameId: game.externalId }}
      search={{ sport: game.sport, date: date ?? undefined, ...((game.competition || competition) ? { competition: game.competition || competition } : {}) }}
      className={`relative flex min-h-[106px] min-w-0 flex-col justify-between overflow-hidden rounded-md border px-2.5 py-2 pl-3 transition-colors ${
        live
          ? "border-destructive/40 bg-surface-2"
          : done
            ? "border-border/60 bg-surface-2/50"
            : "border-border/70 bg-surface-2/80"
      } ${bumped ? "ring-2 ring-primary/60" : ""} active:bg-surface-2`}
    >
      {/* Both teams' colors on the edge: away on top, home below. */}
      <span aria-hidden className="absolute inset-y-0 left-0 flex w-1 flex-col" style={{ opacity: done ? 0.45 : 1 }}>
        <span className="flex-1" style={{ backgroundColor: game.away.color ? `#${String(game.away.color).replace("#", "")}` : accent || "transparent" }} />
        <span className="flex-1" style={{ backgroundColor: game.home.color ? `#${String(game.home.color).replace("#", "")}` : accent || "transparent" }} />
      </span>

      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-1 gap-y-0.5">
        <span
          className={`min-w-0 flex-1 text-[10px] font-semibold uppercase leading-tight ${
            live ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {live ? (
            <span className="mr-1 inline-flex items-center gap-0.5 rounded-sm bg-destructive px-1 py-px align-middle text-[9px] font-extrabold tracking-wider text-destructive-foreground">
              <span className="h-1 w-1 animate-pulse rounded-full bg-destructive-foreground" />LIVE
            </span>
          ) : done ? (
            <span className="mr-1 rounded-sm bg-foreground/10 px-1 py-px align-middle text-[9px] font-extrabold tracking-wider text-foreground">FINAL</span>
          ) : null}
          <span className={live ? "font-bold" : pre ? "font-bold text-foreground" : ""}>{done ? (game.statusDetail ?? "").replace(/^Final\s*\/?\s*/i, "").slice(0, 14) : status}</span>
          {leagueLabel ? <span className="ml-1 rounded-sm bg-foreground/10 px-1 py-px align-middle text-[8px] font-bold tracking-wide text-foreground">{leagueLabel}</span> : null}
        </span>
        <span className="flex shrink-0 flex-wrap items-center justify-end gap-0.5">
          {mine.length > 0 && (
            <span title={`Your fantasy players: ${mine.map((m) => m.name).join(", ")}`} aria-label={`${mine.length} of your fantasy players`} className="inline-flex items-center gap-0.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-primary">
              <Trophy className="h-2.5 w-2.5" />{mine.length}
            </span>
          )}
          <GameViewers gameId={game.externalId} />
          {favorite && <Star className="h-3 w-3 fill-primary text-primary" />}
          {onToggleHide && (game.hidden || game.status !== "pre") && (
            <button
              type="button"
              aria-label={game.hidden ? "Show this game's score" : "Hide this game's score"}
              aria-pressed={Boolean(game.hidden)}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleHide(); }}
              className="-m-1 flex h-6 w-6 items-center justify-center rounded text-muted-foreground active:bg-background/60"
            >
              {game.hidden ? <Eye className="h-3.5 w-3.5 text-primary" /> : <EyeOff className="h-3 w-3" />}
            </button>
          )}
          {onTogglePin && (
            <button
              type="button"
              aria-label={pinned ? "Unpin game" : "Pin game to top"}
              aria-pressed={pinned}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onTogglePin(); }}
              className="-m-1 flex h-6 w-6 items-center justify-center rounded text-muted-foreground active:bg-background/60"
            >
              <Pin className={`h-3 w-3 ${pinned ? "fill-primary text-primary" : ""}`} />
            </button>
          )}
          {game.seasonType === "preseason" && (
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
              Pre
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
        </span>
      </div>

      <div className="my-1.5 space-y-0.5">
        <Side
          team={game.away}
          game={game}
          winning={tie || !homeWin}
          decided={!tie}
          bumped={bumped}
          favorite={favoriteCodes.includes(game.away.code)}
        />
        <Side
          team={game.home}
          game={game}
          winning={tie || homeWin}
          decided={!tie}
          bumped={bumped}
          favorite={favoriteCodes.includes(game.home.code)}
        />
      </div>

      {note ? (
        <div className="mt-0.5 flex min-w-0 items-center gap-1 border-t border-border/50 pt-1 text-[10px] font-semibold leading-tight text-primary">
          <Trophy className="h-2.5 w-2.5 shrink-0" /><span className="truncate">{note}</span>
        </div>
      ) : null}
      {game.sport === "soccer" && game.status !== "pre" ? (
        <SoccerScorers events={game.events} awayCode={game.away.code} homeCode={game.home.code} className="mt-0.5 border-t border-border/50 pt-1" />
      ) : null}
      {topLeaders.length > 0 && game.status !== "pre" && (
        <div className="mt-0.5 space-y-0.5 border-t border-border/50 pt-1">
          {topLeaders.map((l) => (
            <div key={`${l.team}-${l.player}`} className="flex min-w-0 items-center gap-1 text-[10px] leading-tight">
              {l.headshot ? (
                <EspnImg src={l.headshot} px={14} alt="" className="h-3.5 w-3.5 shrink-0 rounded-full bg-surface object-cover" />
              ) : (
                <span className="h-3.5 w-3.5 shrink-0 rounded-full bg-surface" />
              )}
              <span className="shrink-0 font-semibold text-foreground">{l.player}</span>
              <span className="truncate text-muted-foreground">{l.stat}</span>
            </div>
          ))}
        </div>
      )}
      {footer && (
        <p className="mt-0.5 border-t border-border/50 pt-1 text-[10px] leading-tight text-muted-foreground">{footer}</p>
      )}
    </Link>
  );
}
