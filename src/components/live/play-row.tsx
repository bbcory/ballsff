import { useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Crosshair,
  Footprints,
  Goal,
  Hand,
  Shield,
  TriangleAlert,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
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
  ncaam: "mens-college-basketball/players/full",
  ncaaw: "womens-college-basketball/players/full",
  mlb: "mlb/players/full",
  nhl: "nhl/players/full",
  soccer: "soccer/players/full",
  ufc: "mma/players/full",
};

export function headshotUrl(sport: SportKey, athleteId: string) {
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
  cue,
}: {
  sport: SportKey;
  play: LivePlay;
  teamLogo: string;
  cue: PlayCue;
}) {
  const [playerFailed, setPlayerFailed] = useState(false);
  const [teamFailed, setTeamFailed] = useState(false);
  const playerLed = Boolean(play.athleteId && play.athleteName);
  const playerSrc = playerLed && play.athleteId ? headshotUrl(sport, play.athleteId) : "";
  const src = playerSrc && !playerFailed ? playerSrc : !teamFailed ? teamLogo : "";
  const initials = (play.athleteName || play.team || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <span className="relative size-[52px] shrink-0">
      <span className={`flex size-[52px] items-center justify-center overflow-hidden border border-border/70 bg-surface-2 text-[11px] font-bold text-muted-foreground ${playerLed ? "rounded-full" : "rounded-md p-1.5"}`}>
        {src ? (
          <img
            src={src}
            alt=""
            width={52}
            height={52}
            loading="lazy"
            decoding="async"
            onError={() => {
              if (src === playerSrc) setPlayerFailed(true);
              else setTeamFailed(true);
            }}
            className={`h-full w-full ${playerLed ? "object-cover" : "object-contain"}`}
          />
        ) : (
          initials || "•"
        )}
      </span>
      <span className={`absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card ${cue.iconClass}`} aria-hidden>
        <cue.Icon className="h-3 w-3" strokeWidth={3} />
      </span>
    </span>
  );
}

type PlayCue = {
  label: string;
  Icon: LucideIcon;
  railClass: string;
  iconClass: string;
  labelClass: string;
};

const CUES = {
  score: {
    label: "Score",
    Icon: Trophy,
    railClass: "border-l-primary",
    iconClass: "bg-primary text-primary-foreground",
    labelClass: "bg-primary/15 text-primary",
  },
  turnover: {
    label: "Turnover",
    Icon: Shield,
    railClass: "border-l-destructive",
    iconClass: "bg-destructive text-destructive-foreground",
    labelClass: "bg-destructive/15 text-destructive",
  },
  positive: {
    label: "Gain",
    Icon: ArrowRight,
    railClass: "border-l-success",
    iconClass: "bg-success text-success-foreground",
    labelClass: "bg-success/15 text-success",
  },
  warning: {
    label: "Penalty",
    Icon: TriangleAlert,
    railClass: "border-l-warning",
    iconClass: "bg-warning text-warning-foreground",
    labelClass: "bg-warning/15 text-warning",
  },
  neutral: {
    label: "Play",
    Icon: CircleDot,
    railClass: "border-l-border",
    iconClass: "bg-muted text-muted-foreground",
    labelClass: "bg-muted text-muted-foreground",
  },
} satisfies Record<string, PlayCue>;

function playCue(sport: SportKey, play: LivePlay): PlayCue {
  const words = `${play.playType} ${play.text}`.toLowerCase();
  if (play.isScoring) {
    if (sport === "soccer") return { ...CUES.score, label: "Goal", Icon: Goal };
    if (sport === "nhl") return { ...CUES.score, label: "Goal", Icon: Goal };
    if (sport === "mlb" && /home run|homer/.test(words)) return { ...CUES.score, label: "Home run", Icon: Trophy };
    if (sport === "nba" || sport === "ncaam" || sport === "ncaaw") {
      return { ...CUES.score, label: play.scoreValue === 3 ? "3-pointer" : "Made shot", Icon: Crosshair };
    }
    return CUES.score;
  }
  if (sport === "soccer") {
    if (/red card/.test(words)) return { ...CUES.turnover, label: "Red card", Icon: TriangleAlert };
    if (/yellow card|booking/.test(words)) return { ...CUES.warning, label: "Yellow card", Icon: TriangleAlert };
    if (/substitut/.test(words)) return { ...CUES.positive, label: "Substitution", Icon: ArrowRight };
    if (/save/.test(words)) return { ...CUES.positive, label: "Save", Icon: Hand };
    if (/offside/.test(words)) return { ...CUES.warning, label: "Offside", Icon: TriangleAlert };
    if (/var/.test(words)) return { ...CUES.neutral, label: "VAR", Icon: Crosshair };
  }
  if (play.isTurnover || /intercept|fumble|turnover|steal/.test(words)) return CUES.turnover;
  if (/penalty|foul|violation/.test(words)) return CUES.warning;

  if (sport === "nfl" || sport === "ncaaf") {
    if (/sack/.test(words)) return { ...CUES.turnover, label: "Sack", Icon: Shield };
    if (/pass|reception/.test(words)) return { ...CUES.positive, label: "Pass", Icon: ArrowRight };
    if (/rush|run/.test(words)) return { ...CUES.positive, label: "Rush", Icon: Footprints };
  }
  if (sport === "nba" || sport === "ncaam" || sport === "ncaaw") {
    if (play.shootingPlay) {
      return play.shotMade
        ? { ...CUES.positive, label: play.scoreValue === 3 ? "3-pointer" : "Made shot", Icon: Crosshair }
        : { ...CUES.neutral, label: "Miss", Icon: CircleDot };
    }
    if (/rebound/.test(words)) return { ...CUES.positive, label: "Rebound", Icon: Hand };
    if (/block/.test(words)) return { ...CUES.turnover, label: "Block", Icon: Shield };
    if (/assist/.test(words)) return { ...CUES.positive, label: "Assist", Icon: ArrowRight };
  }
  if (sport === "mlb") {
    if (/strikeout|struck out/.test(words)) return { ...CUES.turnover, label: "Strikeout", Icon: Crosshair };
    if (/walk|single|double|triple|hit/.test(words)) return { ...CUES.positive, label: /walk/.test(words) ? "Walk" : "Hit", Icon: Zap };
    if (/out|flyout|groundout/.test(words)) return { ...CUES.neutral, label: "Out", Icon: CircleDot };
  }
  if (sport === "nhl") {
    if (/save/.test(words)) return { ...CUES.positive, label: "Save", Icon: Shield };
    if (/shot/.test(words)) return { ...CUES.neutral, label: "Shot", Icon: Crosshair };
    if (/hit/.test(words)) return { ...CUES.warning, label: "Hit", Icon: Zap };
  }
  if (sport === "ufc") {
    if (/submission|knockout|\bko\b|\btko\b/.test(words)) return { ...CUES.score, label: "Finish", Icon: Trophy };
    if (/takedown/.test(words)) return { ...CUES.positive, label: "Takedown", Icon: Footprints };
    if (/strike|punch|kick/.test(words)) return { ...CUES.warning, label: "Strike", Icon: Zap };
  }
  return play.playType ? { ...CUES.neutral, label: play.playType } : CUES.neutral;
}

function impactLabel(play: LivePlay) {
  const yards = play.text.match(/(?:for|gain(?:ed)?(?: of)?)\s+(-?\d+)\s+(?:yards?|yds?)/i)?.[1];
  if (yards) return `${Number(yards) > 0 ? "+" : ""}${yards} yds`;
  if (play.shotDistance) return `${play.shotDistance} ft`;
  if (/first down/i.test(play.text)) return "1st down";
  return "";
}

function resultHeadline(sport: SportKey, play: LivePlay, cue: PlayCue) {
  const text = play.text.trim();
  const yards = text.match(/(?:for|gain(?:ed)?(?: of)?)\s+(-?\d+)\s+(?:yards?|yds?)/i)?.[1];
  if ((sport === "nfl" || sport === "ncaaf") && yards) {
    const n = Number(yards);
    if (/pass|complete|reception/i.test(`${play.playType} ${text}`)) return `${Math.abs(n)}-yd completion`;
    if (/rush|run/i.test(`${play.playType} ${text}`)) return `${Math.abs(n)}-yd run`;
    return `${Math.abs(n)}-yd gain`;
  }
  if ((sport === "nba" || sport === "ncaam" || sport === "ncaaw") && play.shootingPlay) {
    return play.shotMade ? (play.scoreValue === 3 ? "3-pointer made" : "Basket made") : "Shot missed";
  }
  if (sport === "mlb" && play.playType) return play.playType;
  if ((sport === "nhl" || sport === "soccer") && cue.label !== "Play") return cue.label;
  const first = text.split(/[.!?]/)[0]?.trim() ?? "";
  return first.length <= 42 ? first : cue.label;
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
  const [expanded, setExpanded] = useState(false);
  const when = [
    periodText(sport, play.period, play.periodLabel),
    sportHasClock(sport) ? play.clock : "",
  ]
    .filter(Boolean)
    .join(" · ");

  // The feed writes the spot into the down text as well; the spot has its own
  // chip, so it is trimmed here rather than repeated.
  const down = (play.downDistance ?? "").replace(/\s+at\s+.*$/i, "").trim();
  const cue = playCue(sport, play);
  const impact = impactLabel(play);
  const headline = resultHeadline(sport, play, cue);
  const detailIsHeadline = headline.toLowerCase() === play.text.trim().toLowerCase();
  const canExpand = play.text.length > 72 || Boolean(play.assistName || play.downDistance || play.yardLine);
  const major = play.isScoring || play.isTurnover || /touchdown|goal|home run|knockout|submission|lead change|fourth down|sack|strikeout|power play|penalty|red card|var/i.test(`${play.playType} ${play.text}`);

  return (
    <li
      className={`relative mb-2.5 overflow-hidden rounded-md border border-l-[3px] bg-card px-3 py-3.5 shadow-sm transition-[background-color,border-color,transform] last:mb-0 ${cue.railClass} ${
        major ? "border-y-primary/30 border-r-primary/20 bg-surface-2/75" : "border-y-border/70 border-r-border/70"
      } ${
        latest ? "animate-[playFlash_900ms_ease-out_1] bg-primary/5" : ""
      }`}
    >
      <div className="mb-2.5 flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase text-muted-foreground">
        <span className="shrink-0 tabular-nums">{away} {play.awayScore}–{play.homeScore} {home}</span>
        <span aria-hidden>·</span>
        <span className="shrink-0 tabular-nums">{when}</span>
        {down ? <span className="rounded bg-foreground/10 px-1.5 py-0.5 text-foreground">{down}</span> : null}
        {play.yardLine ? <span className="truncate">@ {play.yardLine}</span> : null}
        <span className={`ml-auto rounded px-1.5 py-0.5 ${cue.labelClass}`}>{cue.label}</span>
      </div>
      <div className="flex gap-3">
        <Face sport={sport} play={play} teamLogo={logoFor(play.team)} cue={cue} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[19px] font-semibold leading-tight text-foreground">{headline}</h3>
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
            <span className="font-semibold text-foreground">{play.athleteName || play.team || "—"}</span>
            {play.athleteRole ? ` · ${play.athleteRole}` : ""}
            {play.assistName ? ` · Assist: ${play.assistName}` : ""}
          </p>
          <div className="mt-0.5 flex items-start gap-1">
            {!detailIsHeadline && <p className={`min-w-0 flex-1 text-[12px] leading-[1.15rem] text-muted-foreground ${expanded ? "" : "line-clamp-2"}`}>
              {play.text}
            </p>}
            {canExpand ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setExpanded((value) => !value)}
                 className="-mr-1 h-7 w-7 shrink-0 text-muted-foreground"
                aria-label={expanded ? "Show less play detail" : "Show full play detail"}
                aria-expanded={expanded}
              >
                {expanded ? <ChevronUp /> : <ChevronDown />}
              </Button>
            ) : null}
          </div>
           {(impact || latest || expanded || /first down/i.test(play.text)) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[9px] font-semibold uppercase text-muted-foreground">
               {/first down/i.test(play.text) ? <span className="rounded bg-success/10 px-1.5 py-0.5 text-success">First down</span> : null}
               {impact ? <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">{impact}</span> : null}
               {expanded && play.playType ? <span>{play.playType}</span> : null}
               {expanded && play.athleteRole ? <span>{play.athleteRole}</span> : null}
              {latest ? <span className="rounded bg-primary/15 px-1.5 py-0.5 text-primary">Latest</span> : null}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
