/**
 * The gold scoring banner on play cards: what scored, in words a fan would
 * shout ("Touchdown", "Power-play goal", "Grand slam"), and how many points.
 * Basketball is left out on purpose — a banner on every basket would bury the
 * plays that matter. Extra points stay plain too (the touchdown already got it).
 */
import { isBaseball, isHoops, type SportKey } from "./sports-config";

export interface BannerPlay {
  isScoring: boolean;
  text: string;
  playType: string;
  scoreValue?: number | null | undefined;
}

export interface ScoreBanner {
  label: string;
  /** Points / runs the play put up, when known. */
  points: number | null;
}

const FOOTBALL = new Set<SportKey>(["nfl", "ncaaf"]);

export function scoreBanner(sport: SportKey, play: BannerPlay): ScoreBanner | null {
  if (!play.isScoring || isHoops(sport) || sport === "ufc") return null;
  const words = `${play.playType} ${play.text}`.toLowerCase();
  const sv = typeof play.scoreValue === "number" && play.scoreValue > 0 ? play.scoreValue : null;

  if (FOOTBALL.has(sport)) {
    if (/touchdown|\btd\b/.test(words)) return { label: "Touchdown", points: sv ?? 6 };
    if (/two[- ]point|2[- ]?pt/.test(words)) return { label: "2-pt conversion", points: 2 };
    if (/\bsafety\b/.test(words)) return { label: "Safety", points: 2 };
    if (/field goal/.test(words)) return { label: "Field goal", points: 3 };
    if (/extra point|\bpat\b|\bkick\)?$/.test(words)) return null;
    if (sv && sv >= 6) return { label: "Touchdown", points: sv };
    return sv ? { label: "Score", points: sv } : null;
  }

  if (sport === "nhl") {
    if (/shootout/.test(words)) return null;
    if (/power play|power-play|\bppg\b/.test(words)) return { label: "Power-play goal", points: null };
    if (/short handed|shorthanded|short-handed|\bshg\b/.test(words)) return { label: "Shorthanded goal", points: null };
    if (/empty net|empty-net/.test(words)) return { label: "Empty-net goal", points: null };
    return { label: "Goal", points: null };
  }

  if (sport === "soccer") {
    if (/own goal/.test(words)) return { label: "Own goal", points: null };
    if (/penalty/.test(words)) return { label: "Penalty goal", points: null };
    return { label: "Goal", points: null };
  }

  if (isBaseball(sport)) {
    const runs = sv ?? Math.max(1, (play.text.match(/\bscores?\b/gi) ?? []).length + (/homers?|home run|grand slam/i.test(play.text) ? 1 : 0));
    if (/grand slam/.test(words)) return { label: "Grand slam", points: 4 };
    if (/homers?|home run/.test(words)) return { label: runs > 1 ? `${runs}-run homer` : "Solo homer", points: runs };
    return { label: runs > 1 ? `${runs} runs score` : "Run scores", points: runs };
  }

  return { label: "Score", points: sv };
}

/**
 * The line under a football touchdown banner: what the play was ("12-yd TD
 * pass", "4-yd TD run", "Interception return TD"), so the card isn't just
 * "Touchdown" twice.
 */
export function touchdownHeadline(play: Pick<BannerPlay, "text" | "playType">) {
  const all = `${play.playType} ${play.text}`;
  const yards = play.text.match(/\b(\d{1,3})\s*Yd\b/i)?.[1] ?? play.text.match(/for (\d{1,3}) yards?/i)?.[1] ?? null;
  const lead = yards ? `${yards}-yd ` : "";
  if (/interception return|intercept/i.test(all)) return `${lead}interception return TD`;
  if (/fumble return|fumble recovery/i.test(all)) return `${lead}fumble return TD`;
  if (/punt return/i.test(all)) return `${lead}punt return TD`;
  if (/kickoff return/i.test(all)) return `${lead}kickoff return TD`;
  if (/blocked/i.test(all)) return `${lead}blocked kick TD`;
  if (/pass|reception|complete/i.test(all)) return `${lead}TD pass`;
  if (/rush|run|up the middle|left end|right end|guard|tackle|scramble|sneak/i.test(all)) return `${lead}TD run`;
  return yards ? `${yards}-yd touchdown` : "Touchdown";
}
