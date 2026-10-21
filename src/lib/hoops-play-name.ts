/**
 * Specific, broadcast-style names for basketball plays, read only from the
 * feed's own play text and shot fields ("26' step-back three", "Putback
 * layup", "Missed dunk"). Distance leads whenever the feed reports it.
 */

export interface HoopsPlayInput {
  text: string;
  playType?: string;
  shootingPlay?: boolean;
  shotMade?: boolean | null;
  shotDistance?: number | null;
  scoreValue?: number | null;
  groupedCount?: number;
  groupedMade?: number;
}

const STYLES: Array<[RegExp, string]> = [
  [/alley[- ]?oop/i, "alley-oop"],
  [/putback|put back/i, "putback"],
  [/tip[- ]?(?:in|shot|dunk|layup)?\b/i, "tip-in"],
  [/reverse/i, "reverse"],
  [/driving|drive/i, "driving"],
  [/cutting/i, "cutting"],
  [/running/i, "running"],
  [/step[- ]?back/i, "step-back"],
  [/fade[- ]?away/i, "fadeaway"],
  [/pull[- ]?up/i, "pull-up"],
  [/turnaround/i, "turnaround"],
  [/float(?:ing|er)/i, "floater"],
  [/finger roll/i, "finger roll"],
  [/hook/i, "hook"],
];

function shotStyle(text: string) {
  return STYLES.find(([re]) => re.test(text))?.[1] ?? "";
}

function feetFrom(play: HoopsPlayInput) {
  if (play.shotDistance != null && play.shotDistance > 0) return play.shotDistance;
  const m = play.text.match(/(\d{1,2})-(?:foot|ft)\b/i);
  return m ? Number(m[1]) : null;
}

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

/** The shot or play name, or "" when the text gives nothing specific. */
export function hoopsPlayName(play: HoopsPlayInput): string {
  const text = `${play.playType ?? ""} ${play.text}`;
  const lower = text.toLowerCase();

  if (/free throw/i.test(text)) {
    if (play.groupedCount && play.groupedCount > 1) return `${play.groupedMade ?? 0}/${play.groupedCount} free throws`;
    const technical = /technical/i.test(text) ? "technical " : /flagrant/i.test(text) ? "flagrant " : "";
    const made = play.shotMade ?? /makes/i.test(text);
    return made ? cap(`${technical}free throw`) : `Missed ${technical}free throw`;
  }

  const shooting = play.shootingPlay ?? /\b(makes|misses)\b/i.test(text);
  if (shooting) {
    const made = play.shotMade ?? /\bmakes\b/i.test(text);
    const feet = feetFrom(play);
    const three = play.scoreValue === 3 || /three point|3-pt|\b3pt\b/i.test(text);
    const style = shotStyle(text);
    let name: string;
    if (/dunk/i.test(lower)) name = `${style && style !== "driving" ? `${style} ` : ""}dunk`;
    else if (/layup|lay-up|finger roll/i.test(lower)) name = style === "finger roll" ? "finger roll" : `${style ? `${style} ` : ""}layup`;
    else if (style === "tip-in") name = "tip-in";
    else if (style === "hook") name = `${feet ? `${feet}' ` : ""}${/turnaround/i.test(text) ? "turnaround " : ""}hook`;
    else if (style === "floater") name = `${feet ? `${feet}' ` : ""}floater`;
    else if (three) name = `${feet ? `${feet}' ` : ""}${style ? `${style} ` : ""}three`;
    else if (style) name = `${feet ? `${feet}' ` : ""}${style} jumper`;
    else name = `${feet ? `${feet}' ` : ""}${/jump/i.test(lower) ? "jumper" : "two"}`;
    return made ? cap(name) : `Missed ${name}`;
  }

  if (/offensive rebound/i.test(text)) return "Offensive rebound";
  if (/defensive rebound/i.test(text)) return "Defensive rebound";
  if (/team rebound/i.test(text)) return "Team rebound";
  if (/blocks?\b/i.test(text)) return "Block";
  if (/steal/i.test(text)) return "Steal";
  const turnover = text.match(/\b(bad pass|lost ball|traveling|travel|double dribble|out of bounds|shot clock|offensive goaltending|3[- ]second|back court|palming|kicked ball)\b/i)?.[1];
  if (turnover) return `${cap(turnover.toLowerCase() === "travel" ? "traveling" : turnover.toLowerCase())} turnover`;
  if (/offensive charge|charge\b/i.test(text)) return "Charge";
  const foul = text.match(/\b(shooting|personal|loose ball|offensive|technical|flagrant(?: [12])?|clear path|away from play|take) foul\b/i)?.[1];
  if (foul) return `${cap(foul.toLowerCase())} foul`;
  if (/turnover/i.test(text)) return "Turnover";
  if (/jump ball/i.test(text)) return "Jump ball";
  if (/timeout/i.test(text)) return "Timeout";
  if (/goaltending/i.test(text)) return "Goaltending";
  if (/kicked ball/i.test(text)) return "Kicked ball";
  return "";
}

/** "Tyrese Maxey" -> "T. Maxey"; keeps suffixes like Jr. on the surname. */
export function shortName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return name.trim();
  const suffix = /^(jr\.?|sr\.?|ii|iii|iv)$/i.test(parts.at(-1)!) ? ` ${parts.pop()}` : "";
  const first = parts.shift()!;
  return `${first[0]}. ${parts.join(" ")}${suffix}`;
}
