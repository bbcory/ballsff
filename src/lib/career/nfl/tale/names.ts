/**
 * Career · Football, the new story: who the made-up people are in this career. Worked out from the career's seed, so the words, the world
 * and the screens agree without asking each other. Pure.
 *
 * The friend has another name in every career. His surname is always one that people misspell, because he brings it up
 * himself: `spell` is how he says it, `wrong` is what they do to it, `key` is the letter it all hangs on.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";

export interface Names {
  /** What everybody calls him, what his mother calls him, and his surname. */
  first: string;
  given: string;
  last: string;
  name: string;
  spell: string;
  wrong: string;
  /** The letter, and the letter with its "a" or "an". */
  key: string;
  aKey: string;
  mom: string;
  /** The college coach in the third row. */
  dunn: string;
  /** The fast sophomore. */
  tre: { first: string; last: string; name: string };
  /** The rival. The same man in every career. */
  rival: { first: string; last: string; name: string };
}

const FIRST: [string, string][] = [["Manny", "Manuel"], ["Donnie", "Donald"], ["Rico", "Ricardo"], ["Javi", "Javier"], ["Gus", "Augustus"], ["Teddy", "Theodore"], ["Ozzie", "Oswaldo"], ["Desi", "Desmond"], ["Vinny", "Vincent"], ["Rafi", "Rafael"]];
const LAST: [last: string, spell: string, wrong: string, key: string, aKey: string][] = [
  ["Reyes", "R, E, Y", "They always put an I in it.", "E", "an E"],
  ["Pearce", "P, E, A", "They always put an I in it.", "A", "an A"],
  ["Dyer", "D, Y, E", "They always put an I in it.", "Y", "a Y"],
  ["Whyte", "W, H, Y", "They always put an I in it.", "Y", "a Y"],
  ["Lyle", "L, Y, L", "They always put an I in it.", "Y", "a Y"],
  ["Layne", "L, A, Y", "They always put an I in it.", "Y", "a Y"],
];
const COACH = ["Dunn", "Kittredge", "Ballard", "Osgood", "Trumbull", "Havens", "Pickering", "Stroud"];
const FAST: [string, string][] = [["Tre", "Coles"], ["Kei", "Barber"], ["Dash", "Ellery"], ["Jory", "Tibbs"], ["Zay", "Mott"], ["Cam", "Ostrow"], ["Rell", "Finch"], ["Bo", "Lattimer"]];
export const RIVAL = { first: "Emory", last: "Tull", name: "Emory Tull" };

export function namesFor(seed: number, mine = ""): Names {
  const rng = makeRng(mixSeed(seed, "nfl-tale-names"));
  const me = mine.trim().toLowerCase();
  const pick = <T,>(xs: T[], last: (x: T) => string): T => {
    const ok = xs.filter((x) => last(x).toLowerCase() !== me);
    return ok[rng.int(ok.length)] as T;
  };
  const [first, given] = FIRST[rng.int(FIRST.length)] as [string, string];
  const [last, spell, wrong, key, aKey] = pick(LAST, (x) => x[0]);
  const dunn = pick(COACH, (x) => x);
  const [tf, tl] = pick(FAST, (x) => x[1]);
  return { first, given, last, name: `${first} ${last}`, spell, wrong, key, aKey, mom: `Ms. ${last}`, dunn: `Coach ${dunn}`, tre: { first: tf, last: tl, name: `${tf} ${tl}` }, rival: RIVAL };
}
