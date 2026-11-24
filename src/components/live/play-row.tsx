import { EspnImg } from "@/components/espn-img";
import { OwnerDot, OwnersList } from "@/components/live/feed-v2";
import type { PlayerOwner } from "@/lib/live-fantasy.server";
import { isHoops, isBaseball } from "@/lib/sports-config";
import { memo, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Cross, CircleDot, Crosshair, Flame, Footprints, Goal, Hand, Hourglass, TrendingUp, RotateCcw, Shield, TriangleAlert, Trophy, Tv, Zap, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { periodText, sportHasClock, type SportKey } from "@/lib/sports-config";
import { computePlayScore } from "@/lib/play-score";
import { specialTeamsPlay, touchdownTry } from "@/lib/special-teams";
import type { PlayContext } from "@/lib/play-tags";
import { PlayScoreBadge } from "./career-moments";
import { hoopsPlayName, shortName } from "@/lib/hoops-play-name";
import { injuryLabel, playInjuries } from "@/lib/live-injuries";
import { isFoulRibbon, playTextPending, unresolvedPlay, type FeedChip, type PlayAthlete } from "@/lib/live-feed-details";
import { ShareButton } from "@/components/chat/share-sheet";
import { scoreBanner, touchdownHeadline, turnoverBanner } from "@/lib/score-banner";
import { isReviewStoppage, reviewedPlay, reviewHeadline, reviewOutcome, type ReviewOutcome } from "@/lib/play-review";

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
  groupedCount?: number;
  groupedMade?: number;
}

export interface PlayMilestone {
  id: string;
  title: string;
  summary: string;
  importance: 1 | 2 | 3;
}


/** Keep one readable card for a connected trip to the free-throw line. */
/** Row objects per play, kept across renders so memoized rows only redraw when their play changes. */
const rowCache = new WeakMap<LivePlay, LivePlay & { groupedSequences: number[] }>();

/**
 * One card per play — never merged (free throws included). The returned rows
 * are the same objects every render for the same play, so React.memo on
 * PlayRow can skip every row except the new one.
 */
export function groupLivePlays(_sport: SportKey, plays: LivePlay[]) {
  return plays.map((play) => {
    let row = rowCache.get(play);
    if (!row) {
      row = { ...play, groupedSequences: [play.sequence] };
      rowCache.set(play, row);
    }
    return row;
  });
}

export function isBasketballSubstitution(sport: SportKey, play: LivePlay) {
  if (!isHoops(sport)) return false;
  return /\bsubstitut|enters? (?:the )?game|checks? in|replaces?\b/i.test(`${play.playType} ${play.text}`);
}

export function splitBasketballSubstitutions(sport: SportKey, plays: LivePlay[]) {
  const substitutions: LivePlay[] = [];
  const action: LivePlay[] = [];
  for (const play of plays) {
    if (isBasketballSubstitution(sport, play)) substitutions.push(play);
    else action.push(play);
  }
  return { substitutions, action };
}

const HEADSHOT_PATH: Partial<Record<SportKey, string>> = {
  nfl: "nfl/players/full",
  ncaaf: "college-football/players/full",
  nba: "nba/players/full",
  wnba: "wnba/players/full",
  ncaabsb: "college-baseball/players/full",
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
  featured,
  small = false,
}: {
  sport: SportKey;
  play: LivePlay;
  teamLogo: string;
  cue: PlayCue;
  featured: boolean;
  /** Compact feed: a smaller face. */
  small?: boolean;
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
    <span className={`relative shrink-0 ${small ? "size-8" : featured ? "size-12" : "size-10"}`}>
      <span className={`flex items-center justify-center overflow-hidden bg-surface-2 text-[10px] font-bold text-muted-foreground ${small ? "size-8 border border-border/70" : featured ? "size-12 border-2 border-primary/50 shadow-md" : "size-10 border border-border/70"} ${playerLed ? "rounded-full" : "rounded-md p-1"}`}>
        {src ? (
          <EspnImg
            key={src}
            src={src}
            px={featured ? 48 : 40}
            alt=""
            width={featured ? 48 : 40}
            height={featured ? 48 : 40}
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
      <span className={`absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border-2 border-card ${featured ? "h-5 w-5" : "h-4 w-4"} ${cue.iconClass}`} aria-hidden>
        <cue.Icon className={featured ? "h-3 w-3" : "h-2.5 w-2.5"} strokeWidth={3} />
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

export function playCue(sport: SportKey, play: LivePlay): PlayCue {
  const words = `${play.playType} ${play.text}`.toLowerCase();
  const kick = sport === "nfl" || sport === "ncaaf" ? specialTeamsPlay(play.playType, play.text) : null;
  if (kick) {
    const base = /touchdown|^Good$/i.test(kick.outcome) ? CUES.score
      : /blocked|fumble|muffed|no good/i.test(kick.outcome) ? CUES.turnover : CUES.neutral;
    return { ...base, label: kick.kind, Icon: kick.kind === "Kickoff" || kick.kind === "Punt" ? Footprints : Goal };
  }
  if (play.isScoring) {
    if ((sport === "nfl" || sport === "ncaaf") && /touchdown|\btd\b/.test(words)) {
      return { ...CUES.score, label: "Touchdown", Icon: Trophy };
    }
    if (sport === "soccer") {
      const label = /own goal/.test(words) ? "Own goal" : /penalty/.test(words) ? "Penalty goal" : /header/.test(words) ? "Header goal" : "Goal";
      return { ...CUES.score, label, Icon: Goal };
    }
    if (sport === "nhl") return { ...CUES.score, label: "Goal", Icon: Goal };
    if (isBaseball(sport) && /home run|homer/.test(words)) return { ...CUES.score, label: "Home run", Icon: Trophy };
    if (isHoops(sport)) {
      return { ...CUES.score, label: play.scoreValue === 3 ? "3-pointer" : "Made shot", Icon: Crosshair };
    }
    return CUES.score;
  }
  if (sport === "soccer") {
    if (/second yellow/.test(words)) return { ...CUES.turnover, label: "Second yellow", Icon: TriangleAlert };
    if (/red card/.test(words)) return { ...CUES.turnover, label: "Red card", Icon: TriangleAlert };
    if (/yellow card|booking/.test(words)) return { ...CUES.warning, label: "Yellow card", Icon: TriangleAlert };
    if (/\bvar\b|video assistant/.test(words)) return { ...CUES.neutral, label: "VAR check", Icon: Crosshair };
    if (/penalty/.test(words) && /(saved|missed|miss|wide|over the bar|hits the)/.test(words)) return { ...CUES.turnover, label: "Penalty missed", Icon: Hand };
    if (/penalty (conceded|awarded)|wins a penalty/.test(words)) return { ...CUES.warning, label: "Penalty", Icon: TriangleAlert };
    if (/substitut/.test(words)) return { ...CUES.neutral, label: "Substitution", Icon: ArrowRight };
    if (/attempt saved|is saved|save/.test(words)) return { ...CUES.positive, label: "Shot saved", Icon: Hand };
    if (/attempt blocked|is blocked/.test(words)) return { ...CUES.neutral, label: "Shot blocked", Icon: Shield };
    if (/hits the (bar|post|crossbar)|woodwork/.test(words)) return { ...CUES.warning, label: "Off the woodwork", Icon: Crosshair };
    if (/attempt missed|misses|is (just )?(too high|wide)|high and wide/.test(words)) return { ...CUES.neutral, label: "Shot off target", Icon: Crosshair };
    if (/offside/.test(words)) return { ...CUES.warning, label: "Offside", Icon: TriangleAlert };
    if (/corner/.test(words)) return { ...CUES.neutral, label: "Corner", Icon: CircleDot };
    if (/foul/.test(words)) return { ...CUES.warning, label: "Foul", Icon: TriangleAlert };
    if (/half ends|first half ends|second half ends|match ends|full time|halftime/.test(words)) return { ...CUES.neutral, label: /match ends|full time|second half ends/.test(words) ? "Full time" : "Half time", Icon: CircleDot };
  }
  if (sport === "nfl" || sport === "ncaaf") {
    if (/penalt/i.test(words)) return { ...CUES.warning, label: "Penalty", Icon: TriangleAlert };
    if (/sack/.test(words)) return { ...CUES.turnover, label: "Sack", Icon: Shield };
    if (/intercept/.test(words)) return { ...CUES.turnover, label: "Interception", Icon: Shield };
    if (/incomplete/.test(words)) return { ...CUES.neutral, label: "Incomplete", Icon: CircleDot };
    if (/pass|reception/.test(words)) return { ...CUES.positive, label: "Pass", Icon: ArrowRight };
    if (/rush|run/.test(words)) return { ...CUES.positive, label: "Rush", Icon: Footprints };
  }
  if (isHoops(sport)) {
    if (play.shootingPlay) {
      return play.shotMade
        ? { ...CUES.positive, label: play.scoreValue === 3 ? "3-pointer" : "Made shot", Icon: Crosshair }
        : { ...CUES.neutral, label: "Miss", Icon: CircleDot };
    }
    if (/rebound/.test(words)) return { ...CUES.positive, label: "Rebound", Icon: Hand };
    if (/block/.test(words)) return { ...CUES.turnover, label: "Block", Icon: Shield };
    if (/assist/.test(words)) return { ...CUES.positive, label: "Assist", Icon: ArrowRight };
  }
  if (isBaseball(sport)) {
    if (/strikeout|struck out/.test(words)) return { ...CUES.turnover, label: "Strikeout", Icon: Crosshair };
    if (/hit by pitch/.test(words)) return { ...CUES.positive, label: "On base", Icon: Zap };
    if (/walk|single|double|triple|hit/.test(words)) return { ...CUES.positive, label: /walk/.test(words) ? "Walk" : "Hit", Icon: Zap };
    if (/out|flyout|groundout|lineout|popout/.test(words)) return { ...CUES.neutral, label: "Out", Icon: CircleDot };
    if (/ball|called strike|swinging strike|foul/.test(words)) return { ...CUES.neutral, label: "Pitch", Icon: CircleDot };
  }
  if (sport === "nhl") {
    if (/save/.test(words)) return { ...CUES.positive, label: "Save", Icon: Shield };
    if (/shot/.test(words)) return { ...CUES.neutral, label: "Shot", Icon: Crosshair };
    if (/hit/.test(words)) return { ...CUES.warning, label: "Hit", Icon: Zap };
  }
  if (sport === "ufc") {
    if (/^result/.test(play.playType.toLowerCase())) return { ...CUES.score, label: "Result", Icon: Trophy };
    if (/knockdown/.test(words)) return { ...CUES.score, label: "Knockdown", Icon: Zap };
    if (/submission attempt/.test(words)) return { ...CUES.warning, label: "Sub attempt", Icon: Hand };
    if (/round (start|begin)/.test(words)) return { ...CUES.neutral, label: "Round start", Icon: CircleDot };
    if (/round (end|over)/.test(words)) return { ...CUES.neutral, label: "Round end", Icon: CircleDot };
    if (/reversal|sweep/.test(words)) return { ...CUES.positive, label: "Reversal", Icon: Footprints };
    if (/submission|knockout|\bko\b|\btko\b/.test(words)) return { ...CUES.score, label: "Finish", Icon: Trophy };
    if (/takedown/.test(words)) return { ...CUES.positive, label: "Takedown", Icon: Footprints };
    if (/strike|punch|kick/.test(words)) return { ...CUES.warning, label: "Strike", Icon: Zap };
  }
  if (play.isTurnover || /intercept|fumble|turnover|steal/.test(words)) return CUES.turnover;
  if (/penalty|foul|violation/.test(words)) return CUES.warning;
  return play.playType ? { ...CUES.neutral, label: play.playType } : CUES.neutral;
}

/** The specific penalty call, who it's on, and the yardage, from the feed's play text. */
export function penaltyCall(text: string) {
  if (!/penalt/i.test(text)) return null;
  const known = text.match(/\b((?:defensive |offensive )?(?:pass interference|face mask|facemask|holding|false start|encroachment|offsides?|delay of game|unnecessary roughness|unsportsmanlike conduct|roughing the (?:passer|kicker|punter)|illegal (?:block|contact|formation|motion|shift|hands|use of hands|forward pass|man downfield|blindside block)|clipping|chop block|intentional grounding|personal foul|tripping|horse ?collar|taunting|neutral zone infraction|ineligible (?:receiver )?downfield|kick catch interference|fair catch interference|running into the kicker|leverage|leaping|low block|targeting|disqualification))\b/i)?.[0];
  const call = known
    ? known.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bOf\b|\bThe\b|\bInto\b|\bOn\b/g, (m) => m.toLowerCase())
    : null;
  const on = text.match(/penalty on ([^,.;]+)/i)?.[1]?.trim() ?? null;
  const yards = text.match(/(\d+)\s*[-\s]yard penalt|penalt[^.]*?(\d+)\s*(?:yards?|yds?)/i);
  const penYards = yards ? Number(yards[1] ?? yards[2]) : null;
  const declined = /declined/i.test(text);
  const noPlay = /no play/i.test(text);
  return { call, on, yards: penYards, declined, noPlay };
}

function impactLabel(play: LivePlay) {
  const yards = play.text.match(/(?:for|gain(?:ed)?(?: of)?)\s+(-?\d+)\s+(?:yards?|yds?)/i)?.[1];
  if (yards) return `${Number(yards) > 0 ? "+" : ""}${yards} yds`;
  if (play.shotDistance) return `${play.shotDistance} ft`;
  if (/first down/i.test(play.text)) return "1st down";
  return "";
}

/** Only mark a confirmed result, never the pre-play down or a nullified gain. */
export function isFirstDownPlay(sport: SportKey, play: LivePlay) {
  if (sport !== "nfl" && sport !== "ncaaf") return false;
  if (play.isScoring || play.isTurnover || specialTeamsPlay(play.playType, play.text)) return false;
  const result = `${play.playType} ${play.text}`;
  if (/no play|nullified|overturned|short of (?:the )?(?:first down|line to gain)|(?:no|not a) first down/i.test(result)) return false;
  return /\b(?:first[ -]down|1st[ -]down)\b/i.test(result);
}

export type DownTone = "first" | "second" | "third" | "fourth" | "goal";

export interface DownInfo {
  /** 1-4. */
  down: number;
  /** Yards to the line to gain, or "Goal". */
  distance: string;
  /** "3rd & 7" */
  label: string;
  tone: DownTone;
}

const DOWN_WORD = ["", "1st", "2nd", "3rd", "4th"];

/** The down and distance the football feed carried into this snap. */
export function playDown(sport: SportKey, play: LivePlay): DownInfo | null {
  if (sport !== "nfl" && sport !== "ncaaf") return null;
  // A kickoff or extra point carries a fresh "1st & 10" that means nothing.
  const kick = specialTeamsPlay(play.playType, play.text);
  if (kick && (kick.kind === "Kickoff" || kick.kind === "Extra point")) return null;
  const raw = (play.downDistance ?? "").replace(/\s+at\s+.*$/i, "").trim();
  const match = raw.match(/^(1st|2nd|3rd|4th)\s*(?:&|and)\s*(\d+|goal)\b/i);
  if (!match) return null;
  const word = match[1] ?? "1st";
  const yards = match[2] ?? "10";
  const down = Number(word[0]);
  const goal = /^goal$/i.test(yards);
  const distance = goal ? "Goal" : String(Number(yards));
  const tone: DownTone = goal
    ? "goal"
    : down === 4
      ? "fourth"
      : down === 3
        ? "third"
        : down === 2
          ? "second"
          : "first";
  return { down, distance, label: `${DOWN_WORD[down]} & ${distance}`, tone };
}

const DOWN_TONES: Record<DownTone, string> = {
  first: "border-border/80 bg-muted/80 text-foreground",
  second: "border-border/80 bg-muted/80 text-foreground",
  third: "border-primary/60 bg-primary/25 text-primary",
  fourth: "border-destructive bg-destructive text-destructive-foreground",
  goal: "border-warning bg-warning text-warning-foreground",
};

/** The down and distance, read before the play itself. */
function DownPlate({ info, featured, small = false }: { info: DownInfo; featured: boolean; small?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-baseline gap-1 rounded border font-bold ${small ? "px-1 py-0.5 text-[10px]" : "px-1.5 py-1 text-[12px]"} uppercase leading-none tracking-wide tabular-nums ${DOWN_TONES[info.tone]} ${featured ? "text-[14px]" : ""}`}
    >
      <span>{DOWN_WORD[info.down]}</span>
      <span className="font-semibold opacity-80">{`& ${info.distance}`}</span>
    </span>
  );
}


/** Compact broadcast facts, using only details the sport's feed actually supplies. */
export function playDetailItems(sport: SportKey, play: LivePlay, impact: string, down: string) {
  const velocity = play.text.match(/(\d{2,3}(?:\.\d)?)\s*mph/i)?.[1];
  const count = play.text.match(/\b([0-3])-([0-2])\s+count\b/i);
  const distance = play.text.match(/\b(\d{2,3})\s*(?:feet|foot|ft)\b/i)?.[1];
  const words = `${play.playType} ${play.text}`;
  const details: Array<{ label: string; value: string } | null> = [];

  if (sport === "nfl" || sport === "ncaaf") {
    const kick = specialTeamsPlay(play.playType, play.text);
    if (kick) return [
      { label: "Result", value: kick.outcome },
      ...(kick.kickDistance ? [{ label: "Kick", value: `${kick.kickDistance} yds` }] : []),
      ...(kick.spot ? [{ label: "Spot", value: kick.spot }] : []),
    ];
    const pen = penaltyCall(words);
    if (pen) {
      details.push(
        pen.call ? { label: "Call", value: pen.call } : null,
        pen.on ? { label: "On", value: pen.on } : null,
        pen.declined ? { label: "Result", value: "Declined" } : pen.yards ? { label: "Yards", value: `${pen.yards} yds` } : null,
      );
    } else {
      // A touchdown's own text reports the try that followed it.
      const after = touchdownTry(play.playType, play.text);
      details.push(
        play.yardLine ? { label: "Spot", value: play.yardLine } : null,
        impact ? { label: /first down/i.test(play.text) ? "Result" : "Gain", value: impact } : null,
        after ? { label: after.kind, value: after.outcome } : null,
      );
    }
  } else if (isHoops(sport)) {
    details.push(
      play.shotDistance ? { label: "Distance", value: `${play.shotDistance} ft` } : null,
      play.scoreValue ? { label: "Value", value: `${play.scoreValue} pt${play.scoreValue === 1 ? "" : "s"}` } : null,
      play.assistName ? { label: "Assist", value: play.assistName } : null,
      play.groupedCount ? { label: "Free throws", value: `${play.groupedMade ?? 0}/${play.groupedCount}` } : null,
    );
  } else if (isBaseball(sport)) {
    const pitch = words.match(/\b(four-seam|sinker|slider|changeup|curveball|cutter|splitter|sweeper|fastball)\b/i)?.[1];
    const { atBat, pitcherTotal, pitcherName } = mlbPitchCounts(play.text);
    details.push(
      velocity ? { label: "Velocity", value: `${velocity} mph` } : null,
      count ? { label: "Count", value: `${count[1]}–${count[2]}` } : atBat ? { label: "At-bat", value: `${atBat} pitch${atBat === 1 ? "" : "es"}` } : null,
      pitcherTotal ? { label: `${pitcherName.split(" ").at(-1) || "Pitcher"} PC`, value: String(pitcherTotal) } : null,
      pitch ? { label: "Pitch", value: pitch } : null,
    );
  } else if (sport === "nhl") {
    const strength = words.match(/\b(power play|short handed|even strength|empty net)\b/i)?.[1];
    const shot = words.match(/\b(wrist shot|slap shot|snap shot|backhand|tip-in|deflected)\b/i)?.[1];
    details.push(
      shot ? { label: "Shot", value: shot } : null,
      distance || play.shotDistance ? { label: "Distance", value: `${distance ?? play.shotDistance} ft` } : null,
      strength ? { label: "Strength", value: strength } : null,
      play.assistName ? { label: "Assist", value: play.assistName } : null,
    );
  } else if (sport === "soccer") {
    const minute = play.clock.match(/\d+(?:\+\d+)?/)?.[0];
    details.push(
      minute ? { label: "Minute", value: `${minute}′` } : null,
      play.assistName ? { label: "Assist", value: play.assistName } : null,
      /penalty/i.test(words) ? { label: "Type", value: "Penalty" } : null,
      /free kick/i.test(words) ? { label: "Type", value: "Free kick" } : null,
    );
  } else if (sport === "ufc") {
    const method = words.match(/\b(ko|tko|submission|decision|knockout)\b/i)?.[1];
    details.push(
      play.period ? { label: "Round", value: String(play.period) } : null,
      play.clock ? { label: "Time", value: play.clock } : null,
      method ? { label: "Method", value: method } : null,
    );
  }

  return details.filter((item): item is { label: string; value: string } => Boolean(item?.value)).slice(0, 3);
}

/** Baseball pitch counts carried in the league feed's play text. */
export function mlbPitchCounts(text: string) {
  const trail = text.match(/Pitches:\s*([^—]+)/)?.[1] ?? "";
  const atBat = trail ? trail.split("·").filter((s) => s.trim()).length : 0;
  const pitcher = text.match(/Pitcher:\s*([^(—]+)\((\d+) pitches\)/);
  return {
    atBat,
    pitcherName: pitcher?.[1]?.trim() ?? "",
    pitcherTotal: pitcher ? Number(pitcher[2]) : 0,
  };
}

/** The play text without feed bookkeeping (pitch trail, pitcher tag). */
export function playMainText(play: LivePlay) {
  return play.text.split(" — ").filter((part) => !/^(Pitches|Pitcher|Batted):/.test(part.trim())).join(" — ").trim() || play.text;
}

/** A very short "what happened" line: shown collapsed; the full text shows on expand. */
export function playSummary(sport: SportKey, play: LivePlay) {
  const words = `${play.playType} ${play.text}`;
  const main = playMainText(play);
  const parts: string[] = [];
  if (sport === "nfl" || sport === "ncaaf") {
    const kick = specialTeamsPlay(play.playType, play.text);
    if (kick) return `${kick.kind} · ${kick.summary}`;
    const pen = penaltyCall(words);
    if (pen) {
      parts.push(pen.call ?? "Penalty");
      if (pen.on) parts.push(`on ${pen.on}`);
      if (pen.declined) parts.push("Declined");
      else if (pen.yards) parts.push(`${pen.yards} yds`);
      if (pen.noPlay) parts.push("No play");
    } else {
      const yards = main.match(/(?:for|gain(?:ed)?(?: of)?)\s+(-?\d+)\s+(?:yards?|yds?)/i)?.[1];
      const kind = /sack/i.test(words) ? "Sack"
        : /intercept/i.test(words) ? "Interception"
        : /punt/i.test(words) ? "Punt"
        : /field goal/i.test(words) ? "Field goal"
        : /kickoff/i.test(words) ? "Kickoff"
        : /incomplete/i.test(words) ? "Incomplete"
        : /pass|complete|reception/i.test(words) ? "Pass"
        : /rush|run|left end|right end|up the middle|guard|tackle/i.test(words) ? "Rush" : "";
      const touchdown = /touchdown|\btd\b/i.test(words);
      if (kind) parts.push(kind);
      if (yards) parts.push(`${Number(yards) > 0 ? "+" : ""}${yards} yds`);
      if (touchdown) parts.push("Touchdown");
      else if (/first down|1st down/i.test(main)) parts.push("1st down");
      if (/fumble/i.test(words)) parts.push("Fumble");
      if (/field goal/i.test(words)) parts.push(/good/i.test(main) ? "Good" : /no good|missed/i.test(main) ? "No good" : "");
    }
  } else if (isHoops(sport)) {
    if (play.groupedCount) parts.push("Free throws", `${play.groupedMade ?? 0}/${play.groupedCount}`);
    else if (play.shootingPlay) {
      parts.push(play.scoreValue === 3 || /three point|3-pt/i.test(words) ? "3PT" : /free throw/i.test(words) ? "FT" : /dunk/i.test(words) ? "Dunk" : /layup/i.test(words) ? "Layup" : "Jumper");
      if (play.shotDistance) parts.push(`${play.shotDistance} ft`);
      parts.push(play.shotMade ? "Made" : "Missed");
    } else {
      const kind = words.match(/\b(defensive rebound|offensive rebound|rebound|turnover|steal|block|foul|timeout|substitution|jump ball)\b/i)?.[1];
      if (kind) parts.push(kind.replace(/\b\w/g, (c) => c.toUpperCase()));
    }
  } else if (isBaseball(sport)) {
    const { atBat, pitcherTotal } = mlbPitchCounts(play.text);
    if (play.playType) parts.push(play.playType);
    const rbi = main.match(/scores?/gi)?.length ?? 0;
    if (rbi && /home run|homer|single|double|triple|walk|sacrifice|grounds|flies/i.test(main)) parts.push(`${rbi} run${rbi === 1 ? "" : "s"} in`);
    if (atBat) parts.push(`${atBat} pitch${atBat === 1 ? "" : "es"}`);
    if (pitcherTotal) parts.push(`PC ${pitcherTotal}`);
  } else if (sport === "nhl") {
    const kind = words.match(/\b(goal|shot on goal|missed shot|blocked shot|hit|faceoff|giveaway|takeaway|penalty)\b/i)?.[1];
    const shot = words.match(/\b(wrist|slap|snap|backhand|tip-in|deflected)\b/i)?.[1];
    if (kind) parts.push(kind.replace(/\b\w/g, (c) => c.toUpperCase()));
    if (shot) parts.push(shot);
    const ft = main.match(/\b(\d{1,3})\s*(?:feet|foot|ft)\b/i)?.[1];
    if (ft) parts.push(`${ft} ft`);
  } else if (sport === "soccer") {
    const kind = words.match(/\b(goal|own goal|shot on target|shot off target|save|corner|foul|yellow card|red card|substitution|offside|penalty)\b/i)?.[1];
    if (kind) parts.push(kind.replace(/\b\w/g, (c) => c.toUpperCase()));
    if (play.assistName) parts.push(`Assist ${play.assistName.split(" ").at(-1)}`);
  } else if (sport === "ufc") {
    const method = words.match(/\b(ko\/tko|tko|ko|submission|decision)\b/i)?.[1];
    if (method) parts.push(method.toUpperCase());
    if (play.period) parts.push(`R${play.period}`);
    if (play.clock) parts.push(play.clock);
  }
  const summary = parts.filter(Boolean).join(" · ");
  if (summary) return summary;
  const first = main.split(/(?<=[.!?])\s/)[0]?.trim() ?? main;
  return first.length <= 56 ? first : `${first.slice(0, 53).trimEnd()}…`;
}

/** Passing touchdowns: feeds write "<receiver> N Yd pass from <passer> (…)". */
export function passingTouchdownPair(play: LivePlay): { receiver: string; passer: string } | null {
  const match = play.text.match(
    /([A-Za-z.'\- ]{2,40}?)\s+\d+\s*[Yy]d\s+pass\s+from\s+([A-Za-z.'\- ]+?)(?:\s*\(|\s+—|\.\s|,\s*|$)/i,
  );
  const receiver = match?.[1]?.trim();
  const passer = match?.[2]?.trim();
  if (!receiver || !passer) return null;
  return { receiver, passer };
}

export function resultHeadline(sport: SportKey, play: LivePlay, cue: Pick<PlayCue, "label">) {
  const text = play.text.trim();
  const kick = sport === "nfl" || sport === "ncaaf" ? specialTeamsPlay(play.playType, text) : null;
  if (kick) return `${kick.kickDistance ? `${kick.kickDistance}-yd ` : ""}${kick.kind.toLowerCase()}${kick.kind === "Field goal" || kick.kind === "Extra point" ? ` — ${kick.outcome.toLowerCase()}` : ""}`;
  const yards = text.match(/(?:for|gain(?:ed)?(?: of)?)\s+(-?\d+)\s+(?:yards?|yds?)/i)?.[1];
  if ((sport === "nfl" || sport === "ncaaf") && /touchdown|\btd\b/i.test(`${play.playType} ${text}`)) {
    return "Touchdown";
  }
  if (sport === "nfl" || sport === "ncaaf") {
    const all = `${play.playType} ${text}`;
    const pen = penaltyCall(all);
    if (pen) {
      const call = pen.call ?? "Penalty";
      if (pen.declined) return `${call} — declined`;
      const accepted = /accepted|enforced/i.test(text) ? ", accepted" : "";
      return `${pen.yards ? `${pen.yards}-yd ` : ""}${call}${accepted}${pen.noPlay ? " · No play" : ""}`;
    }
    if (/sack/i.test(all)) return yards ? `Sacked for ${Math.abs(Number(yards))} yds` : "Sack";
    if (/intercept/i.test(all)) return "Interception";
    if (/incomplete/i.test(all)) return "Incomplete";
    // The feed sometimes posts a catch before its yardage; the same card
    // updates in place once the yards arrive.
    if (!yards && /pass (?:complete|short|deep)|\bcomplete\b|reception/i.test(all)) return "Completion";
    if (/no gain|for 0 y/i.test(all)) return /pass|complete|reception/i.test(all) ? "Completion, no gain" : "No gain";
    if (!yards && /rush|run|up the middle|left end|right end|tackle|guard/i.test(all)) return "Run";
    if (/field goal/i.test(all)) {
      if (/no good|missed|blocked/i.test(all)) return "Field goal no good";
      return /good/i.test(all) ? "Field goal good" : "Field goal";
    }
    if (/punt/i.test(all)) return "Punt";
    if (/kickoff/i.test(all)) return "Kickoff";
    if (/extra point/i.test(all)) return /no good|missed|blocked|failed/i.test(all) ? "Extra point no good" : /good/i.test(all) ? "Extra point good" : "Extra point";
  }
  if ((sport === "nfl" || sport === "ncaaf") && yards) {
    const n = Number(yards);
    const all = `${play.playType} ${text}`;
    if (/field goal/i.test(all)) {
      if (/no good|missed|blocked/i.test(all)) return `${n}-yd field goal no good`;
      return /good/i.test(all) ? `${n}-yd field goal good` : `${n}-yd field goal`;
    }
    if (/punt/i.test(all)) return `${n}-yd punt`;
    if (/kickoff/i.test(all)) return `${n}-yd kickoff`;
    if (n < 0) return `${Math.abs(n)}-yd loss`;
    if (/pass|complete|reception/i.test(all)) return `${n}-yd completion`;
    if (/rush|run/i.test(all)) return `${n}-yd run`;
    return `${n}-yd gain`;
  }
  if (isHoops(sport)) {
    const named = hoopsPlayName(play);
    if (named) return named;
    if (play.shootingPlay) return play.shotMade ? (play.scoreValue === 3 ? "Three" : "Basket") : "Missed shot";
  }
  if (isBaseball(sport) && play.playType) return play.playType;
  if ((sport === "nhl" || sport === "soccer") && cue.label !== "Play") return cue.label;
  // Split on real sentence ends only — names like "T.Henderson" or "C.J."
  // used to leave a one-letter headline.
  const first = text.replace(/^\([^)]*\)\s*/, "").split(/(?<![A-Z]|\b[A-Z][a-z])[.!?](?=\s|$)/)[0]?.trim() ?? "";
  return first.length >= 4 && first.length <= 42 ? first : cue.label;
}

/**
 * One play in the running feed: who did it, when, and what it did to the score.
 * Memoized: a new play arriving re-renders only the rows whose inputs changed,
 * not the whole feed. Callers pass stable callbacks and per-play arrays.
 */
export const PlayRow = memo(function PlayRow({
  sport,
  play,
  home,
  away,
  logoFor,
  latest = false,
  arrive = latest,
  scoredBy = "",
  milestones = [],
  statFor,
  statLine: statLineProp,
  tagged,
  athletes = [],
  leadLine = "",
  athleteLines = [],
  assistLine = "",
  chips = [],
  live = false,
  mine = false,
  gameId,
  competition,
  review,
  compact = false,
  owners,
}: {
  /** Smaller card for the new feed: same parts, tighter sizes, extras folded into the drop-down. */
  compact?: boolean;
  /** Teams that have the lead player in your leagues (new feed dots + drop-down). */
  owners?: PlayerOwner[] | undefined;
  sport: SportKey;
  play: LivePlay;
  home: string;
  away: string;
  logoFor: (code: string) => string;
  latest?: boolean;
  /** Play the arrival animation. Off for the newest card when it was shown as a catch-up (opening or coming back). */
  arrive?: boolean;
  /** The team whose score went up on this play, when the list can tell. The feed tags a kick return with the kicking team. */
  scoredBy?: string;
  milestones?: PlayMilestone[];
  /** The athlete's running stat line for this game, shown on the card's right edge. */
  statFor?: (play: LivePlay) => string;
  /** Same as statFor, already worked out (preferred: a string keeps the memo working). */
  statLine?: string;
  /** Objective situation/style tags and a short player context line. */
  tagged?: PlayContext | undefined;
  athletes?: PlayAthlete[];
  /** Fan-style game line under the lead player's name ("61 yd, 5 rec", "23 pts, 8/15 fg"). */
  leadLine?: string;
  /** Same, one per entry in athletes (football: receiver, passer, tackler…). */
  athleteLines?: string[];
  /** Basketball: the assisting player's line. */
  assistLine?: string;
  chips?: FeedChip[];
  live?: boolean;
  /** The play's player is on one of your fantasy teams. */
  mine?: boolean;
  /** Game id + competition: turns on the Share button (strings keep the memo working). */
  gameId?: string | undefined;
  competition?: string | undefined;
  /** This timeout was a video review (found from the plays beside it), with its result. */
  review?: ReviewOutcome | undefined;
}) {
  const [expanded, setExpanded] = useState(false);
  // Compact cards never grow for "latest"; the Latest tag still shows.
  const big = latest && !compact;
  const statLine = statLineProp ?? statFor?.(play) ?? "";
  const injuries = useMemo(() => playInjuries(play.text), [play.text]);
  const when = [
    periodText(sport, play.period, play.periodLabel),
    sportHasClock(sport) ? play.clock : "",
  ]
    .filter(Boolean)
    .join(" · ");

  // The feed writes the spot into the down text as well; the spot has its own
  // chip, so it is trimmed here rather than repeated.
  const down = (play.downDistance ?? "").replace(/\s+at\s+.*$/i, "").trim();
  const downPlate = playDown(sport, play);
  const reviewState: ReviewOutcome | null = review ?? (isReviewStoppage(play) ? reviewOutcome(play.text) : null);
  const reviewedResult = reviewState ? null : reviewedPlay(play);
  const banner = scoreBanner(sport, play);
  // Touchdowns, goals and runs get the full gold banner; field goals a slim strip; takeaways a red one.
  const bigScore = banner?.tone === "major";
  const takeaway = banner ? null : turnoverBanner(sport, play);
  const cue = reviewState ? { ...CUES.warning, label: "Video review", Icon: Tv } : playCue(sport, play);
  const special = sport === "nfl" || sport === "ncaaf" ? specialTeamsPlay(play.playType, play.text) : null;
  const firstDown = isFirstDownPlay(sport, play);
  const impact = special ? "" : impactLabel(play);
  // A touchdown's banner already says "Touchdown"; the headline says what the play was.
  const headline = reviewState
    ? reviewHeadline(reviewState)
    : banner?.label === "Touchdown" ? touchdownHeadline(play) : resultHeadline(sport, play, cue);
  // A kick or punt run back for a touchdown is the returner's play, scored by the receiving team.
  const returnTd = banner?.label === "Touchdown" && special && (special.kind === "Kickoff" || special.kind === "Punt") ? special : null;
  const scoringTeam = scoredBy || (returnTd && (play.team === home || play.team === away) ? (play.team === home ? away : home) : play.team);
  const nameKey = (n: string) => n.toLowerCase().replace(/[^a-z]/g, "");
  const returner = returnTd?.returner
    ? athletes.find((a) => nameKey(shortName(a.name)) === nameKey(returnTd.returner) || nameKey(a.name) === nameKey(returnTd.returner))
    : undefined;
  const summary = playSummary(sport, play);
  const mainText = playMainText(play);
  const pitchTrail = isBaseball(sport) ? play.text.match(/Pitches:\s*([^—]+)/)?.[1]?.trim() ?? "" : "";
  const hoops = isHoops(sport);
  const hoopsStat = hoops ? statLine : "";
  const football = sport === "nfl" || sport === "ncaaf";
  const pending = unresolvedPlay(play, live, latest);
  // Play known, words not yet: draw the frame with a shimmer headline.
  const shell = pending && playTextPending(play);
  const assistStat = hoops && play.assistName
    ? (statFor?.({ ...play, athleteId: "", athleteName: play.assistName, athleteRole: "", text: `${play.assistName} assists`, playType: "Assist" }) ?? "")
        .trim()
    : "";
  // The distance leads basketball headlines ("26' step-back three") and is lit.
  const headDistance = hoops ? headline.match(/^(Missed )?(\d+')\s(.*)$/) : null;
  const detailIsHeadline = headline.toLowerCase() === summary.toLowerCase() || hoops;
  const canExpand = (compact && Boolean(play.athleteId)) || mainText.trim().toLowerCase() !== summary.toLowerCase() || Boolean(pitchTrail || play.assistName || play.downDistance || play.yardLine);
  const major = play.isScoring || play.isTurnover || /touchdown|goal|home run|knockout|submission|lead change|fourth down|sack|strikeout|power play|penalty|red card|var/i.test(`${play.playType} ${play.text}`);
  const topMilestone = [...milestones].sort((a, b) => b.importance - a.importance)[0];
  const detailItems = playDetailItems(sport, play, impact, down);
  // Passing touchdowns credit both ends of the throw on the card.
  const tdPair =
    (sport === "nfl" || sport === "ncaaf") && /touchdown|\btd\b/i.test(`${play.playType} ${play.text}`)
      ? passingTouchdownPair(play)
      : null;
  const playScore = useMemo(() => {
    const sv = play.isScoring ? play.scoreValue ?? 0 : 0;
    const homeSide = play.team === home;
    return computePlayScore({
      sport, text: play.text, playType: play.playType, isScoring: play.isScoring, isTurnover: play.isTurnover,
      scoreValue: play.scoreValue, period: play.period, clock: play.clock, homeScore: play.homeScore, awayScore: play.awayScore,
      prevHome: play.homeScore - (homeSide ? sv : 0), prevAway: play.awayScore - (homeSide ? 0 : sv),
    }).score;
  }, [sport, play, home]);

  if (isFoulRibbon(sport, play)) return (
    <li className="border-b border-border/60 bg-surface-2/35 px-3 py-2">
      <div className="flex items-start gap-2 text-[12px]">
        {logoFor(play.team) ? <EspnImg src={logoFor(play.team)} px={20} alt={play.team} className="size-5 shrink-0 object-contain" /> : <TriangleAlert className="size-4 shrink-0 text-warning" />}
        <div className="min-w-0 flex-1"><span className="break-words text-foreground/90">{mainText}</span>{statLine ? <span className="ml-1 text-muted-foreground"> · {statLine}</span> : null}</div>
        <span className="shrink-0 text-[9px] tabular-nums text-muted-foreground">{when}</span>
      </div>
    </li>
  );

  return (
    <li data-play-sequence={play.sequence} data-major={major || playScore >= 7 ? "" : undefined} data-latest={latest ? "" : undefined} data-arriving={arrive ? "" : undefined}
      className={`group relative overflow-hidden border-b border-l-[3px] border-border/60 transition-colors ${bigScore ? "border-l-primary ring-1 ring-inset ring-primary/60" : takeaway ? "border-l-destructive ring-1 ring-inset ring-destructive/60" : banner || mine ? "border-l-primary" : firstDown ? "border-l-success" : cue.railClass} ${bigScore ? "bg-primary/10" : takeaway ? "bg-destructive/10" : major || banner ? "bg-primary/5" : "bg-surface-2/25"} ${arrive ? `live-play-arrival live-play-arrival-${sport}` : ""} ${latest ? "bg-primary/5" : "[content-visibility:auto] [contain-intrinsic-size:auto_92px]"} ${arrive && banner && banner.size >= 3 ? "big-play-glow-major" : ""}`}
    >
      {mine && !compact ? (
        <span className="pointer-events-none absolute bottom-1 right-1.5 z-10 inline-flex items-center gap-0.5 rounded-full bg-primary/90 px-1.5 py-px text-[9px] font-black uppercase text-primary-foreground" aria-label="Your fantasy player">
          <Trophy className="h-2.5 w-2.5" />Yours
        </span>
      ) : null}
      {banner && bigScore ? (
        <div className={`score-banner relative flex items-center gap-2 overflow-hidden bg-primary px-3 text-primary-foreground ${arrive ? "score-banner-live" : ""} ${compact ? "py-1.5" : banner.size >= 3 ? "py-3.5" : banner.size === 2 ? "py-3" : big ? "py-2.5" : "py-2"}`} role="status" aria-label={`${banner.label}${banner.yards ? `, ${banner.yards} yards` : ""}${scoringTeam ? `, ${scoringTeam}` : ""}`}>
          {sport === "nhl" || sport === "soccer" ? <Goal className="size-5 shrink-0" strokeWidth={2.5} aria-hidden /> : <Trophy className={`${compact ? "size-4" : banner.size >= 3 ? "size-7" : banner.size === 2 ? "size-6" : "size-5"} shrink-0`} strokeWidth={2.5} aria-hidden />}
          <span className={`min-w-0 truncate font-black uppercase leading-none tracking-wide ${compact ? "text-[16px]" : banner.size >= 3 ? "text-[28px]" : banner.size === 2 ? "text-[24px]" : big ? "text-[22px]" : "text-[18px]"}`}>{banner.label}</span>
          {banner.yards ? (
            <span className={`shrink-0 rounded px-1.5 py-0.5 font-black uppercase tabular-nums leading-none ${banner.size >= 2 ? "bg-primary-foreground text-primary text-[14px]" : "bg-primary-foreground/15 text-[12px]"}`}>{banner.yards} yd{banner.yards === 1 ? "" : "s"}</span>
          ) : null}
          {banner.points ? <span className="shrink-0 rounded bg-primary-foreground/15 px-1.5 py-0.5 text-[12px] font-black tabular-nums leading-none">+{banner.points}</span> : null}
          {scoringTeam ? (
            <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[13px] font-black uppercase tabular-nums">
              {logoFor(scoringTeam) ? <EspnImg src={logoFor(scoringTeam)} px={20} alt="" className="size-5 object-contain" /> : null}
              {scoringTeam}
            </span>
          ) : null}
        </div>
      ) : banner ? (
        <div className="flex items-center gap-1.5 border-b border-primary/30 bg-primary/10 px-2.5 py-1.5 text-primary" role="status" aria-label={`${banner.label}${play.team ? `, ${play.team}` : ""}`}>
          <Goal className="size-4 shrink-0" strokeWidth={2.5} aria-hidden />
          <span className="min-w-0 truncate text-[13px] font-black uppercase leading-none tracking-wide">{banner.label}</span>
          {banner.points ? <span className="shrink-0 rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-black tabular-nums leading-none">+{banner.points}</span> : null}
          {play.team ? (
            <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] font-black uppercase tabular-nums">
              {logoFor(play.team) ? <EspnImg src={logoFor(play.team)} px={16} alt="" className="size-4 object-contain" /> : null}
              {play.team}
            </span>
          ) : null}
        </div>
      ) : takeaway ? (
        <div className={`score-banner relative flex items-center gap-2 overflow-hidden bg-destructive px-3 text-destructive-foreground ${arrive ? "score-banner-live" : ""} ${big ? "py-2.5" : "py-2"}`} role="status" aria-label={`${takeaway.label}${takeaway.by ? ` by ${takeaway.by}` : ""}`}>
          <Shield className="size-5 shrink-0" strokeWidth={2.5} aria-hidden />
          <span className={`min-w-0 truncate font-black uppercase leading-none tracking-wide ${big ? "text-[22px]" : "text-[18px]"}`}>{takeaway.label}</span>
          {takeaway.by ? <span className="ml-auto min-w-0 shrink truncate text-[13px] font-black uppercase">{takeaway.by}</span> : null}
        </div>
      ) : null}
      {topMilestone && !compact ? (
        <div className="flex items-center gap-1.5 border-b border-primary/25 bg-primary/10 px-2.5 py-1.5 text-primary">
          <Flame className={`h-4 w-4 shrink-0 ${topMilestone.importance >= 3 ? "animate-pulse" : ""}`} />
          <span className="min-w-0 break-words text-[11px] font-bold uppercase leading-tight">{topMilestone.title}</span>
          {topMilestone.summary ? <span className="ml-auto hidden max-w-[55%] truncate text-[10px] text-muted-foreground sm:block">{topMilestone.summary}</span> : null}
        </div>
      ) : null}
      <div className={`flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 border-b border-border/40 px-2.5 py-1.5 text-[10px] font-semibold uppercase text-muted-foreground ${latest ? "bg-primary/10" : "bg-surface-2/50"}`}>
        {latest ? <span className="mr-0.5 flex items-center gap-1 text-primary"><span className="size-1.5 rounded-full bg-destructive animate-pulse" />Latest</span> : null}
        <span className="shrink-0 tabular-nums">{away} {play.awayScore}–{play.homeScore} {home}</span>
        <span aria-hidden>·</span>
        <span className="shrink-0 tabular-nums">{when}</span>
        {downPlate ? <><span aria-hidden>·</span><DownPlate info={downPlate} featured={false} small={compact} /></> : null}
        {pending ? <span className="inline-flex items-center gap-1 rounded bg-warning/15 px-1.5 py-0.5 text-warning"><Hourglass className="size-3" />In progress</span> : null}
        <span className="ml-auto" />
        {playScore >= 3 && !compact ? <PlayScoreBadge score={playScore} className={`h-4 text-[10px] ${arrive ? "big-play-badge" : ""}`} /> : null}
      </div>
      <div className={`relative grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] ${big ? "px-3 py-3" : compact ? "px-2.5 py-2" : "px-2.5 py-2.5"}`}>
        <Face sport={sport} play={returnTd ? { ...play, athleteId: returner?.id ?? "", athleteName: returner?.name ?? returnTd.returner, team: scoringTeam } : athletes[0]?.role === "penalty" ? { ...play, athleteId: athletes[0].id, athleteName: athletes[0].name, team: athletes[0].team } : play} teamLogo={logoFor(returnTd ? scoringTeam : athletes[0]?.role === "penalty" ? athletes[0].team : play.team)} cue={cue} featured={big} small={compact} />
        <div className="min-w-0 flex-1">
          <div className={`flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 ${compact && !expanded ? "pr-14" : ""}`}>
            <h3 className={`min-w-0 break-words font-bold leading-[1.05] ${hoops ? "" : "uppercase"} ${hoops && !play.shotMade && play.shootingPlay ? "text-foreground/80" : "text-foreground"} ${compact ? "text-[15px]" : latest ? "text-[20px]" : hoops ? "text-[18px]" : "text-[16px]"} ${arrive && playScore >= 7 ? "big-play-headline" : ""}`}>
              {shell
                ? <span className="inline-block h-[0.9em] w-44 max-w-full animate-pulse rounded bg-muted align-middle" aria-label="Play in progress" />
                : headDistance ? (<>{headDistance[1] ?? ""}<span className={play.shotMade ? "text-primary" : ""}>{headDistance[2]}</span> {headDistance[3]}</>) : headline}
            </h3>
            {firstDown ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded border border-success/40 bg-success/15 px-1.5 py-1 text-[10px] font-bold uppercase leading-none text-success">
                <ArrowRight className="size-3.5" aria-hidden />First down
              </span>
            ) : null}
            {impact && !headDistance ? <span className="shrink-0 text-[10px] font-bold uppercase text-primary">{impact}</span> : null}
            {reviewedResult ? (
              <span className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-bold uppercase leading-none ${reviewedResult === "reversed" ? "border-warning/40 bg-warning/15 text-warning" : "border-border bg-surface-2 text-muted-foreground"}`}>
                <Tv className="size-3.5" aria-hidden />{reviewedResult === "reversed" ? "Reviewed · reversed" : reviewedResult === "upheld" ? "Reviewed · stands" : "Reviewed"}
              </span>
            ) : null}
          </div>
          {football && athletes.length > 0 && !special ? (
            <div className="mt-1 space-y-0.5">
              {athletes.map((athlete, i) => {
                const line = athleteLines[i] || (statFor?.({ ...play, athleteId: athlete.id, athleteName: athlete.name, athleteRole: athlete.role, team: athlete.team }) ?? "");
                // The player the play is about leads in full size; the passer / tackler sit below, quieter.
                return (
                  <p key={`${athlete.id}-${athlete.role}`} className={`break-words leading-tight ${i === 0 ? `${big ? "text-[15px]" : "text-[14px]"} text-foreground` : "text-[12.5px] text-muted-foreground"}`}>
                    <span className={i === 0 ? "font-semibold" : "font-medium text-foreground/80"}>{shortName(athlete.name)}</span>
                    {compact && i === 0 ? <OwnerDot owners={owners} mine={mine} /> : null}
                    {line ? <span className={`tabular-nums ${i === 0 ? "text-muted-foreground" : ""}`}> · {line}</span> : null}
                  </p>
                );
              })}
            </div>
          ) : (
            <>
              <p className={`mt-0.5 break-words leading-tight text-foreground ${big ? "text-[15px]" : "text-[14px]"}`}><span className="font-semibold">{returnTd ? (returnTd.returner || scoringTeam || "—") : special?.kicker || (play.athleteName ? shortName(play.athleteName) : play.team || "—")}</span>{compact && !returnTd ? <OwnerDot owners={owners} mine={mine} /> : null}{!returnTd && (leadLine || hoopsStat || (compact ? statLine : "")) ? <span className="tabular-nums text-muted-foreground"> · {leadLine || hoopsStat || statLine}</span> : null}</p>
              {play.assistName ? <p className="mt-0.5 break-words text-[12.5px] leading-tight text-muted-foreground"><span className="text-[10px] uppercase">Ast </span><span className="font-medium text-foreground/80">{shortName(play.assistName)}</span>{(assistLine || assistStat) ? <span className="tabular-nums"> · {assistLine || assistStat}</span> : null}</p> : null}
              {tdPair ? <p className="text-[11px] text-muted-foreground">{tdPair.receiver} / {tdPair.passer}</p> : null}
            </>
          )}
          {chips.length > 0 && !compact ? <div className="mt-1.5 flex flex-wrap gap-1.5">{chips.map(chip => <span key={chip.kind} className="inline-flex items-center gap-1 rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">{chip.kind === "run" ? <Flame className="size-3" /> : chip.kind === "shots" ? <TrendingUp className="size-3" /> : <RotateCcw className="size-3" />}{chip.label}</span>)}</div> : null}
          {!compact && ((!hoops && tagged?.shot) || tagged?.blockedBy) ? (
            <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
              {[hoops ? "" : tagged.shot, tagged.blockedBy ? `Blocked by ${tagged.blockedBy}` : ""].filter(Boolean).join(" · ")}
            </p>
          ) : null}
          {compact && !football ? (() => {
            const bits = [
              tagged?.context && !(hoops && /straight .*points|on a \d+-0 run/i.test(tagged.context)) ? tagged.context : "",
              tagged?.blockedBy ? `Blocked by ${tagged.blockedBy}` : "",
              ...(latest || sport === "mlb" ? detailItems.slice(0, 2).map((d) => `${d.label} ${d.value}`) : []),
            ].filter(Boolean);
            return bits.length ? <p className="mt-0.5 truncate text-[10px] font-semibold text-primary/90">{bits.join(" · ")}</p> : null;
          })() : null}
          {!compact && tagged?.context && !(hoops && /straight .*points|on a \d+-0 run/i.test(tagged.context)) ? (
            <p className="mt-0.5 truncate text-[10px] font-semibold text-primary/90">{tagged.context}</p>
          ) : null}
          {!compact && tagged && tagged.tags.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-1" aria-label="Play tags">
              {tagged.tags.slice(0, 4).map((t) => (
                <span
                  key={t.label}
                  className={`rounded-full border px-1.5 py-px text-[9px] font-semibold uppercase leading-[14px] ${
                    t.tone === "situation" ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-surface-2 text-muted-foreground"
                  }`}
                >
                  {t.label}
                </span>
              ))}
            </div>
          ) : null}
          {special && (special.kind === "Kickoff" || special.kind === "Punt") ? (
            <div className="mt-2 flex min-w-0 items-start gap-2 border-t border-border/60 pt-2">
              <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0">
                <span className="block text-[8px] font-bold uppercase text-muted-foreground">{special.isReturn ? "Return" : "Kick result"}</span>
                <p className={`break-words text-[13px] font-bold leading-4 ${/touchdown/i.test(special.outcome) ? "text-success" : /fumble|muff|blocked/i.test(special.outcome) ? "text-destructive" : "text-foreground"}`}>{special.outcome}</p>
                {special.returner || special.spot ? <p className="mt-0.5 break-words text-[11px] text-muted-foreground">{[special.returner, special.spot ? `at ${special.spot}` : ""].filter(Boolean).join(" · ")}</p> : null}
                {/penalt/i.test(play.text) ? <p className="mt-0.5 text-[11px] font-semibold text-warning">{penaltyCall(play.text)?.call || "Penalty on play"}{penaltyCall(play.text)?.declined ? " · Declined" : ""}</p> : null}
              </div>
            </div>
          ) : null}
          <div className={compact && !expanded ? "contents" : "mt-0.5 flex items-start gap-1"}>
            <div className={compact && !expanded ? "hidden" : "min-w-0 flex-1 text-[11px] leading-4"}>
              {expanded ? (
                <>
                  <p className="text-muted-foreground">{mainText}</p>
                  {compact && statLine ? <p className="mt-1"><span className="text-muted-foreground">Today: </span><span className="font-semibold tabular-nums text-foreground">{statLine}</span></p> : null}
                  {compact && play.athleteId ? <OwnersList owners={owners} /> : null}
                  {pitchTrail ? (
                    <ol className="mt-1 space-y-0.5 text-[10px] tabular-nums text-muted-foreground">
                      {pitchTrail.split("·").map((pitch, i) => <li key={i}>{pitch.trim()}</li>)}
                    </ol>
                  ) : null}
                </>
              ) : !compact && !detailIsHeadline && !special ? (
                <p className="line-clamp-2 break-words font-semibold text-foreground/85">{summary}</p>
              ) : null}
            </div>
            <span className={compact && !expanded ? "absolute right-2 top-1.5 flex items-center gap-0.5" : "contents"}>
            {gameId && !shell && !pending ? (
              <ShareButton
                size="sm"
                className="-mr-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2"
                share={() => {
                  const who = special?.kicker || (play.athleteName ? shortName(play.athleteName) : play.team);
                  const title = who && !headline.toLowerCase().includes(who.toLowerCase().split(" ").pop() ?? "") ? `${who} · ${headline}` : headline;
                  const comp = competition && competition !== "all" ? `&competition=${encodeURIComponent(competition)}` : "";
                  return {
                    kind: "play",
                    path: `/live/${encodeURIComponent(gameId)}?sport=${sport}${comp}`,
                    title,
                    subtitle: [`${away} ${play.awayScore} – ${home} ${play.homeScore}`, when].filter(Boolean).join(" · "),
                    image: play.athleteId ? headshotUrl(sport, play.athleteId) : logoFor(play.team) || null,
                    stats: [
                      ...(hoops && play.shotDistance ? [{ label: "Distance", value: `${play.shotDistance} ft` }] : []),
                      ...(playScore > 0 ? [{ label: "Play Score", value: playScore.toFixed(1) }] : []),
                      ...(statLine ? [{ label: "Today", value: statLine.split("·")[0]!.trim() }] : []),
                    ],
                    badge: banner?.label ?? (play.isScoring ? "Score" : play.isTurnover ? "Turnover" : null),
                  };
                }}
              />
            ) : null}
            {canExpand ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setExpanded((value) => !value)}
                  className="-mr-1 h-6 w-6 shrink-0 text-muted-foreground"
                aria-label={expanded ? "Show less play detail" : "Show full play detail"}
                aria-expanded={expanded}
              >
                {expanded ? <ChevronUp /> : <ChevronDown />}
              </Button>
            ) : null}
            </span>
          </div>
           {(!latest && expanded) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[9px] font-semibold uppercase text-muted-foreground">
               {expanded && play.playType ? <span>{play.playType}</span> : null}
               {expanded && play.athleteRole ? <span>{play.athleteRole}</span> : null}
            </div>
          )}
        </div>
        {!compact && statLine && !leadLine && !(football && athletes.length > 0 && !special) ? (
          <div className={`col-start-2 ${hoops ? "hidden" : "flex"} min-w-0 flex-col border-t border-border/50 pt-1.5 sm:col-start-auto sm:row-start-auto sm:shrink-0 sm:items-end sm:justify-center sm:border-l sm:border-t-0 sm:pt-0 ${big ? "sm:pl-2.5" : "sm:pl-2"}`}>
            <span className="text-[8px] font-bold uppercase tracking-wide text-muted-foreground">Today</span>
            <div className={`mt-0.5 flex min-w-0 flex-wrap gap-x-2 gap-y-0.5 sm:block sm:space-y-0.5 sm:text-right ${big ? "text-[11px]" : "text-[9px]"}`}>
              {statLine
                .split("·")
                .slice(0, 3)
                .map((segment, i) => (
                  <span
                    key={i}
                    className={`block break-words font-bold leading-tight tabular-nums sm:max-w-[112px] ${
                      i === 0 ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {segment.trim()}
                  </span>
                ))}
            </div>
          </div>
        ) : null}
      </div>
      {injuries.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-destructive/30 bg-destructive/10 px-2.5 py-1.5">
          {injuries.map((inj) => (
            <span key={inj.name} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-destructive">
              <Cross className="size-3.5 shrink-0" strokeWidth={3} aria-hidden />
              {injuryLabel(inj)}
            </span>
          ))}
        </div>
      ) : null}
      {(compact ? expanded : latest) && !special && detailItems.length > 0 ? (
        <div className={`grid border-t border-border/50 bg-surface-2/60 ${detailItems.length === 1 ? "grid-cols-1" : detailItems.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
          {detailItems.map((item, index) => (
            <div key={`${item.label}-${item.value}`} className={`min-w-0 px-2 py-1.5 text-center ${index > 0 ? "border-l border-border/50" : ""}`}>
              <span className="block text-[8px] font-bold uppercase text-muted-foreground">{item.label}</span>
              <span className="block truncate text-[10px] font-bold text-foreground">{item.value}</span>
            </div>
          ))}
        </div>
      ) : null}
    </li>
  );
});
