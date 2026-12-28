/**
 * He can be called anything, and the story has people of its own with fixed names. A career whose player shares one of them ("Ray" and Cousin Ray)
 * gives the other one another name, everywhere it is written or said. His own name is never touched: the lines are filled in with a mark where it
 * goes, the other name is changed, and the mark is turned back into his. Pure. (namesake.test.ts holds every speaker in the new story to this list.)
 */
export const SPARES: Readonly<Record<string, string>> = {
  // First names, and people who go by one name.
  Ray: "Boyce", Junie: "Birdie", Lou: "Gil", Dez: "Cyrus", Sunny: "Pico", Emory: "Ellery", Amos: "Otis", Dell: "Hutch", Mari: "Noor", Sut: "Buck",
  Harold: "Herschel", Doug: "Neil", Milo: "Gus", Walt: "Fitz", Rick: "Cliff", Benny: "Ozzie",
  // Surnames, and people who go by one.
  Hollis: "Ashcombe", Reyes: "Calderon", Tull: "Penrose", Crandall: "Stroud", Mulgrew: "Pennock", Hollings: "Ainsley", Dooley: "Feeney", Vickery: "Ashby",
  Rusk: "Hobb", Renner: "Tibbs", Dunn: "Kilgore", Pruett: "Ledford", Abel: "Winfree", Koval: "Brandt", Oduya: "Mensah", Farrell: "Quimby",
};

export interface Named {
  first: string;
  last: string;
}
/** The names of the story's own that this player's name takes, as written. */
export const taken = (p: Named): string[] => Object.keys(SPARES).filter((n) => [p.first, p.last].some((x) => x.trim().toLowerCase() === n.toLowerCase()));

const FIRST = "\u0001", LAST = "\u0002";

/** `name` as this career says it (a speaker's name over a line). */
export const theirs = (text: string, p: Named): string =>
  taken(p).reduce((t, n) => t.replace(new RegExp(`\\b${n}\\b`, "g"), SPARES[n]!).replace(new RegExp(`\\b${n.toUpperCase()}\\b`, "g"), SPARES[n]!.toUpperCase()), text);

/** A line filled in for this player: `make` is given him (or a stand-in for him) and writes it. */
export function apartFrom<T extends string | null>(p: Named, make: (p: Named) => T): T {
  if (!taken(p).length) return make(p);
  const out = make({ first: FIRST, last: LAST });
  return (out === null ? out : theirs(out, p).replaceAll(FIRST, p.first).replaceAll(LAST, p.last)) as T;
}
