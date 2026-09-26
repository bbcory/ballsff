import type { SportKey } from "./sports-config";

export interface HighlightablePlay {
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
}

/** The moments worth keeping once a game is finished, per league. */
const PATTERNS: Record<string, RegExp> = {
  mlb: /(home run|grand slam|homers|triple|double play|ejected|bases-clearing|walk-?off)/i,
  nba: /(dunk|3-pt|three point|blocks|steal|alley|and-one|buzzer)/i,
  nhl: /(goal|penalty shot|fight|shootout|power play|save.*breakaway)/i,
  nfl: /(touchdown|field goal|sack|intercept|fumble|safety|two-point|4th down)/i,
  ncaaf: /(touchdown|field goal|sack|intercept|fumble|safety|two-point|4th down)/i,
  ufc: /(wins|knockout|submission|decision|tko|ko|takedown|knockdown|finish)/i,
  soccer: /(goal|penalty|red card|yellow card|save|substitution|offside|var|shootout|extra time)/i,
};

/** True when a play is a keeper for the post-game highlight list. */
export function isHighlight(sport: SportKey, play: HighlightablePlay) {
  if (play.isScoring || play.isTurnover) return true;
  const re = PATTERNS[sport];
  if (!re) return false;
  return re.test(play.text) || re.test(play.playType);
}

/** Top moments, newest first, capped so the list stays skimmable. */
export function topPlays<T extends HighlightablePlay>(sport: SportKey, plays: T[], limit = 20): T[] {
  return plays.filter((p) => isHighlight(sport, p)).slice(0, limit);
}
