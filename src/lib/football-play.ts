/**
 * One reading of a football play, shared by everything in Scores that names a play
 * (Dec 13, 2026; Cory: a fake punt, "(Punt formation) J.Fox pass short left to T.Martin ... for
 * 10 yards", was drawn as PUNT with "Kick result: Out of bounds", and "there's a few other things
 * in scores where it labels it wrong").
 *
 * The old code asked "does the word punt / penalty / pass appear anywhere" in several places, each
 * in its own order. The rules here read what actually happened:
 *  - A formation note ("(Punt formation)", "(Field Goal formation)") says how they lined up, not
 *    what they did. It is removed before the play is named; a pass or run out of it is a fake.
 *  - A play that was reviewed and REVERSED is named by the ruling after the reversal.
 *  - A flag only makes the play a "Penalty" when the penalty is the result (No Play, or nothing
 *    else happened). A declined flag, or one tacked on after a 20-yard catch, leaves it a catch.
 *  - A fumble is a turnover only when the other team got the ball.
 * Pure. Kicks themselves are read by special-teams.ts (which uses the same cleaning).
 */
const FORMATION = /\([^()]*\bformation\b[^()]*\)/gi;

/** "(Punt formation) ..." / "(Field Goal formation) ...": the kick they lined up for, if any. */
export function formationKick(text: string): "punt" | "field goal" | null {
  const note = text.match(/\(([^()]*)\bformation\b[^()]*\)/i)?.[1] ?? "";
  return /punt/i.test(note) ? "punt" : /field goal|\bFG\b/i.test(note) ? "field goal" : null;
}

/** The play text without formation notes. */
export function stripFormation(text: string): string {
  return text.replace(FORMATION, " ").replace(/\s{2,}/g, " ").trim();
}

/** After a review reverses the call, the feed appends the corrected play: that part is the play. */
export function finalRuling(text: string): string {
  const parts = text.split(/\b(?:REVERSED|reversed|OVERTURNED|overturned)\b\.?/);
  const last = parts.at(-1)?.trim() ?? "";
  return parts.length > 1 && last.length >= 12 ? last : text;
}

/** The text a play should be named from: final ruling, no formation notes. */
export function playBody(text: string): string {
  return stripFormation(finalRuling(text));
}

const PASS = /\bpass(?:es|ed)?\b|\breception\b|\bcomplete\b|\bincomplete\b/i;
const RUN = /\brush(?:es|ed)?\b|\bruns?\b|\bscrambles?\b|\bsneak\b|\b(?:left|right) (?:end|tackle|guard)\b|up the middle|\bkneels?\b/i;
const ACTION = new RegExp(`${PASS.source}|${RUN.source}|\\bsack(?:ed)?\\b|\\bintercept|\\bfumbles?\\b|\\bspike[sd]?\\b|\\bpunt(?:s|ed)?\\b|\\bkicks?\\b|field goal|\\baborted\\b|direct snap`, "i");

export type FootballKind =
  | "Penalty" | "Touchdown" | "Safety" | "2-pt try" | "Interception" | "Fumble" | "Sack"
  | "Spike" | "Kneel" | "Incomplete" | "Pass" | "Rush";

export interface FootballRead {
  /** Null = not a scrimmage play this reader names (kicks, timeouts, end of quarter). */
  kind: FootballKind | null;
  /** They lined up to kick and ran a play instead. */
  trick: "Fake punt" | "Fake field goal" | null;
  /** The penalty is the result of the play (No Play, or nothing else happened). */
  penaltyOnly: boolean;
  /** There is a flag in the text at all. */
  flagged: boolean;
  noPlay: boolean;
  /** Fumble: the other team recovered. */
  lost: boolean;
  /** Two-point try: how it came out. */
  tryGood: boolean | null;
  /** The part of the text before any flag, formation notes removed. */
  live: string;
}

/** Did they line up to kick and then pass, run or lose the snap instead? */
export function fakeKick(text: string): "Fake punt" | "Fake field goal" | null {
  const lined = formationKick(text);
  if (!lined) return null;
  const body = playBody(text);
  const live = body.split(/\bPENALTY\b|\bPenalty on\b/)[0] ?? body;
  const kicked = lined === "punt" ? /\bpunt(?:s|ed)?\b/i.test(live) : /field goal|\bFG\b|\bkick(?:s|ed)?\b/i.test(live);
  if (kicked) return null;
  return PASS.test(live) || RUN.test(live) || /\bsack(?:ed)?\b|\baborted\b|direct snap|\bfumbles?\b/i.test(live) ? (lined === "punt" ? "Fake punt" : "Fake field goal") : null;
}

export function readFootballPlay(play: { playType: string; text: string; isScoring?: boolean | undefined; isTurnover?: boolean | undefined }): FootballRead {
  const body = playBody(play.text);
  const flagAt = body.search(/\bPENALTY\b|\bpenalty on\b|^\s*penalty\b/i);
  const flagged = flagAt >= 0 || /^penalty$/i.test(play.playType.trim());
  const live = (flagAt >= 0 ? body.slice(0, flagAt) : body).trim();
  const noPlay = /no play|nullified/i.test(body);
  const penaltyOnly = flagged && (noPlay || !ACTION.test(live));
  const trick = fakeKick(play.text);
  const base = { trick, penaltyOnly, flagged, noPlay, lost: false, tryGood: null as boolean | null, live };
  // The feed's play type helps when the text has no verb ("J.Gibbs to TEN 20 for 4 yards"), but
  // never against the text: a reversed call or a fake leaves a stale or misleading type behind.
  const type = finalRuling(play.text) !== play.text || trick ? "" : play.playType;
  const words = `${type} ${live}`;

  if (penaltyOnly) return { ...base, kind: "Penalty" };
  const touchdown = /touchdown/i.test(words);
  if (/\btwo[- ]point|\b2[- ]?pt\b/i.test(words) && !/touchdown/i.test(live.split(/two[- ]point|2[- ]?pt/i)[0] ?? "")) {
    const tryGood = /succeeds|successful|is good|\bgood\b/i.test(live) && !/fails|failed|no good|unsuccessful/i.test(live) ? true
      : /fails|failed|no good|unsuccessful|incomplete|intercepted/i.test(live) ? false : null;
    return { ...base, kind: "2-pt try", tryGood };
  }
  if (touchdown && play.isScoring !== false) return { ...base, kind: "Touchdown" };
  if (/\bsafety\b/i.test(words) && play.isScoring !== false) return { ...base, kind: "Safety" };
  if (/\bintercept/i.test(words)) return { ...base, kind: "Interception", lost: true };
  const fumble = /\bfumbles?\b|\bfumbled\b|\bfumble recovery\b/i.test(words);
  const lost = fumble && (play.isTurnover === true || /\(opponent\)/i.test(play.playType));
  if (lost) return { ...base, kind: "Fumble", lost: true };
  if (/\bsack(?:ed)?\b/i.test(words)) return { ...base, kind: "Sack" };
  if (/\bspike[sd]?\b/i.test(live)) return { ...base, kind: "Spike" };
  if (/\bkneels?\b|kneel down/i.test(live)) return { ...base, kind: "Kneel" };
  if (/\bincomplete\b|\bincompletion\b/i.test(words)) return { ...base, kind: "Incomplete" };
  if (PASS.test(words)) return { ...base, kind: "Pass" };
  if (RUN.test(words)) return { ...base, kind: "Rush" };
  // A loose ball nobody advanced (aborted snap the offense fell on).
  if (fumble) return { ...base, kind: "Fumble" };
  return { ...base, kind: null };
}
