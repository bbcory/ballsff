/**
 * Premium-design pieces for Scores and the game page: the featured live game,
 * one-row game list, big-date day picker, and the full-width field and win
 * bars. Classic keeps its original components; these only render when the
 * app design is "premium".
 */
import { useHiddenGames } from "@/lib/hidden-games";
import { EspnImg } from "@/components/espn-img";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Pin, RefreshCw, Star, Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";
import { liveSituationQuery } from "@/lib/sports-scores-queries";
import type { FootballSituation } from "@/lib/live-situation-types";
import { GameViewers } from "@/components/live/game-viewers";
import { gameStatusText, type ScoreBoxGame, type ScoreBoxTeam } from "@/components/live/score-box";
import { RollingNumber } from "@/components/rolling-number";
import { RedCardMarks, SoccerScorers } from "@/components/live/soccer-bits";

const MOVE = "transition-[left,width] duration-700 ease-out motion-reduce:transition-none";

function pct(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return null;
  return Math.max(0, Math.min(100, v));
}

/** Team color with a token fallback, for data-driven accents. */
function teamColor(color: string | undefined, fallback = "var(--primary)") {
  if (!color) return fallback;
  return color.startsWith("#") ? color : `#${color}`;
}

/** Square team mark: logo on a team-color tile. */
export function TeamTile({ team, size = 48 }: { team: { logo: string; code: string; color?: string | undefined }; size?: number }) {
  const c = teamColor(team.color, "var(--surface-2)");
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-[28%] shadow-[inset_0_1px_0_rgb(255_255_255/0.22),inset_0_-10px_16px_rgb(0_0_0/0.25)]"
      style={{ width: size, height: size, background: `linear-gradient(160deg, ${c}, color-mix(in oklab, ${c} 70%, black))` }}
    >
      {team.logo ? (
        <EspnImg src={team.logo} px={Math.round(size * 0.7)} alt="" style={{ width: size * 0.7, height: size * 0.7 }} className="object-contain drop-shadow" />
      ) : (
        <span className="text-[11px] font-extrabold text-foreground">{team.code}</span>
      )}
    </span>
  );
}

/**
 * Full field: team-color end zones, yard numbers (10 … 50 … 10), the ball with an arrow
 * toward the end zone the offense is attacking, a spot tag ("DAL 16") above it, and the
 * yellow line to gain. In the red zone the field gets a red edge, the last 20 yards before
 * that end zone turn red, and the ball and spot tag go red (the "Red zone" label sits in
 * the line above the field, where it can't cover the spot tag). ballPct runs 0 (away end zone) to
 * 100 (home end zone).
 */
export function PremiumField({
  ballPct,
  firstDownPct,
  away,
  home,
  redZone = false,
  attacking = null,
  spot = "",
  yardsToGoal = null,
  className,
}: {
  ballPct: number | null;
  firstDownPct?: number | null | undefined;
  away: Pick<ScoreBoxTeam, "code" | "color">;
  home: Pick<ScoreBoxTeam, "code" | "color">;
  redZone?: boolean;
  /** Which end zone the offense is driving at. */
  attacking?: "home" | "away" | null | undefined;
  /** "DAL 16" — shown in a tag above the ball. */
  spot?: string | undefined;
  yardsToGoal?: number | null | undefined;
  className?: string;
}) {
  const ball = pct(ballPct);
  if (ball === null) return null;
  const first = pct(firstDownPct ?? null);
  const x = (p: number) => 9 + (p / 100) * 82;
  // Red zone side: the end zone being attacked (or, if unknown, the nearer one).
  const rzRight = attacking ? attacking === "home" : ball > 50;
  const tagLeft = Math.max(16, Math.min(84, x(ball)));
  const goal = yardsToGoal ?? null;
  return (
    <div
      className={cn(
        "relative h-[68px] overflow-hidden rounded-xl border transition-[border-color,box-shadow] duration-500",
        redZone ? "border-destructive/80 shadow-[0_0_0_1px_color-mix(in_oklab,var(--destructive)_45%,transparent),0_0_22px_-6px_color-mix(in_oklab,var(--destructive)_70%,transparent)]" : "border-border/70",
        className,
      )}
      aria-label={`Ball at ${spot || `${Math.round(ball)} percent of the field`}${redZone ? ", red zone" : ""}`}
      style={{
        background:
          "repeating-linear-gradient(90deg, color-mix(in oklab, var(--success) 16%, var(--background)) 0 8.2%, color-mix(in oklab, var(--success) 10%, var(--background)) 8.2% 16.4%)",
      }}
    >
      {/* end zones */}
      <span className="absolute inset-y-0 left-0 flex w-[9%] items-center justify-center" style={{ background: teamColor(away.color) }}>
        <span className="-rotate-90 text-[9px] font-extrabold tracking-widest text-foreground/90">{away.code}</span>
      </span>
      <span className="absolute inset-y-0 right-0 flex w-[9%] items-center justify-center" style={{ background: teamColor(home.color) }}>
        <span className="rotate-90 text-[9px] font-extrabold tracking-widest text-foreground/90">{home.code}</span>
      </span>

      {/* red zone: the 20 yards before the attacked end zone */}
      {redZone ? (
        <span
          className="absolute inset-y-0 bb-pulse"
          style={{
            ...(rzRight ? { left: `${x(80)}%`, right: "9%" } : { left: "9%", width: `${0.2 * 82}%` }),
            background: `linear-gradient(${rzRight ? "90deg" : "270deg"}, color-mix(in oklab, var(--destructive) 10%, transparent), color-mix(in oklab, var(--destructive) 34%, transparent))`,
          }}
        />
      ) : null}

      {/* yard lines + numbers */}
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((t) => (
        <span key={t} className={cn("absolute inset-y-0 w-px", t === 50 ? "bg-foreground/25" : "bg-foreground/10")} style={{ left: `${x(t)}%` }} />
      ))}
      {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((t) => (
        <span key={`n${t}`} className="absolute bottom-0.5 -translate-x-1/2 font-display text-[9px] leading-none tabular-nums text-foreground/40" style={{ left: `${x(t)}%` }}>
          {t <= 50 ? t : 100 - t}
        </span>
      ))}

      {/* line to gain */}
      {first !== null ? <span className={cn("absolute inset-y-1.5 w-[3px] rounded-full bg-warning shadow-[0_0_6px_var(--warning)]", MOVE)} style={{ left: `${x(first)}%` }} /> : null}

      {/* line of scrimmage + ball */}
      <span className={cn("absolute inset-y-0 w-[2px] bg-primary/90", MOVE)} style={{ left: `${x(ball)}%` }} />
      <span className={cn("absolute top-[54%] flex -translate-x-1/2 -translate-y-1/2 items-center", MOVE, attacking === "away" && "flex-row-reverse")} style={{ left: `${x(ball)}%` }} aria-hidden>
        <svg width="26" height="17" viewBox="0 0 26 17" className="drop-shadow">
          <ellipse cx="13" cy="8.5" rx="12" ry="7.5" className={redZone ? "fill-destructive" : "fill-primary"} stroke="black" strokeOpacity=".5" />
          <path d="M8 8.5h10M10 6.5v4M13 6.5v4M16 6.5v4" className="stroke-primary-foreground" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
        {attacking ? (
          <svg width="12" height="12" viewBox="0 0 12 12" className={cn("-mx-0.5", attacking === "away" && "rotate-180")}>
            <path d="M3 2l4 4-4 4M7 2l4 4-4 4" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={redZone ? "stroke-destructive" : "stroke-primary"} />
          </svg>
        ) : null}
      </span>

      {/* spot tag above the ball */}
      {spot ? (
        <span
          className={cn("absolute top-1 -translate-x-1/2 whitespace-nowrap rounded-md border px-1.5 text-[10px] font-bold leading-4 tabular-nums backdrop-blur", MOVE, redZone ? "border-destructive/60 bg-background/85 text-destructive" : "border-border/70 bg-background/85 text-foreground")}
          style={{ left: `${tagLeft}%` }}
        >
          {spot}{goal != null && goal <= 30 && goal > 0 ? <span className="ml-1 font-semibold text-muted-foreground">· {goal} to go</span> : null}
        </span>
      ) : null}
    </div>
  );
}

/** "Win ━━━━━━━──── KC 71%" with each side in its team color. */
export function PremiumWinBar({
  homePct,
  away,
  home,
  className,
}: {
  homePct: number | null;
  away: Pick<ScoreBoxTeam, "code" | "color">;
  home: Pick<ScoreBoxTeam, "code" | "color">;
  className?: string;
}) {
  const h = pct(homePct);
  if (h === null) return null;
  const leader = h >= 50 ? { code: home.code, v: h } : { code: away.code, v: 100 - h };
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="text-[11px] font-medium text-muted-foreground">Win</span>
      <span className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
        <span className={cn("absolute inset-y-0 left-0", MOVE)} style={{ width: `${100 - h}%`, background: teamColor(away.color) }} />
        <span className={cn("absolute inset-y-0 right-0", MOVE)} style={{ width: `${h}%`, background: teamColor(home.color) }} />
      </span>
      <span className="shrink-0 text-[12px] font-bold tabular-nums text-foreground">
        {leader.code} {Math.round(leader.v)}%
      </span>
    </div>
  );
}

/** Which live game leads the board: your teams first, then the closest game. */
export function pickFeatured(games: ScoreBoxGame[], favorites: string[], pinned: string[]): ScoreBoxGame | null {
  const live = games.filter((g) => g.status === "in" && g.sport !== "ufc");
  if (live.length === 0) return null;
  const mine = (g: ScoreBoxGame) => pinned.includes(g.externalId) || favorites.includes(g.home.code) || favorites.includes(g.away.code);
  return [...live].sort((a, b) => {
    const m = Number(mine(b)) - Number(mine(a));
    if (m !== 0) return m;
    const margin = Math.abs(a.home.score - a.away.score) - Math.abs(b.home.score - b.away.score);
    if (margin !== 0) return margin;
    return b.period - a.period;
  })[0] ?? null;
}

/** The big live game card at the top of Scores. */
export function FeaturedGame({ game, date, competition = "" }: { game: ScoreBoxGame; date?: string | undefined; competition?: string }) {
  const { toggle: toggleHide } = useHiddenGames();
  const situation = useQuery(liveSituationQuery(game.sport, game.externalId, game.status, competition));
  const card = situation.data?.card ?? null;
  const football = card?.kind === "football" ? (card as FootballSituation) : null;
  const tie = game.home.score === game.away.score;
  const homeWin = game.home.score > game.away.score;
  const down = football?.downDistance || (/^\s*(1st|2nd|3rd|4th)\s*&/i.test(game.situation) ? game.situation : "");
  const detail = football
    ? football.lastPlay
    : game.situation || (game.leaders ?? []).slice(0, 1).map((l) => `${l.player} ${l.stat}`).join("");
  return (
    <Link
      to="/live/$gameId"
      params={{ gameId: game.externalId }}
      search={{ sport: game.sport, date: date ?? undefined, ...(competition ? { competition } : {}) }}
      className="panel mb-3 block p-4 active:opacity-90"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-destructive">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />
          Live · {gameStatusText(game)}
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <GameViewers gameId={game.externalId} />
          {game.broadcast ? <span>{game.broadcast}</span> : null}
          <button
            type="button"
            aria-label="Hide this game's score"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleHide(game.externalId); }}
            className="-m-1 flex h-8 w-8 items-center justify-center rounded text-muted-foreground active:bg-surface-2"
          >
            <EyeOff className="h-4 w-4" />
          </button>
        </span>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {[game.away, game.home].map((t, i) => (
          <div key={t.code || i} className={cn("flex flex-col items-center gap-1.5 text-center", i === 1 && "order-3")}>
            <TeamTile team={t} size={52} />
            <span className="max-w-full truncate text-[13px] font-semibold">{t.name || t.code}</span>
            {t.record ? <span className="-mt-1 text-[11px] text-muted-foreground">{t.record}</span> : null}
          </div>
        ))}
        <div className="order-2 flex items-center gap-3 px-1">
          <span className={cn("font-display text-[52px] leading-none tabular-nums", !tie && homeWin ? "text-muted-foreground" : "text-foreground")}><RollingNumber value={game.away.score} /></span>
          <span className="h-9 w-px bg-border" />
          <span className={cn("font-display text-[52px] leading-none tabular-nums", !tie && !homeWin ? "text-muted-foreground" : "text-foreground")}><RollingNumber value={game.home.score} /></span>
        </div>
      </div>
      {football ? (
        <PremiumField
          className="mt-3"
          ballPct={football.ballPct}
          firstDownPct={football.firstDownPct}
          away={game.away}
          home={game.home}
          redZone={football.isRedZone}
          attacking={football.attacking ?? null}
          spot={football.ballSpot}
          yardsToGoal={football.yardsToGoal ?? null}
        />
      ) : null}
      {down || detail ? (
        <p className="mt-2.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
          {football && down ? <span className="font-bold text-primary">{down}</span> : null}
          {football && down && detail ? " · " : null}
          {detail}
        </p>
      ) : null}
      {football?.winPct != null ? <PremiumWinBar className="mt-2.5" homePct={football.winPct} away={game.away} home={game.home} /> : null}
    </Link>
  );
}

/** One game per row: both teams on the left, the state of the game on the right. */
export function PremiumGameRow({
  game,
  date,
  competition = "",
  favoriteCodes = [],
  pinned = false,
  onTogglePin,
  onToggleHide,
  leagueLabel = "",
}: {
  game: ScoreBoxGame;
  date?: string | undefined;
  competition?: string;
  favoriteCodes?: string[];
  pinned?: boolean;
  onTogglePin?: () => void;
  /** Spoiler shield: hide or show this game's score. */
  onToggleHide?: (() => void) | undefined;
  leagueLabel?: string;
}) {
  const live = game.status === "in";
  const pre = game.status === "pre";
  const done = game.status === "post";
  const tie = game.home.score === game.away.score;
  const homeWin = game.home.score > game.away.score;
  const ufc = game.sport === "ufc";
  // A called-off game comes through as "post" with 0-0 (Dec 21, 2026: "Final · Canceled" over a 0-0 line).
  const offWord = done ? ((game.statusDetail ?? "").match(/cancel+ed|postponed|suspended|forfeit|delayed/i)?.[0] ?? "") : "";
  const off = Boolean(offWord);
  const sub = off ? "" : game.hidden
    ? "Tap the eye to show"
    : live
    ? [game.possession ? `${game.possession} ball` : "", game.situation].filter(Boolean).join(" · ")
    : pre
      ? game.broadcast ?? ""
      : (game.statusDetail ?? "").replace(/^Final\s*\/?\s*/i, "");
  const side = (t: ScoreBoxTeam, winning: boolean) => (
    <div className="flex min-h-8 items-center gap-2.5">
      <TeamTile team={t} size={26} />
      {t.rank != null ? <span className="-mr-1.5 text-[10px] font-semibold text-muted-foreground">{t.rank}</span> : null}
      <span className={cn("truncate text-[15px] font-bold uppercase", !pre && !winning && !off && (done ? "text-muted-foreground/70" : "text-muted-foreground"))}>{t.code || t.name}</span>
      {favoriteCodes.includes(t.code) ? <Star className="h-3 w-3 shrink-0 fill-primary text-primary" /> : null}
      {game.sport === "soccer" ? <RedCardMarks events={game.events} side={t === game.home ? "home" : "away"} /> : null}
      {live && game.possession && game.possession === t.code ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-label="has possession" /> : null}
      <span className="ml-auto shrink-0 text-[11px] tabular-nums text-muted-foreground">{t.record}</span>
      {!pre && !off ? (
        <span className={cn("w-10 shrink-0 text-right font-display text-[26px] leading-none tabular-nums", winning ? "text-foreground" : done ? "text-muted-foreground/70" : "text-muted-foreground")}>
          {ufc ? (winning ? "W" : "") : <RollingNumber value={t.score} />}
        </span>
      ) : null}
    </div>
  );
  return (
    <Link
      to="/live/$gameId"
      params={{ gameId: game.externalId }}
      search={{ sport: game.sport, date: date ?? undefined, ...((game.competition || competition) ? { competition: game.competition || competition } : {}) }}
      className="relative flex items-stretch gap-3 px-3.5 py-2.5 active:bg-surface-2/60"
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        {leagueLabel ? <span className="mb-0.5 block text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{leagueLabel}</span> : null}
        {side(game.away, tie || !homeWin)}
        {side(game.home, tie || homeWin)}
        {game.sport === "soccer" && !pre ? <SoccerScorers events={game.events} awayCode={game.away.code} homeCode={game.home.code} className="pt-1 text-[10px]" /> : null}
      </div>
      <div className="flex w-[92px] shrink-0 flex-col justify-center border-l border-border/60 pl-3">
        <span className={cn("text-[12px] font-bold leading-tight", live ? "text-destructive" : off ? "text-muted-foreground" : "text-foreground")}>
          {off ? offWord.charAt(0).toUpperCase() + offWord.slice(1).toLowerCase() : done ? "Final" : gameStatusText(game)}
        </span>
        {sub ? <span className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-muted-foreground">{sub}</span> : null}
        {game.isRedZone && live ? <span className="mt-1 w-fit rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase text-destructive">Red zone</span> : null}
        {game.seasonType === "postseason" ? <span className="mt-1 w-fit rounded bg-primary/15 px-1 text-[9px] font-bold uppercase text-primary">Playoffs</span> : null}
      </div>
      {onTogglePin ? (
        <button
          type="button"
          aria-label={pinned ? "Unpin game" : "Pin game to top"}
          aria-pressed={pinned}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onTogglePin(); }}
          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded text-muted-foreground/70"
        >
          <Pin className={cn("h-3 w-3", pinned && "fill-primary text-primary")} />
        </button>
      ) : null}
      {onToggleHide && (game.hidden || !pre) ? (
        <button
          type="button"
          aria-label={game.hidden ? "Show this game's score" : "Hide this game's score"}
          aria-pressed={Boolean(game.hidden)}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleHide(); }}
          className="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded text-muted-foreground/70 active:bg-surface-2"
        >
          {game.hidden ? <Eye className="h-4 w-4 text-primary" /> : <EyeOff className="h-3.5 w-3.5" />}
        </button>
      ) : null}
    </Link>
  );
}

function dayParts(d: string) {
  const dt = new Date(`${d}T12:00:00Z`);
  return {
    weekday: dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    month: dt.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
    num: dt.getUTCDate(),
  };
}

/** Big-date day picker with the calendar and refresh at the end. */
export function PremiumDayStrip({
  days,
  day,
  today,
  count,
  onPick,
  onCalendar,
  onRefresh,
  refreshing,
}: {
  days: string[];
  day: string;
  today: string;
  count: number;
  onPick: (d: string) => void;
  onCalendar: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  return (
    <div className="mb-3 flex items-stretch gap-1.5">
      <div className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-1">
          {days.map((d, i) => {
            const { weekday, month, num } = dayParts(d);
            // Where the month turns over, the chip says the month (Dec 21, 2026: UFC's strip ran SAT 5, SAT 12, SAT 16
            // with Jan 16 looking like a date in December).
            const newMonth = i > 0 && d.slice(0, 7) !== days[i - 1]!.slice(0, 7);
            const active = d === day;
            return (
              <button
                key={d}
                type="button"
                onClick={() => onPick(d)}
                aria-pressed={active}
                className={cn(
                  "flex w-[50px] flex-col items-center rounded-xl border py-1.5 transition-colors",
                  active ? "border-primary/50 bg-primary/10" : "border-transparent active:bg-surface-2/60",
                )}
              >
                <span className={cn("text-[10px] font-bold uppercase tracking-wide", active ? "text-primary" : "text-muted-foreground")}>
                  {d === today ? "Today" : newMonth ? month : weekday}
                </span>
                <span className={cn("font-display text-[24px] leading-none", active ? "text-foreground" : "text-foreground/80")}>{num}</span>
                <span className="mt-0.5 h-3 text-[9px] text-muted-foreground">{active && count > 0 ? `${count} gm` : ""}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-1">
        <button type="button" aria-label="Pick a date" onClick={onCalendar} className="flex h-[30px] w-9 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground">
          <CalendarDays className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Refresh scores" onClick={onRefresh} className="flex h-[30px] w-9 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground">
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin text-primary")} />
        </button>
      </div>
    </div>
  );
}
