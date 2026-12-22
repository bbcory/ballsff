/**
 * ESPN updates a football game's situation (down, distance, spot and the text
 * of the last play) before that play reaches the play-by-play list. The feed
 * shows the situation's last-play text as a provisional "Just in" card until
 * the real card arrives. This decides whether that text is missing from the
 * feed. It compares play descriptions to play descriptions, never player names.
 */

/** How many of the newest cards to look through for the play. */
export const CATCH_UP_LOOK = 8;
/** Characters compared; enough to tell plays apart, short enough to survive small wording edits. */
const KEY_CHARS = 40;
/** Text shorter than this ("Timeout") is too thin to compare or show. */
const MIN_CHARS = 12;

/** The play's sentence without its leading notes in brackets, e.g. "(0:47) (Shotgun)". */
export function playSentence(text: string): string {
  return text.replace(/^(?:\s*\([^)]*\))+\s*/, "").trim();
}

/** Lowercase letters and digits only, from the sentence without its leading notes. */
export function playKey(text: string): string {
  return playSentence(text).toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * The last-play text when the newest cards don't include it yet, otherwise "".
 * Plays are newest first.
 */
export function missingLastPlay(lastPlay: string, plays: readonly { text: string }[], look = CATCH_UP_LOOK): string {
  const key = playKey(lastPlay);
  if (key.length < MIN_CHARS) return "";
  const head = key.slice(0, KEY_CHARS);
  for (const p of plays.slice(0, look)) {
    const k = playKey(p.text);
    if (k.length < MIN_CHARS) continue;
    const short = Math.min(head.length, k.length, KEY_CHARS);
    if (k.slice(0, short) === head.slice(0, short)) return "";
  }
  return lastPlay.trim();
}

/**
 * A play's sentence for a small card: no leading notes ("(Shotgun)"), and for football no kicking-crew
 * details after a score ("A.Borregales extra point is GOOD, Center-J.Ashby, Holder-M.Wishnowsky.").
 */
export function shortPlaySentence(text: string): string {
  return playSentence(text)
    .replace(/\s+\(?[A-Z][\w.'-]* (?:extra point|two-point|kick) (?:is|attempt)\b.*$/i, "")
    .replace(/,?\s*(?:Center|Holder)-[^,.)]*[,.)]?/g, "")
    .trim();
}

