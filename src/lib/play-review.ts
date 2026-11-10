/**
 * Video reviews in the play feed.
 *
 * ESPN logs a replay stoppage as a plain "Official Timeout", and the review's
 * result only shows up in the text of the reviewed play ("The Replay Official
 * reviewed … and the play was REVERSED", "MIN challenged the … ruling, and the
 * play was Upheld"). So a timeout counts as a review when a play beside it (same
 * period, just before or after) carries that replay wording. League feeds
 * (NBA, NHL) say "Video review" outright.
 */

export type ReviewOutcome = "pending" | "upheld" | "reversed";

export interface ReviewPlay {
  sequence: number;
  period: number;
  playType: string;
  text: string;
}

const TIMEOUT = /time ?out/i;
const REPLAY = /replay official|replay assist|instant replay|video review|replay review|under review|booth review|challenged|coach'?s challenge|\bwas (reversed|upheld|overturned)\b|ruling (?:on the field )?(?:stands|is confirmed|confirmed|overturned)/i;

export function reviewOutcome(text: string): ReviewOutcome {
  if (/revers|overturn/i.test(text)) return "reversed";
  if (/upheld|stands|confirmed|support ruling/i.test(text)) return "upheld";
  return "pending";
}

/** A stoppage that is itself a review (league feeds name it outright). */
export function isReviewStoppage(play: Pick<ReviewPlay, "playType" | "text">) {
  const words = `${play.playType} ${play.text}`;
  return /video review|instant replay|play under review|under review|coach'?s challenge/i.test(words) && !/\byards?\b|\byd\b/i.test(play.text);
}

/** A real play whose result was reviewed (the outcome lives in its own text). */
export function reviewedPlay(play: Pick<ReviewPlay, "text">): ReviewOutcome | null {
  if (!/replay official|challenged|instant replay|was (reversed|upheld|overturned)|ruling (?:on the field )?(?:stands|is confirmed|overturned)/i.test(play.text)) return null;
  return reviewOutcome(play.text);
}

/**
 * Timeouts that were really reviews, by sequence, with the result when the
 * feed has written it. Works on any order of plays.
 */
export function reviewTimeouts(plays: ReviewPlay[]): Map<number, ReviewOutcome> {
  const ordered = [...plays].sort((a, b) => a.sequence - b.sequence);
  const out = new Map<number, ReviewOutcome>();
  ordered.forEach((p, i) => {
    if (!TIMEOUT.test(`${p.playType} ${p.text}`)) return;
    if (REPLAY.test(p.text)) {
      out.set(p.sequence, reviewOutcome(p.text));
      return;
    }
    for (const n of [ordered[i - 1], ordered[i + 1]]) {
      if (!n || n.period !== p.period) continue;
      if (TIMEOUT.test(`${n.playType} ${n.text}`) && !REPLAY.test(n.text)) continue;
      if (REPLAY.test(n.text)) {
        out.set(p.sequence, reviewOutcome(n.text));
        return;
      }
    }
  });
  return out;
}

export function reviewHeadline(outcome: ReviewOutcome) {
  return outcome === "reversed" ? "Video review — call reversed" : outcome === "upheld" ? "Video review — call stands" : "Play under review";
}
