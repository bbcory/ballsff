/**
 * The small label and color on every play card in Scores, for every sport (Dec 13, 2026 audit).
 * Pure, so each rule is tested (tests/play-label.test.ts); play-row.tsx only maps the result to an
 * icon and classes. Football goes through football-play.ts and special-teams.ts.
 *
 * What the audit found in the old version, all fixed here:
 *  - football: any play with a flag was "Penalty" (even a declined one after a long gain); a
 *    lost fumble on a run was a green "Rush"; an aborted snap the offense recovered was a red
 *    "Turnover"; kneel-downs and spikes were "Rush"/"Incomplete"; two-point tries and safeties
 *    had no name; fakes were named for the formation.
 *  - baseball: "grounds into double play" was a "Hit" (the word double); anyone named Walker
 *    drew a "Walk"; a stolen base was a red "Turnover" (the word steal).
 *  - basketball: every foul and violation was labeled "Penalty"; a blocking foul was a "Block".
 *  - hockey: a blocked or missed shot was a plain "Shot"; names containing "hit" drew a "Hit".
 *  - soccer: a goal whose text mentions the penalty area could be a "Penalty goal".
 */
import { readFootballPlay } from "./football-play";
import { specialTeamsPlay } from "./special-teams";
import { isBaseball, isHoops, type SportKey } from "./sports-config";

export type CueTone = "score" | "turnover" | "positive" | "warning" | "neutral";
export type CueIcon = "trophy" | "shield" | "arrow" | "alert" | "dot" | "feet" | "goal" | "crosshair" | "hand" | "zap";
/** `label`/`icon` null = the tone's default. */
export interface PlayLabel { tone: CueTone; label: string | null; icon: CueIcon | null }

export interface LabelPlay {
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  scoreValue?: number | null | undefined;
  shootingPlay?: boolean | undefined;
  shotMade?: boolean | null | undefined;
}

const L = (tone: CueTone, label: string | null = null, icon: CueIcon | null = null): PlayLabel => ({ tone, label, icon });

function football(play: LabelPlay): PlayLabel | null {
  const kick = specialTeamsPlay(play.playType, play.text);
  if (kick) {
    const tone: CueTone = /touchdown|^Good$/i.test(kick.outcome) ? "score" : /blocked|fumble|muffed|no good/i.test(kick.outcome) ? "turnover" : "neutral";
    return L(tone, kick.kind, kick.kind === "Kickoff" || kick.kind === "Punt" ? "feet" : "goal");
  }
  const read = readFootballPlay(play);
  // The feed marks the play a turnover with no pick or fumble in it: the offense failed on fourth down.
  if (play.isTurnover && (read.kind === "Incomplete" || read.kind === "Pass" || read.kind === "Rush" || read.kind === "Sack")) return L("turnover", "Turnover on downs", "shield");
  const named = (label: PlayLabel): PlayLabel => (read.trick && label.label !== "Penalty" ? { ...label, label: read.trick } : label);
  switch (read.kind) {
    case "Penalty": return L("warning", "Penalty", "alert");
    case "Touchdown": return named(L("score", "Touchdown", "trophy"));
    case "Safety": return L("score", "Safety", "trophy");
    case "2-pt try": return L(read.tryGood ? "score" : read.tryGood === false ? "neutral" : "neutral", "2-pt try", "goal");
    case "Interception": return named(L("turnover", "Interception", "shield"));
    case "Fumble": return named(read.lost ? L("turnover", "Fumble lost", "shield") : L("warning", "Fumble", "alert"));
    case "Sack": return named(L("turnover", "Sack", "shield"));
    case "Spike": return L("neutral", "Spike", "dot");
    case "Kneel": return L("neutral", "Kneel", "dot");
    case "Incomplete": return named(L("neutral", "Incomplete", "dot"));
    case "Pass": return named(L("positive", "Pass", "arrow"));
    case "Rush": return named(L("positive", "Rush", "feet"));
    default: return null;
  }
}

function soccer(play: LabelPlay, words: string): PlayLabel | null {
  if (play.isScoring) {
    const label = /own goal/.test(words) ? "Own goal"
      : /converts the penalty|penalty (?:kick|goal|scored)|from the penalty spot|\(penalty\)|penalty - scored/.test(words) ? "Penalty goal"
      : /header/.test(words) ? "Header goal" : "Goal";
    return L("score", label, "goal");
  }
  if (/second yellow/.test(words)) return L("turnover", "Second yellow", "alert");
  if (/red card/.test(words)) return L("turnover", "Red card", "alert");
  if (/yellow card|booking/.test(words)) return L("warning", "Yellow card", "alert");
  if (/\bvar\b|video assistant/.test(words)) return L("neutral", "VAR check", "crosshair");
  if (/penalty/.test(words) && /(saved|missed|miss|wide|over the bar|hits the)/.test(words)) return L("turnover", "Penalty missed", "hand");
  if (/penalty (conceded|awarded)|wins a penalty/.test(words)) return L("warning", "Penalty", "alert");
  if (/substitut/.test(words)) return L("neutral", "Substitution", "arrow");
  if (/attempt saved|is saved|\bsaves?\b/.test(words)) return L("positive", "Shot saved", "hand");
  if (/attempt blocked|is blocked/.test(words)) return L("neutral", "Shot blocked", "shield");
  if (/hits the (bar|post|crossbar)|woodwork/.test(words)) return L("warning", "Off the woodwork", "crosshair");
  if (/attempt missed|misses|is (just )?(too high|wide)|high and wide/.test(words)) return L("neutral", "Shot off target", "crosshair");
  if (/offside/.test(words)) return L("warning", "Offside", "alert");
  if (/\bcorner\b/.test(words)) return L("neutral", "Corner", "dot");
  if (/hand ball|handball/.test(words)) return L("warning", "Handball", "alert");
  if (/\bfoul\b/.test(words)) return L("warning", "Foul", "alert");
  if (/half ends|first half ends|second half ends|match ends|full time|halftime/.test(words)) return L("neutral", /match ends|full time|second half ends/.test(words) ? "Full time" : "Half time", "dot");
  return null;
}

function hoops(play: LabelPlay, words: string): PlayLabel | null {
  if (play.isScoring) return L("score", play.scoreValue === 3 ? "3-pointer" : "Made shot", "crosshair");
  if (play.shootingPlay) return play.shotMade ? L("positive", play.scoreValue === 3 ? "3-pointer" : "Made shot", "crosshair") : L("neutral", "Miss", "dot");
  // Fouls and violations first: a "blocking foul" is a foul, and none of these is a "Penalty".
  if (/technical/.test(words)) return L("warning", "Technical", "alert");
  if (/flagrant/.test(words)) return L("warning", "Flagrant foul", "alert");
  if (/\bfouls?\b/.test(words)) return L("warning", "Foul", "alert");
  if (/violation|traveling|travelling|double dribble|3 seconds|three seconds|goaltending|shot clock/.test(words)) return L("warning", "Violation", "alert");
  if (/\brebound/.test(words)) return L("positive", "Rebound", "hand");
  if (/\bsteals?\b/.test(words)) return L("turnover", "Steal", "shield");
  if (/\bturnover|bad pass|lost ball/.test(words)) return L("turnover", "Turnover", "shield");
  if (/\bblocks?\b|blocked/.test(words)) return L("turnover", "Block", "shield");
  if (/\bassists?\b/.test(words)) return L("positive", "Assist", "arrow");
  return null;
}

function baseball(play: LabelPlay, words: string): PlayLabel | null {
  const type = play.playType.trim().toLowerCase();
  if (play.isScoring) return /home run|homers?\b/.test(words) ? L("score", "Home run", "trophy") : L("score");
  if (/strikeout|struck out|strikes out|called out on strikes/.test(words)) return L("turnover", "Strikeout", "crosshair");
  if (/double play|triple play/.test(words)) return L("neutral", /triple play/.test(words) ? "Triple play" : "Double play", "dot");
  if (/caught stealing|picked off|pickoff/.test(words)) return L("neutral", "Out", "dot");
  if (/\bsteals\b|stolen base/.test(words)) return L("positive", "Stolen base", "zap");
  if (/hit by pitch/.test(words)) return L("positive", "On base", "zap");
  if (/\bwalk(?:s|ed)?\b|base on balls/.test(`${type} ${play.text.replace(/\b[A-Z][a-z]*alk[a-z]+\b/g, "")}`.toLowerCase())) return L("positive", "Walk", "zap");
  if (/reaches on (?:a |an )?(?:fielding |throwing )?error|\berror\b/.test(words)) return L("warning", "Error", "alert");
  if (/^(single|double|triple|home run)\b/.test(type) || /\b(singles|doubles|triples|homers)\b|ground-rule double|infield hit|bunt single/.test(words)) return L("positive", "Hit", "zap");
  if (/fielder'?s choice/.test(words)) return L("neutral", "Fielder's choice", "dot");
  if (/\b(?:flies|grounds|lines|pops|fouls|bunts) (?:out|into)\b|flyout|fly out|groundout|ground out|lineout|line out|pop ?out|forceout|force out|sacrifice|\bout at\b|\bis out\b/.test(words)) return L("neutral", "Out", "dot");
  if (/\bball\b|called strike|swinging strike|strike (?:looking|swinging)|\bfoul\b|pitch/.test(words)) return L("neutral", "Pitch", "dot");
  return null;
}

function hockey(play: LabelPlay, words: string): PlayLabel | null {
  if (play.isScoring) return L("score", "Goal", "goal");
  if (/\bpenalty\b|minor|major|misconduct/.test(words) && !/penalty shot/.test(words)) return L("warning", "Penalty", "alert");
  if (/blocked shot|shot blocked|blocked by/.test(words)) return L("neutral", "Blocked shot", "shield");
  if (/missed shot|shot missed|wide of net|over net|hit (?:the )?(?:post|crossbar)/.test(words)) return L("neutral", "Missed shot", "crosshair");
  if (/\bsaved?\b|\bsaves\b/.test(words)) return L("positive", "Save", "shield");
  if (/giveaway/.test(words)) return L("turnover", "Giveaway", "shield");
  if (/takeaway/.test(words)) return L("positive", "Takeaway", "hand");
  if (/face-?off/.test(words)) return L("neutral", "Faceoff", "dot");
  if (/\bshot\b/.test(words)) return L("neutral", "Shot", "crosshair");
  if (/\bhits?\b|credited with hit|\bhit on\b/.test(`${play.playType.toLowerCase()} ${play.text.replace(/\b[A-Z][a-z]*hit[a-z]+\b|\bWhit[a-z]*\b/g, "").toLowerCase()}`)) return L("warning", "Hit", "zap");
  return null;
}

function ufc(play: LabelPlay, words: string): PlayLabel | null {
  if (/^result/.test(play.playType.toLowerCase())) return L("score", "Result", "trophy");
  if (/knockdown/.test(words)) return L("score", "Knockdown", "zap");
  if (/submission attempt/.test(words)) return L("warning", "Sub attempt", "hand");
  if (/round (start|begin)/.test(words)) return L("neutral", "Round start", "dot");
  if (/round (end|over)/.test(words)) return L("neutral", "Round end", "dot");
  if (/reversal|sweep/.test(words)) return L("positive", "Reversal", "feet");
  if (/submission|knockout|\bko\b|\btko\b/.test(words)) return L("score", "Finish", "trophy");
  if (/takedown/.test(words)) return L("positive", "Takedown", "feet");
  if (/strike|punch|kick/.test(words)) return L("warning", "Strike", "zap");
  return null;
}

/** What a play card should be called and colored. */
export function playLabel(sport: SportKey, play: LabelPlay): PlayLabel {
  const words = `${play.playType} ${play.text}`.toLowerCase();
  const own = sport === "nfl" || sport === "ncaaf" ? football(play)
    : sport === "soccer" ? soccer(play, words)
    : isHoops(sport) ? hoops(play, words)
    : isBaseball(sport) ? baseball(play, words)
    : sport === "nhl" ? hockey(play, words)
    : sport === "ufc" ? ufc(play, words)
    : null;
  if (own) return own;
  if (play.isScoring) return L("score");
  if (play.isTurnover || /\bintercept|\bturnover/.test(words)) return L("turnover");
  if (/\bpenalty\b|\bfoul\b|violation/.test(words)) return L("warning", isHoops(sport) ? "Foul" : null);
  return L("neutral", play.playType || null);
}
