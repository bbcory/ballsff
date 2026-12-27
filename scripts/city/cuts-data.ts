/**
 * FRESH CUTS: what the chair offers and what the barber says (city/three-insides.md). Data only. The cuts and beards are the game's own
 * (athlete/hero-look.ts HAIRS, BEARDS); nothing is bought yet, everything can be tried.
 */
export interface Cut {
  id: string;
  /** As it is written on the poster. */
  name: string;
  style: string;
}
export const CUTS: readonly Cut[] = [
  { id: "buzz", name: "Buzz fade", style: "buzzfade" },
  { id: "waves", name: "Waves", style: "waves" },
  { id: "fade", name: "Short fade", style: "short" },
  { id: "curls", name: "Curly top", style: "curly" },
  { id: "afro", name: "Afro", style: "afro" },
  { id: "twists", name: "Big twists", style: "twists" },
  { id: "rows", name: "Cornrows", style: "cornrows" },
  { id: "swept", name: "Swept back", style: "swept" },
];
export const CHIN: readonly Cut[] = [
  { id: "none", name: "Clean", style: "none" },
  { id: "stubble", name: "Stubble", style: "stubble" },
  { id: "goatee", name: "Goatee", style: "goatee" },
  { id: "full", name: "Full beard", style: "full" },
];
/** He talks with the clippers off and goes quiet with them on. One about the last game when you sit down (no game is read yet). */
export const SAYS = {
  sit: ["Sit, sit. I heard the net from here last night.", "There they are. Bad night for whoever had to guard you, I hear.", "Sit down. Win or lose, you don't leave here looking like that."],
  done: ["There. Now you look like you mean it.", "Clean. Don't put a hat on that.", "That one's staying. Trust me.", "Look at that. I should charge double."],
  back: "Same as you walked in. Saves me sweeping.",
} as const;
