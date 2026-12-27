/**
 * Sorting teams level on record. Head to head can go in a circle (A beat B, B beat C, C beat A), and then the outcome depends on which pairs a sort
 * happens to compare: the engine's own `sort` changes that once it has compiled itself, and the same game then ended with another team in the Cup.
 * This compares the same pairs every time, on every engine (binary insertion, stable). Wherever the comparison is a real order it gives what `sort` gives.
 */
export function ownSort<T>(list: T[], compare: (a: T, b: T) => number): T[] {
  for (let i = 1; i < list.length; i++) {
    const x = list[i]!;
    let lo = 0;
    let hi = i;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (compare(x, list[mid]!) < 0) hi = mid;
      else lo = mid + 1;
    }
    for (let j = i; j > lo; j--) list[j] = list[j - 1]!;
    list[lo] = x;
  }
  return list;
}
