/**
 * How long words have to stand to be read: half a second to find them and 0.3 s a word. And a short line is said twice in
 * a game at most, after that the game says it without words. Arcade only: the classic look keeps its own times.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

/** Seconds. */
export const readFor = (text: string) => 0.5 + 0.3 * text.split(/\s+/).filter((w) => /\w/.test(w)).length;

/** How long the result of a career down stands for its words (seconds): the ones that are really there. */
export const standsFor = (line: string, graded: boolean) => (line || graded ? readFor(`${line} ${graded ? "Your grade up" : ""}`) : 0);

/** For a pop-up whose animation fades over its last fifth: long enough that the words are read before it goes. */
export const standing = (text: string, most = Infinity) => (arcadeOn() ? { animationDuration: `${Math.min(most, Math.max(1.5, readFor(text) / 0.8)).toFixed(2)}s` } : undefined);

/** True while these words are new enough to be said (counts the saying). */
export function saidTwice(said: Map<string, number>, text: string): boolean {
  const n = (said.get(text) ?? 0) + 1;
  said.set(text, n);
  return !arcadeOn() || n <= 2;
}
