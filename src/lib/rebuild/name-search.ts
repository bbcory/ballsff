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

/** Somebody to find across a whole league. `also` is what else finds him: his team's names and abbreviation. */
export interface Found {
  id: string;
  n: string;
  pos: string;
  ovr: number;
  team: string;
  also: string;
}

/** Best first, and ready to be searched at every letter (a league is some 2,900 men). */
export function playerIndex(list: readonly Found[]) {
  return [...list].sort((a, b) => b.ovr - a.ovr).map((who) => ({ who, name: plain(who.n), pos: plain(who.pos), also: plain(who.also).split(/\s+/) }));
}

/** From two letters. Every word typed is in the name, starts one of his team's words, or is his position. */
export function findPlayers(index: ReturnType<typeof playerIndex>, q: string, most = 40): Found[] {
  const words = plain(q).split(/\s+/).filter(Boolean);
  if (words.join("").length < 2) return [];
  const out: Found[] = [];
  for (const x of index) {
    if (words.every((w) => x.name.includes(w) || x.pos === w || x.also.some((a) => a.startsWith(w)))) out.push(x.who);
    if (out.length === most) break;
  }
  return out;
}
