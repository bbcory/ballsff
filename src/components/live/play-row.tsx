import { useState } from "react";

import { periodText, sportHasClock, type SportKey } from "@/lib/sports-config";

export interface LivePlay {
  sequence: number;
  period: number;
  periodLabel: string;
  clock: string;
  team: string;
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  homeScore: number;
  awayScore: number;
  athleteId?: string;
  athleteName?: string;
  athleteRole?: string;
  /** Football only. */
  downDistance?: string;
  yardLine?: string;
  startPct?: number | null;
  endPct?: number | null;
  coordX?: number | null;
  coordY?: number | null;
  /** Basketball only. */
  shootingPlay?: boolean;
  shotMade?: boolean | null;
  shotDistance?: number | null;
  scoreValue?: number | null;
  assistName?: string;

}

const HEADSHOT_PATH: Partial<Record<SportKey, string>> = {
  nfl: "nfl/players/full",
  ncaaf: "college-football/players/full",
  nba: "nba/players/full",
  mlb: "mlb/players/full",
  nhl: "nhl/players/full",
};

function headshotUrl(sport: SportKey, athleteId: string) {
  // Ids from a league's own feed are tagged with their source, since their
  // photo library is not the same one the general feed uses.
  if (athleteId.startsWith("mlbam:")) {
    return `https://midfield.mlbstatic.com/v1/people/${athleteId.slice(6)}/spots/120`;
  }
  const path = HEADSHOT_PATH[sport];
  if (!path) return "";
  return `https://a.espncdn.com/i/headshots/${path}/${athleteId}.png`;
}

function Face({
  sport,
  play,
  teamLogo,
}: {
  sport: SportKey;
  play: LivePlay;
  teamLogo: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = play.athleteId && !failed ? headshotUrl(sport, play.athleteId) : teamLogo;
  const initials = (play.athleteName || play.team || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/70 bg-surface-2 text-[9px] font-bold text-muted-foreground">
      {src ? (
        <img
          src={src}
          alt=""
          width={36}
          height={36}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-8 w-8 object-cover"
        />
      ) : (
        initials || "•"
      )}
    </span>
  );
}

/** One play in the running feed: who did it, when, and what it did to the score. */
export function PlayRow({
  sport,
  play,
  home,
  away,
  logoFor,
  latest = false,
}: {
  sport: SportKey;
  play: LivePlay;
  home: string;
  away: string;
  logoFor: (code: string) => string;
  latest?: boolean;
}) {
  const when = [
    periodText(sport, play.period, play.periodLabel),
    sportHasClock(sport) ? play.clock : "",
  ]
    .filter(Boolean)
    .join(" · ");

  // The feed writes the spot into the down text as well; the spot has its own
  // chip, so it is trimmed here rather than repeated.
  const down = (play.downDistance ?? "").replace(/\s+at\s+.*$/i, "").trim();

  const tone = play.isScoring
    ? "border-primary/50 bg-primary/10"
    : play.isTurnover
      ? "border-destructive/40 bg-destructive/5"
      : "border-border/70 bg-surface-2/60";

  return (
    <li className={`border-b px-1 py-2 last:border-b-0 ${tone} ${latest ? "ring-1 ring-inset ring-primary/50" : ""}`}>
      <div className="flex gap-2">
        <Face sport={sport} play={play} teamLogo={logoFor(play.team)} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-[12px] font-semibold">
                {play.athleteName || play.team || "—"}
              </span>
              {play.playType && (
                <span className="shrink-0 rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {play.playType}
                </span>
              )}
            </span>
            <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
              {away} {play.awayScore} · {home} {play.homeScore}
            </span>
          </div>
          {down || play.yardLine ? (
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold uppercase tracking-wide">
              {down ? <span className="rounded bg-foreground/10 px-1.5 py-0.5 text-foreground">{down}</span> : null}
              {play.yardLine ? (
                <span className="rounded bg-surface-2 px-1.5 py-0.5 text-muted-foreground">at {play.yardLine}</span>
              ) : null}
            </div>
          ) : null}
          {play.shootingPlay ? (
            <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold uppercase tracking-wide">
              <span
                className={`rounded px-1.5 py-0.5 ${
                  play.shotMade ? "bg-primary/20 text-primary" : "bg-foreground/10 text-muted-foreground"
                }`}
              >
                {play.shotMade == null ? "Shot" : play.shotMade ? "Make" : "Miss"}
                {play.scoreValue ? ` · ${play.scoreValue}pt` : ""}
              </span>
              {play.shotDistance ? (
                <span className="rounded bg-surface-2 px-1.5 py-0.5 text-muted-foreground">{play.shotDistance} ft</span>
              ) : null}
              {play.assistName ? (
                <span className="rounded bg-surface-2 px-1.5 py-0.5 normal-case text-muted-foreground">
                  Assist {play.assistName}
                </span>
              ) : null}
            </div>
          ) : null}
          <p className="mt-0.5 text-[12px] leading-snug text-foreground">{play.text}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">

            {when && <span>{when}</span>}
            {play.team && play.athleteName && <span>{play.team}</span>}
            {play.isScoring && (
              <span className="rounded-full bg-primary/20 px-1.5 py-0.5 font-semibold text-primary">Score</span>
            )}
            {play.isTurnover && (
              <span className="rounded-full bg-destructive/20 px-1.5 py-0.5 font-semibold text-destructive">
                Turnover
              </span>
            )}
            {latest && (
              <span className="rounded-full bg-primary/15 px-1.5 py-0.5 font-semibold text-primary">Latest</span>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
