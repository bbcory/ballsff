/** Finding a player by name in a long list. Pure: case, accents, dots and apostrophes don't count; every word typed has to be in the name. */
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f.'’]/g, "").toLowerCase();
export const searching = (q: string) => plain(q).trim().length > 0;
export function byName<T extends { n: string }>(list: readonly T[], q: string): T[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  return list.filter((p) => {
    const n = plain(p.n);
    return words.every((w) => n.includes(w));
  });
}
