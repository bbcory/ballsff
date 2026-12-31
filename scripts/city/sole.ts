/**
 * City · SOLE DOCTOR: your own soles and laces in your own colours. Free, nothing about the game changes. The colours ride on the outfit:
 * `sole` is what is painted (as always), `soleMade` remembers the shoe's own once you have picked another, `lace` is absent until you pick one.
 * Pure: tested in sole.test.ts. The room is sole-room.ts.
 */
import type { Outfit } from "@/components/park/clothes/wear";

export const COLOURS = ["#f4f4f0", "#111318", "#e8532a", "#f0b429", "#b6e63c", "#2f8f5b", "#1f8f95", "#2f5fd0", "#8a4fd0", "#e06a9c"] as const;
export const DOCTOR_HELLOS = ["Let's see those shoes.", "Come in. Up on the bench with them.", "What colour are we doing today?"] as const;
export const DOCTOR_SAYS = ["Good as new. Better.", "Now they're yours.", "Walk easy.", "Nobody else has that pair."] as const;

/** Which shoes have laces that can be coloured: every pair but the slides, which have none. */
export const laced = (o: Pick<Outfit, "shoes">): boolean => ["plain", "runner", "hightop", "boots", "court"].includes(o.shoes ?? "plain");

/** Soles in `colour`; null: as the shoe was made. */
export function paintSole(o: Outfit, colour: string | null): Outfit {
  const { soleMade, ...rest } = o;
  if (colour === null) return soleMade ? { ...rest, sole: soleMade } : o;
  return { ...rest, sole: colour, soleMade: soleMade ?? o.sole };
}
/** Laces in `colour`; null: as the shoe was made. */
export function paintLace(o: Outfit, colour: string | null): Outfit {
  const { lace: _had, ...rest } = o;
  return colour === null ? rest : { ...rest, lace: colour };
}
/** Another pair on his feet: a sole colour he picked stays on it (the laces stay by themselves). */
export function newPair(own: Outfit, pair: Partial<Outfit>): Outfit {
  const on = { ...own, ...pair };
  return own.soleMade ? { ...on, sole: own.sole, soleMade: pair.sole ?? own.soleMade } : on;
}
