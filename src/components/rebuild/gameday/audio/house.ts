/**
 * The building's answer to a score, said by the picture at the very moment its lights give it (arcade-arena.ts `surge`, arcade-stadium.ts
 * `glee`), so that what is heard and what is seen are one thing. The place's own recording (beds.ts) follows it, mix.ts: up for the home side,
 * down when the visitors score. No new sound.
 */
export const HOUSE = {
  /** The home side: up fast, held as long as the light is. */
  lift: { k: 1.3, hold: 2.4, ease: 0.1 },
  /** The visitors: it goes quiet (not cut off). */
  sag: { k: 0.5, hold: 2.6, ease: 0.2 },
} as const;
export type House = keyof typeof HOUSE;

let said: { what: House; at: number } | null = null;
const secs = () => performance.now() / 1000;
export const houseSays = (what: House, at = secs()) => void (said = { what, at });
export const houseNow = (now = secs()) =>
  said && now - said.at < HOUSE[said.what].hold ? HOUSE[said.what] : null;
export const houseQuiet = () => void (said = null);
