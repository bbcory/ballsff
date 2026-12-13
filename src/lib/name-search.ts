/**
 * Finding a player by a name typed without its punctuation (Dec 12, 2026, Cory: "jamarr chase"
 * found nobody because the name is Ja'Marr). Typing "jamarr", "aj brown", "amon ra" or
 * "dandre swift" must find Ja'Marr, A.J., Amon-Ra and D'Andre. Pure.
 */

/** Lower-case letters and digits only, words kept apart by single spaces. */
export function nameTokens(q: string): string[] {
  return q
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5);
}

/** The same name with every bit of punctuation and spacing removed. */
export const squashName = (s: string) => nameTokens(s).join("");

/**
 * A case-insensitive pattern for the database: the typed letters in order, with any punctuation
 * allowed between two letters of a word and anything at all between words. Null when nothing
 * searchable was typed.
 */
export function namePattern(q: string): string | null {
  const tokens = nameTokens(q);
  if (!tokens.length || tokens.join("").length < 2) return null;
  return tokens.map((t) => t.split("").join("[^a-z0-9]*")).join(".*");
}

/** Does this name match what was typed? Same rule as the pattern, for filtering and tests. */
export function nameMatches(name: string, q: string): boolean {
  const p = namePattern(q);
  if (!p) return false;
  return new RegExp(p, "i").test(name.normalize("NFD").replace(/[̀-ͯ]/g, ""));
}

/** Lower is better: the typed text starts the name, starts a word in it, or only appears inside it. */
export function nameRank(name: string, q: string): number {
  const typed = nameTokens(q).join(" ");
  const full = nameTokens(name).join(" ");
  if (full.startsWith(typed) || squashName(name).startsWith(squashName(q))) return 0;
  if (full.split(" ").some((w) => w.startsWith(nameTokens(q)[0] ?? ""))) return 1;
  return 2;
}

const SUFFIX = new Set(["jr", "sr", "ii", "iii", "iv", "v"]);
/** The same person's name on two records: punctuation, accents and Jr./III endings ignored. */
export function sameName(a: string, b: string): boolean {
  const clean = (s: string) => nameTokens(s).filter((t) => !SUFFIX.has(t)).join("");
  const x = clean(a), y = clean(b);
  return x.length >= 4 && x === y;
}
