/**
 * The scoring banner on play cards: what scored, in words a fan would shout
 * ("Touchdown", "Power-play goal", "Grand slam"), and how many points.
 * Basketball is left out on purpose — a banner on every basket would bury the
 * plays that matter. Extra points stay plain too (the touchdown already got it).
 * Football has three levels: touchdowns get the full gold banner (louder the
 * longer the play), field goals and two-point tries a slim strip, and
 * takeaways a red banner of their own (turnoverBanner).
 */
import { playBody } from "./football-play";
import { isBaseball, isHoops, type SportKey } from "./sports-config";

export interface BannerPlay {
  isScoring: boolean;
  text: string;
  playType: string;
  scoreValue?: number | null | undefined;
  isTurnover?: boolean | undefined;
}

export interface ScoreBanner {
  label: string;
  /** Points / runs the play put up, when known. */
  points: number | null;
  /**
   * How loud the banner is. "major" is the full gold banner (touchdowns, goals,
   * runs); "minor" is a slim strip for the smaller football scores (field goal,
   * two-point try) so they never read like a touchdown.
   */
  tone: "major" | "minor";
  /** Football touchdowns only: 1 short, 2 long (20+ yds or any return), 3 huge (40+ yds). */
  size: 1 | 2 | 3;
  /** Football touchdowns only: how long the scoring play was, when the feed says. */
  yards: number | null;
}

/** The red banner on a football takeaway. */
export interface TurnoverBanner {
  label: "Interception" | "Fumble lost";
  /** Who came up with the ball, when the feed names him. */
  by: string;
}

const FOOTBALL = new Set<SportKey>(["nfl", "ncaaf"]);
const PLAIN = { size: 1, yards: null } as const;

/** Yards covered by a football scoring play, when the feed says ("13 Yd pass", "for 13 yards"). */
export function touchdownYards(text: string): number | null {
  // Only the part before the try: "... TOUCHDOWN. extra point is GOOD" must not lend its numbers.
  // and nothing after the word TOUCHDOWN (a flag "enforced for 15 yards") either.
  const beforeTry = text.split(/\b(?:extra point|point after|two[- ]point)\b/i)[0] ?? text;
  const beforeCall = beforeTry.split(/touchdown/i)[0] ?? "";
  const main = /\d\s*(?:yd|yards?)\b/i.test(beforeCall) ? beforeCall : beforeTry;
  const found = main.match(/\b(\d{1,3})\s*Yd\b/i)?.[1] ?? [...main.matchAll(/for (\d{1,3}) yards?/gi)].at(-1)?.[1];
  const n = found ? Number(found) : NaN;
  return Number.isFinite(n) && n > 0 && n <= 109 ? n : null;
}

function touchdown(play: BannerPlay, points: number): ScoreBanner {
  const yards = touchdownYards(play.text);
  const isReturn = /return|intercept|fumble recovery|blocked/i.test(`${play.playType} ${play.text.split(/touchdown/i)[0] ?? ""}`);
  const size = yards !== null && yards >= 40 ? 3 : (yards !== null && yards >= 20) || isReturn ? 2 : 1;
  return { label: "Touchdown", points, tone: "major", size, yards };
}

/**
 * A football takeaway gets its own red banner so it never looks like an
 * ordinary snap. Only a play the feed still counts as a turnover qualifies: a
 * pick wiped out by a flag or a review has neither the flag nor the play type.
 * A return touchdown keeps the touchdown banner instead.
 */
export function turnoverBanner(sport: SportKey, play: BannerPlay): TurnoverBanner | null {
  if (!FOOTBALL.has(sport)) return null;
  // Named from the final ruling with formation notes out: "(Punt formation)" on a fake is not a punt.
  const words = `${play.playType} ${playBody(play.text)}`;
  if (/touchdown|no play|nullified/i.test(words)) return null;
  const picked = /intercept/i.test(words) && (play.isTurnover === true || /intercept/i.test(play.playType));
  if (picked) {
    const by = play.text.match(/(?:INTERCEPTED|Intercepted|intercepted) by ([A-Z][A-Za-z.'’\-]+(?:\s[A-Z][A-Za-z.'’\-]+)?)/)?.[1] ?? "";
    return { label: "Interception", by };
  }
  if (play.isTurnover === true && /fumble/i.test(words) && !/punt|kickoff|kicks? off/i.test(words)) {
    const by = play.text.match(/(?:RECOVERED|Recovered|recovered) by ([A-Z]{2,4}-[A-Z][A-Za-z.'’\-]+|[A-Z][A-Za-z.'’\-]+(?:\s[A-Z][A-Za-z.'’\-]+)?)/)?.[1] ?? "";
    return { label: "Fumble lost", by };
  }
  return null;
}

export function scoreBanner(sport: SportKey, play: BannerPlay): ScoreBanner | null {
  if (!play.isScoring || isHoops(sport) || sport === "ufc") return null;
  const words = `${play.playType} ${FOOTBALL.has(sport) ? playBody(play.text) : play.text}`.toLowerCase();
  const sv = typeof play.scoreValue === "number" && play.scoreValue > 0 ? play.scoreValue : null;

  if (FOOTBALL.has(sport)) {
    if (/touchdown|\btd\b/.test(words)) return touchdown(play, sv ?? 6);
    if (/two[- ]point|2[- ]?pt/.test(words)) return { label: "2-pt conversion", points: 2, tone: "minor", ...PLAIN };
    if (/\bsafety\b/.test(words)) return { label: "Safety", points: 2, tone: "major", ...PLAIN };
    if (/field goal/.test(words)) return { label: "Field goal", points: 3, tone: "minor", ...PLAIN };
    if (/extra point|\bpat\b|\bkick\)?$/.test(words)) return null;
    if (sv && sv >= 6) return touchdown(play, sv);
    return sv ? { label: "Score", points: sv, tone: "minor", ...PLAIN } : null;
  }

  if (sport === "nhl") {
    if (/shootout/.test(words)) return null;
    if (/power play|power-play|\bppg\b/.test(words)) return { label: "Power-play goal", points: null, tone: "major", ...PLAIN };
    if (/short handed|shorthanded|short-handed|\bshg\b/.test(words)) return { label: "Shorthanded goal", points: null, tone: "major", ...PLAIN };
    if (/empty net|empty-net/.test(words)) return { label: "Empty-net goal", points: null, tone: "major", ...PLAIN };
    return { label: "Goal", points: null, tone: "major", ...PLAIN };
  }

  if (sport === "soccer") {
    if (/own goal/.test(words)) return { label: "Own goal", points: null, tone: "major", ...PLAIN };
    // "from the centre of the penalty area" is where the shot came from, not a penalty kick.
    if (/converts the penalty|penalty (?:kick|goal|scored)|from the penalty spot|\(penalty\)|penalty - scored/.test(words)) return { label: "Penalty goal", points: null, tone: "major", ...PLAIN };
    return { label: "Goal", points: null, tone: "major", ...PLAIN };
  }

  if (isBaseball(sport)) {
    const runs = sv ?? Math.max(1, (play.text.match(/\bscores?\b/gi) ?? []).length + (/homers?|home run|grand slam/i.test(play.text) ? 1 : 0));
    if (/grand slam/.test(words)) return { label: "Grand slam", points: 4, tone: "major", ...PLAIN };
    if (/homers?|home run/.test(words)) return { label: runs > 1 ? `${runs}-run homer` : "Solo homer", points: runs, tone: "major", ...PLAIN };
    return { label: runs > 1 ? `${runs} runs score` : "Run scores", points: runs, tone: "major", ...PLAIN };
  }

  return { label: "Score", points: sv, tone: "major", ...PLAIN };
}

/**
 * The line under a football touchdown banner: what the play was ("12-yd TD
 * pass", "4-yd TD run", "Interception return TD"), so the card isn't just
 * "Touchdown" twice.
 */
export function touchdownHeadline(play: Pick<BannerPlay, "text" | "playType">) {
  const all = `${play.playType} ${playBody(play.text)}`;
  const yards = touchdownYards(play.text);
  const lead = yards ? `${yards}-yd ` : "";
  if (/interception return|intercept/i.test(all)) return `${lead}interception return TD`;
  if (/fumble return|fumble recovery/i.test(all)) return `${lead}fumble return TD`;
  if (/punt return/i.test(all)) return `${lead}punt return TD`;
  if (/kickoff return/i.test(all)) return `${lead}kickoff return TD`;
  if (/kickoff|kicks? off|\bkicks \d+ yards/i.test(all)) return `${lead}kickoff return TD`;
  if (/\bpunts?\b/i.test(all)) return `${lead}punt return TD`;
  if (/blocked/i.test(all)) return `${lead}blocked kick TD`;
  if (/pass|reception|complete/i.test(all)) return `${lead}TD pass`;
  if (/rush|run|up the middle|left end|right end|guard|tackle|scramble|sneak/i.test(all)) return `${lead}TD run`;
  return yards ? `${yards}-yd touchdown` : "Touchdown";
}
