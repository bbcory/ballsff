/**
 * Offensive-word filter for chat, usernames, display names, team and league
 * names. The same patterns run in the database (has_blocked_term /
 * has_blocked_name in migration 0211), so the phone check is only there to give
 * a friendly message before the save — the database is what enforces it.
 *
 * Chat blocks slurs only: friends trash-talk, and ordinary swearing is allowed.
 * Names are public and stay longer, so they also block explicit words.
 * Keep these strings identical to the SQL (tests/word-filter.test.ts checks).
 */

/** Leetspeak and look-alike characters, applied after lowercasing. */
export const LEET_FROM = "013457@$!|";
export const LEET_TO = "oieastasii";

/** Matched against the text with everything but letters removed (catches "n.i.g.g.e.r"). */
export const SQUASHED_PATTERN = "(n+i+g+g+(e+r+|a+h?)|f+a+g+g+o+t+|w+e+t+b+a+c+k+)";

/** Whole words only (catches "fag" without flagging "fagin"). */
export const WORD_LIST = [
  "fag", "fags", "retard", "retards", "retarded", "kike", "kikes", "spic", "spics", "chink", "chinks",
  "tranny", "trannies", "coon", "coons", "gook", "gooks", "beaner", "beaners", "dyke", "dykes",
];

/** Extra whole words blocked in names only. */
export const NAME_WORD_LIST = ["cunt", "cunts", "whore", "whores", "slut", "sluts", "rapist", "rape", "porn", "pussy", "cock", "cocks"];

export const BLOCKED_MESSAGE = "That has a word we don't allow. Try different wording.";
export const BLOCKED_NAME_MESSAGE = "That name has a word we don't allow. Pick another.";

function normalize(text: string) {
  let out = "";
  for (const ch of (text ?? "").toLowerCase()) {
    const i = LEET_FROM.indexOf(ch);
    out += i >= 0 ? LEET_TO[i] : ch;
  }
  return out;
}

const squashed = new RegExp(SQUASHED_PATTERN);
const words = (list: string[]) => new RegExp(`(^|[^a-z])(${list.join("|")})([^a-z]|$)`);
const chatWords = words(WORD_LIST);
const nameWords = words([...WORD_LIST, ...NAME_WORD_LIST]);

/** True when a chat message contains a blocked slur. */
export function hasBlockedTerm(text: string): boolean {
  const t = normalize(text);
  return squashed.test(t.replace(/[^a-z]/g, "")) || chatWords.test(t);
}

/** True when a public name (username, display, team, league) contains a blocked word. */
export function hasBlockedName(text: string): boolean {
  const t = normalize(text);
  return squashed.test(t.replace(/[^a-z]/g, "")) || nameWords.test(t);
}
