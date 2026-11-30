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
const OUT = /\bruled out\b|\b(will not|won't|will miss|to miss|is set to miss|expected to miss|out)\s+(play|suit up|dress|sunday|monday|thursday|saturday|week \d+|vs\.?|against|this week|tonight|the game)\b|\bis out (for|vs\.?|against|this|indefinitely)\b|\bdeclared inactive\b|\binactive\b|\bout indefinitely\b|\b(will not|won't) have\b|\bwill (sit|sit out|be sidelined)\b|\bsitting out\b|\bmissing (his |their )?(first |second |third |fourth |fifth |\d+(st|nd|rd|th) )?(straight |consecutive )?games?\b|\bout (sunday|monday|thursday|saturday) night\b/i;
const DOUBTFUL = /\b(listed|is|as|now)\s+doubtful\b|\bdoubtful (for|vs\.?|against|to play|sunday|monday|thursday)\b/i;
const QUESTIONABLE = /\b(listed|is|as|now)\s+questionable\b|\bquestionable (for|vs\.?|against|to play|sunday|monday|thursday)\b/i;
const CLEARED = /\b(is active|are active|will be active|active (for|vs\.?|against|tonight|sunday|monday|thursday)|will play|cleared to play|activat(?:e|es|ed)\b[^.;]{0,30}\b(from|off)( the)? (injured reserve|ir|pup)|removed from( the)? injury report|off( the)? injury report|no injury designation|good to go)\b/i;

/** The status a headline announces, or null when it doesn't clearly announce one. */
export function statusFromHeadline(text: string): NewsStatus | null {
  const t = ` ${text.replace(/\s+/g, " ").trim()} `;
  if (!t.trim()) return null;
  if (NEGATED.test(t)) return null;
  if (IR.test(t)) return "IR";
  if (OUT.test(t)) return "Out";
  if (DOUBTFUL.test(t)) return "Doubtful";
  if (QUESTIONABLE.test(t)) return "Questionable";
  if (CLEARED.test(t) || /\bactive\s*$/i.test(t)) return "";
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


const plain = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
const SUFFIX = /^(jr|sr|ii|iii|iv|v)$/;

/**
 * One player's status from a news item that may name several (Nov 29, 2026, Cory: Brock Bowers
 * and Denzel Boston were ruled inactive but still showed questionable). Inactive lists usually
 * name a handful of players ("Ladd McConkey active, Brock Bowers inactive"; "Meyers and Bowers
 * were inactive"), and a team-news summary often holds the status the headline doesn't.
 * Splits headline and summary into clauses, finds the one naming him, and reads the first
 * status from there to the end of that sentence. `only` = the item is about him alone, so his
 * last name is enough in the summary and the whole headline still counts.
 */
export function statusForPlayer(headline: string, summary: string, name: string, only: boolean): NewsStatus | null {
  const full = plain(name);
  if (!full) return null;
  const parts = full.split(" ");
  const last = [...parts].reverse().find((w) => !SUFFIX.test(w)) ?? full;
  const names = (clause: string, allowLast: boolean) => {
    const c = ` ${plain(clause)} `;
    return c.includes(` ${full} `) || (allowLast && c.includes(` ${last} `));
  };
  const sentencesOf = (text: string) => text.split(/(?<=[.!?;])\s+/).map((x) => x.trim()).filter(Boolean);
  const read = (text: string, allowLast: boolean, maxSentences: number) => {
    for (const sentence of sentencesOf(text).slice(0, maxSentences)) {
      if (NEGATED.test(` ${sentence} `)) continue;
      // A colon starts the report itself ("Raiders' Brock Bowers: Inactive Sunday").
      const clauses = sentence.split(/,\s+|:\s+|\s+(?:and|but|while|as)\s+/i);
      const at = clauses.findIndex((c) => names(c, allowLast));
      if (at < 0) continue;
      for (const c of clauses.slice(at)) {
        // Stop at the next named player who isn't him (his own status ended at the clause before).
        const st = statusFromHeadline(c);
        if (st !== null) return st;
      }
    }
    return null;
  };
  const fromHeadline = read(headline, only, 2);
  if (fromHeadline !== null) return fromHeadline;
  if (only) {
    const whole = statusFromHeadline(headline);
    if (whole !== null) return whole;
  }
  return read(summary, only, 3);
}
