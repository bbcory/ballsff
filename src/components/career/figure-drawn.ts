/**
 * Career: whether his figure on the home page has been drawn, for whatever heavy should not be begun before it is (the seat for the next game,
 * seat.tsx: both at once made him wait longer for the page). Behind a word until it has been timed: ?seatlater=1.
 */
let drawn = false;
const waiting = new Set<() => void>();

/** A new figure is being put together. */
export const figureComing = (): void => void (drawn = false);
/** He is on the screen. */
export function figureDrawn(): void {
  drawn = true;
  if (typeof performance !== "undefined") performance.mark("bb:figure");
  for (const go of [...waiting]) go();
}
/** `go` once he is drawn, or after `most` ms whatever happens (a page without a figure, a phone that couldn't make one). Returns the way to call it off. */
export function afterFigure(go: () => void, most = 8000): () => void {
  if (drawn) return go(), () => undefined;
  const run = () => (off(), go());
  const t = setTimeout(run, most);
  const off = () => (clearTimeout(t), void waiting.delete(run));
  waiting.add(run);
  return off;
}

const WORD = "bb-seatlater";
/** Whether it was asked for: the word in the address, remembered for as long as the tab stays open. */
export function seatLater(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get("seatlater") === "1") sessionStorage.setItem(WORD, "1");
    return sessionStorage.getItem(WORD) === "1";
  } catch {
    return false;
  }
}
