/**
 * The two sliders in a game's settings, kept on this phone: 0 to 100 each, 50 (the middle) = as loud as the app sets it, 0 = off,
 * 100 = twice that.
 */
export type Which = "game" | "bed";
const KEY = "bb-volume";
let kept: Record<Which, number> | null = null;

const fine = (v: unknown) => (typeof v === "number" && v >= 0 && v <= 100 ? v : 50);
function read(): Record<Which, number> {
  if (kept) return kept;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Record<Which, unknown>>;
    kept = { game: fine(v.game), bed: fine(v.bed) };
  } catch {
    kept = { game: 50, bed: 50 };
  }
  return kept;
}
export const slider = (w: Which) => read()[w];
export function setSlider(w: Which, v: number) {
  kept = { ...read(), [w]: fine(v) };
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // (Private browsing: it holds until the app is closed.)
  }
}
/** What the mix is multiplied by. */
export const volumeOf = (w: Which) => slider(w) / 50;
