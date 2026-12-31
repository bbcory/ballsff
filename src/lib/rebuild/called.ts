/**
 * What a man is called on his back and in the calls: his surname, with an initial when somebody else on his team has
 * the same one. (New look only. Names themselves are never changed.)
 */
import { arcadeOn } from "./arcade";

/** His surname: "Jr." and the like are not it. */
export const lastName = (n: string) => {
  const parts = n.trim().split(/\s+/);
  if (parts.length > 2 && /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(parts[parts.length - 1]!)) parts.pop();
  return parts.length > 1 ? parts.slice(1).join(" ") : (parts[0] ?? n);
};

const twins = new Map<string, string>();

/** The teams about to play, each the names of everybody on it. */
export function theTeams(...teams: readonly (readonly string[])[]) {
  twins.clear();
  for (const team of teams) {
    const by = new Map<string, string[]>();
    for (const n of new Set(team)) by.set(lastName(n), [...(by.get(lastName(n)) ?? []), n]);
    for (const [last, men] of by) {
      if (men.length < 2) continue;
      for (const n of men) {
        // (As little of his first name as tells him from the others: "J." or "Jal.".)
        let k = 1;
        while (k < 3 && men.some((o) => o !== n && o.slice(0, k) === n.slice(0, k))) k++;
        // (A first name that is all of it gets no full stop: "Joe Smith", not "Joe. Smith".)
        const first = n.split(" ")[0]!;
        twins.set(n, `${k < first.length ? `${first.slice(0, k)}.` : first} ${last}`);
      }
    }
  }
}

/** `plain`: how the screen asking has always cut a surname out, kept for everybody who shares his with nobody. */
export const called = (n: string, plain: (n: string) => string = lastName) => (arcadeOn() && twins.get(n)) || plain(n);
