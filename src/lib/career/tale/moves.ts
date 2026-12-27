/**
 * Career, the new story — what somebody does with himself while he says a line, worked out from its words and its mood: nobody has to write it down.
 * Pure. The moves are the talk's own (components/rebuild/athlete/talk.ts).
 */
export type Stands = "easy" | "folded" | "hips";
export type Moves = "nod" | "no" | "shrug" | "away" | "chin" | "open";

// (Only how a line begins counts: further in, the same words are about something else. "They don't know him yet." is no shrug.)
const YES = /^(yes|yeah|yep|sure|okay|ok|deal|always|exactly|fine)\b|^i know\.|^i'm in\b/i;
const NO = /^(no|nope|nah|never)\b(?! (note|idea|words|one|matter|problem|worries))|^don't you\b|^i can't\b/i;
const WHO_KNOWS = /^(maybe|who knows|dunno|i guess|not sure|could be|no idea|whatever)\b|^i don't know\b(?! (him|her|them|a|the)\b)/i;
const OVER_THERE = /^(look at (?!me)|over there|see (him|her|them|that)\b)/i;

/** `pads`: he is in football pads, too wide to cross his arms over. How he stands for it, and the one thing he does as he begins. (`null`: he just talks.) */
export function movesFor(line: string, mood?: string, pads = false): { stands: Stands; does: Moves | null } {
  const t = line.trim().replace(/[’]/g, "'");
  const stands: Stands = mood === "tense" ? (pads ? "hips" : "folded") : mood === "proud" ? "hips" : "easy";
  const does: Moves | null = WHO_KNOWS.test(t) ? "shrug" : NO.test(t) ? "no" : YES.test(t) ? "nod" : OVER_THERE.test(t) ? "chin" : mood === "hurt" ? "away" : mood === "tense" ? "chin" : mood === "proud" ? "nod" : null;
  return { stands, does };
}
/** About how long it takes to say (seconds): his head and his hand stop with the words. */
export const saying = (line: string): number => Math.max(1.2, Math.min(7, line.trim().split(/\s+/).length * 0.34));
