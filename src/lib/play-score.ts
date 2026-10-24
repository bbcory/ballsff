import { isHoops, isBaseball } from "@/lib/sports-config";
import type { SportKey } from "./sports-config";

/**
 * Play Score: a 0–10 grade for a single play, shared by live play cards,
 * the daily rail and career moments. Base value comes from what happened;
 * clutch time, win-chance swing and postseason stakes add weight.
 */
export type PlayStakes = { level: 0 | 1 | 2 | 3; elimination?: boolean; label?: string };

export type PlayScoreInput = {
  sport: SportKey;
  text: string;
  playType?: string | undefined;
  isScoring?: boolean | undefined;
  isTurnover?: boolean | undefined;
  scoreValue?: number | null | undefined;
  period: number;
  clock?: string;
  homeScore: number;
  awayScore: number;
  /** Score before the play; derived from scoreValue when absent. */
  prevHome?: number;
  prevAway?: number;
  /** Absolute change in home win chance, 0–1, when known. */
  wpSwing?: number | null;
  stakes?: PlayStakes;
  gameWinner?: boolean;
};

export type PlayScoreResult = { score: number; tags: string[] };

type Family = "football" | "basketball" | "baseball" | "hockey" | "soccer" | "ufc";

export function sportFamily(sport: SportKey): Family {
  if (sport === "nfl" || sport === "ncaaf") return "football";
  if (isHoops(sport)) return "basketball";
  if (isBaseball(sport)) return "baseball";
  if (sport === "nhl") return "hockey";
  if (sport === "soccer") return "soccer";
  return "ufc";
}

const yardsIn = (t: string) => Number(t.match(/for (-?\d+) (?:yds?|yards?)/i)?.[1] ?? t.match(/(\d+)[- ]y(?:ar)?d/i)?.[1] ?? 0);

export function basePlayValue(sport: SportKey, input: Pick<PlayScoreInput, "text" | "playType" | "isScoring" | "isTurnover" | "scoreValue">): number {
  const t = `${input.playType ?? ""} ${input.text}`.toLowerCase();
  switch (sportFamily(sport)) {
    case "basketball": {
      if (/misses|missed|turnover|foul\b|timeout|substitution|enters the game/.test(t) && !input.isScoring) {
        if (/block/.test(t)) return 1.4;
        if (/steal/.test(t)) return 1.3;
        return 0.1;
      }
      if (/block/.test(t)) return 1.4;
      if (/steal/.test(t)) return 1.3;
      if (!input.isScoring) return 0.2;
      let v = input.scoreValue === 1 || /free throw/.test(t) ? 0.4 : input.scoreValue === 3 || /three point|3-pt/.test(t) ? 2 : 1.2;
      if (/alley|dunk/.test(t)) v += 0.6;
      if (/and[- ]one|and 1/.test(t)) v += 0.5;
      return v;
    }
    case "football": {
      const yds = Math.max(0, yardsIn(t));
      if (/safety/.test(t) && input.isScoring) return 3.5;
      if (/intercept/.test(t)) return /touchdown/.test(t) ? 5.5 : 3;
      if (/fumble/.test(t) && (input.isTurnover || /recovered by/.test(t))) return /touchdown/.test(t) ? 5 : 2.5;
      if (/touchdown/.test(t)) return Math.min(6.5, 4 + yds / 25);
      if (/field goal/.test(t) && /good/.test(t)) return 1.3 + (yds >= 50 ? 1.2 : yds >= 40 ? 0.4 : 0);
      if (/sack/.test(t)) return 1.8;
      if (/blocked/.test(t)) return 2.5;
      if (/punt|kickoff|extra point|timeout|penalty|no play|kneel/.test(t)) return 0.1;
      if (yds >= 10) return Math.min(3.5, 0.6 + yds / 15);
      return 0.3;
    }
    case "baseball": {
      if (/grand slam/.test(t)) return 6;
      if (/homer|home run/.test(t)) return 4 + Math.min(1.5, ((t.match(/scores/g)?.length ?? 0)) * 0.5);
      const runs = (t.match(/scores/g)?.length ?? 0) * 0.5;
      if (/triple(?! play)/.test(t)) return 2.5 + runs;
      if (/triple play/.test(t)) return 4;
      if (/double play/.test(t)) return 1.5;
      if (/doubled|double to|ground-rule double/.test(t)) return 1.6 + runs;
      if (/singled|single to/.test(t)) return 0.9 + runs;
      if (/struck out|strikes out/.test(t)) return 0.8;
      if (/sacrifice|sac fly/.test(t)) return 0.6 + runs;
      if (/walked|hit by pitch/.test(t)) return 0.3 + runs;
      return runs || 0.1;
    }
    case "hockey": {
      if (/penalty shot/.test(t)) return 2;
      if (/\bgoal\b/.test(t) && (input.isScoring ?? true) && !/no goal/.test(t)) return /short[- ]handed/.test(t) ? 5.5 : 4.5;
      if (/fight/.test(t)) return 1;
      if (/save/.test(t)) return 0.3;
      if (/block|hit\b|takeaway/.test(t)) return 0.4;
      return 0.1;
    }
    case "soccer": {
      if (/own goal/.test(t)) return 2;
      if (/goal/.test(t) && input.isScoring !== false) return 5;
      if (/penalty.*saved|saves the penalty/.test(t)) return 4;
      if (/red card/.test(t)) return 2;
      if (/save/.test(t)) return 0.8;
      if (/yellow card/.test(t)) return 0.5;
      return 0.1;
    }
    case "ufc": {
      if (/knockout|\btko\b|\bko\b|submission/.test(t)) return 8;
      if (/knockdown/.test(t)) return 4;
      if (/decision/.test(t)) return 3;
      if (/takedown/.test(t)) return 1.5;
      if (/significant|strike/.test(t)) return 0.3;
      return 0.1;
    }
  }
}

function clockSeconds(clock = "") {
  const m = clock.match(/^(\d+):(\d+)/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const s = Number.parseFloat(clock);
  return Number.isFinite(s) ? s : null;
}

/** True during the final stretch of a close game. */
export function isClutch(sport: SportKey, period: number, clock: string | undefined, marginBefore: number) {
  const secs = clockSeconds(clock);
  const m = Math.abs(marginBefore);
  switch (sportFamily(sport)) {
    case "basketball": {
      const last = sport === "ncaam" ? 2 : 4;
      return period >= last && (secs == null || secs <= 300) && m <= 6;
    }
    case "football": return period >= 4 && (secs == null || secs <= 300) && m <= 8;
    case "hockey": return period >= 3 && (secs == null || secs <= 300) && m <= 1;
    case "baseball": return period >= 8 && m <= 2;
    case "soccer": return period >= 2 && m <= 1;
    case "ufc": return false;
  }
}

const STAKES_MULT = [1, 1.12, 1.22, 1.35] as const;

export function computePlayScore(input: PlayScoreInput): PlayScoreResult {
  const tags: string[] = [];
  const base = basePlayValue(input.sport, input);
  let prevHome = input.prevHome;
  let prevAway = input.prevAway;
  if (prevHome == null || prevAway == null) {
    prevHome = input.homeScore;
    prevAway = input.awayScore;
  }
  const marginBefore = prevHome - prevAway;
  const marginAfter = input.homeScore - input.awayScore;
  let bonus = 0;
  if (base >= 0.8 && isClutch(input.sport, input.period, input.clock, marginBefore)) {
    bonus += 1;
    tags.push("clutch");
    if (Math.sign(marginBefore) !== Math.sign(marginAfter) && marginAfter !== 0) {
      bonus += 1;
      tags.push("lead change");
    } else if (marginAfter === 0 && marginBefore !== 0) {
      bonus += 0.7;
      tags.push("ties it");
    }
    const secs = clockSeconds(input.clock);
    if (sportFamily(input.sport) === "basketball" && secs != null && secs <= 24) bonus += 0.5;
  }
  if (input.gameWinner) {
    bonus += 1.5;
    tags.push("game-winner");
  }
  if (input.wpSwing != null && input.wpSwing > 0.04) {
    bonus += Math.min(3, input.wpSwing * 8);
    if (input.wpSwing >= 0.15) tags.push("swing");
  }
  const stakes = input.stakes ?? { level: 0 };
  let mult: number = STAKES_MULT[stakes.level];
  if (stakes.elimination && stakes.level > 0) mult += 0.08;
  if (stakes.level > 0) tags.push("playoffs");
  const score = Math.max(0, Math.min(10, (base + bonus) * mult));
  return { score: Math.round(score * 10) / 10, tags };
}

/** Postseason weight from a feed note like "NBA Finals - Game 7". */
export function stakesFromNote(note: string, postseason: boolean): PlayStakes {
  if (!postseason) return { level: 0, label: "" };
  const n = note.toLowerCase();
  const elimination = /game 7|game 5 .*best-of-5|elimination|winner take/.test(n);
  let level: PlayStakes["level"] = 1;
  if (/(nba|stanley cup|wnba) finals?|world series|super bowl|national championship|cfp national|mls cup|^finals/.test(n)) level = 3;
  else if (/conference finals|east finals|west finals|alcs|nlcs|championship series|afc championship|nfc championship|final four|semifinal/.test(n)) level = 2;
  return { level, elimination, label: note || "Playoffs" };
}

export function playScoreTone(score: number) {
  if (score >= 8) return "border-primary bg-primary text-primary-foreground";
  if (score >= 6) return "border-primary/60 bg-primary/20 text-primary";
  if (score >= 4) return "border-primary/35 bg-primary/10 text-primary";
  return "border-border bg-surface-2 text-muted-foreground";
}

/**
 * Fight Score: UFC has no play-by-play, so a whole fight is graded on the
 * same 0–10 scale. Wins drive the grade; finishes beat decisions, faster
 * finishes beat later ones, and title / five-round fights carry more weight.
 */
export type FightScoreInput = {
  result: "W" | "L" | "D" | "-";
  method: string;
  round: number | null;
  time: string;
  scheduledRounds: number | null;
  title: boolean;
  /** Fight stats for this fighter and the opponent, when the feed has them. */
  me?: { kd: number; sigLanded: number; tdLanded: number } | null;
  opp?: { kd: number; sigLanded: number; tdLanded: number } | null;
};

export function fightMethod(method: string): "ko" | "sub" | "dec" | "split" | "other" {
  const m = method.toLowerCase();
  if (/ko|tko|knock/.test(m)) return "ko";
  if (/sub/.test(m)) return "sub";
  if (/split|majority/.test(m)) return "split";
  if (/dec/.test(m)) return "dec";
  return "other";
}

export function computeFightScore(input: FightScoreInput): PlayScoreResult {
  const tags: string[] = [];
  if (input.result === "-") return { score: 0, tags };
  const kind = fightMethod(input.method);
  if (input.result !== "W") {
    const s = input.result === "D" ? 1.5 : 0.5 + (input.title ? 0.5 : 0);
    return { score: Math.round(s * 10) / 10, tags: input.title ? ["title fight"] : [] };
  }
  let v = kind === "ko" ? 5.6 : kind === "sub" ? 5.2 : kind === "dec" ? 3.4 : kind === "split" ? 2.8 : 2.5;
  if (kind === "ko" || kind === "sub") {
    tags.push(kind === "ko" ? "ko" : "submission");
    const rounds = input.scheduledRounds ?? 3;
    const [mm, ss] = input.time.split(":").map(Number);
    const inRound = Number.isFinite(mm) ? (mm! * 60 + (ss ?? 0)) : 150;
    const elapsed = Math.max(0, ((input.round ?? 1) - 1) * 300 + inRound);
    v += 2.2 * Math.max(0, 1 - elapsed / (rounds * 300));
    if (input.round === 1 && inRound <= 60) tags.push("first-minute finish");
    else if (input.round === 1) tags.push("first-round finish");
  }
  if (input.me && input.opp) {
    const sigDiff = input.me.sigLanded - input.opp.sigLanded;
    if (input.opp.kd > 0) { v += 1.1; tags.push("comeback"); }
    if (input.me.kd >= 2) { v += 0.5; tags.push(`${input.me.kd} knockdowns`); }
    else if (input.me.kd === 1 && kind !== "ko") v += 0.3;
    if (sigDiff >= 40) { v += 0.6; tags.push("dominant"); }
    else if (sigDiff >= 20) v += 0.3;
    if (input.me.tdLanded >= 4) { v += 0.3; tags.push(`${input.me.tdLanded} takedowns`); }
    if ((kind === "dec" || kind === "split") && input.me.sigLanded + input.opp.sigLanded >= 200) { v += 0.7; tags.push("war"); }
  }
  if (input.title) { v += 1.8; tags.push("title fight"); }
  else if ((input.scheduledRounds ?? 3) >= 5) { v += 0.6; tags.push("main event"); }
  return { score: Math.round(Math.min(10, v) * 10) / 10, tags };
}
