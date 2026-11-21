/**
 * Read a player's status straight from a news headline (pure, tested in tests/injury-news.test.ts).
 *
 * ESPN's official injury report often trails the news by a long while ("ruled out" posts minutes
 * after a team announces it; the report can take much longer). A clear headline about ONE player
 * sets his status right away; the official report takes over again once it has newer information.
 *
 * Deliberately strict: only unmistakable wording counts, and anything negated ("not ruled out",
 * "avoids IR", "won't miss") or vague ("out of practice", "breaks out") is ignored.
 */

export type NewsStatus = "Out" | "IR" | "Doubtful" | "Questionable" | "";

const NEGATED = /\b(not|n't|never|avoid(?:s|ed)?|escape(?:s|d)?|dodge(?:s|d)?|won't need|no longer)\b[^.;:!?]{0,24}\b(ruled out|miss(?:es|ing)?|out|ir|injured reserve|doubtful|questionable)\b/i;
const IR = /\b(placed on|moved to|lands? on|landed on|goes on|going on|heads? to|headed to|sent to|to)\s+(the\s+)?(injured reserve|ir)\b|\bseason[- ]ending\b|\bout for the (rest of the )?season\b/i;
const OUT = /\bruled out\b|\b(will not|won't|will miss|to miss|is set to miss|expected to miss|out)\s+(play|suit up|dress|sunday|monday|thursday|saturday|week \d+|vs\.?|against|this week|tonight|the game)\b|\bis out (for|vs\.?|against|this|indefinitely)\b|\bdeclared inactive\b|\binactive (for|vs\.?|against|sunday|monday|thursday)\b|\bout indefinitely\b/i;
const DOUBTFUL = /\b(listed|is|as|now)\s+doubtful\b|\bdoubtful (for|vs\.?|against|to play|sunday|monday|thursday)\b/i;
const QUESTIONABLE = /\b(listed|is|as|now)\s+questionable\b|\bquestionable (for|vs\.?|against|to play|sunday|monday|thursday)\b/i;
const CLEARED = /\b(will play|cleared to play|activat(?:e|es|ed)\b[^.;]{0,30}\b(from|off)( the)? (injured reserve|ir|pup)|removed from( the)? injury report|off( the)? injury report|no injury designation|good to go)\b/i;

/** The status a headline announces, or null when it doesn't clearly announce one. */
export function statusFromHeadline(text: string): NewsStatus | null {
  const t = ` ${text.replace(/\s+/g, " ").trim()} `;
  if (!t.trim()) return null;
  if (NEGATED.test(t)) return null;
  if (IR.test(t)) return "IR";
  if (OUT.test(t)) return "Out";
  if (DOUBTFUL.test(t)) return "Doubtful";
  if (QUESTIONABLE.test(t)) return "Questionable";
  if (CLEARED.test(t)) return "";
  return null;
}

/**
 * Should a news-read status replace what the player has now?
 * Worse news always applies; "cleared" only lifts game-status tags (Q/D/Out), and only lifts IR
 * when the headline says activated from IR; a headline never downgrades IR to Q/D.
 */
export function newsStatusApplies(current: string, next: NewsStatus, text: string): boolean {
  const cur = (current ?? "").trim().toLowerCase();
  const norm = (v: string) => v.toLowerCase().replace(/^o$/, "out").replace(/^q$/, "questionable").replace(/^d$/, "doubtful").replace(/^injured reserve$/, "ir");
  if (norm(next) === norm(cur)) return false;
  if (next === "") {
    if (/^(ir|injured reserve|pup)$/.test(cur)) return /\bactivat/i.test(text);
    return /^(q|questionable|d|doubtful|o|out)$/.test(cur);
  }
  if (/^(ir|injured reserve)$/.test(cur) && (next === "Questionable" || next === "Doubtful")) return false;
  return true;
}
