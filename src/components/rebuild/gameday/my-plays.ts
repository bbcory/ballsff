/**
 * The plays he calls (new look): the last eight different ones, newest first, kept on this phone from game to game, practice and online too. They are the first kind in the call sheet
 * ("Yours"), so a favorite is two taps away instead of three or four, and nobody has to mark anything. It changes only what he sees; how well the defense knows a play is keyOn (play/ai.ts).
 */
export const MOST = 8;
const KEY = "bb-my-plays";

/** The list with this one on top. */
export const withPlay = (list: readonly string[], id: string): string[] => [id, ...list.filter((x) => x !== id)].slice(0, MOST);

export function myPlays(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, MOST) : [];
  } catch {
    return [];
  }
}
export function called(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(withPlay(myPlays(), id)));
  } catch {
    // Private browsing: there is no list of his then.
  }
}
