/**
 * The edge back swipe's own rules (Dec 29, 2026; Cory: "i was making my build and accidentally triggered it").
 * It does nothing until the finger lets go, and only past about half the screen: sliding back takes it back.
 * A screen with its own back arrow marked `data-back-arrow` is left the way the arrow leaves it, one step at a time,
 * and `data-back-asks` on that arrow makes the swipe (not the arrow) ask first.
 */

/** How far the finger has to have come when it lets go. */
export const swipeNeeds = (width: number): number => Math.round(Math.min(420, width * 0.45));

/** 0..1 of the way there. */
export const swipeProgress = (dx: number, width: number): number => Math.max(0, Math.min(1, dx / swipeNeeds(width)));

/**
 * The back arrow of the page on top. `null`: this screen has none, so the app's usual back applies.
 * `"covered"`: there is one but something else lies over it, so the swipe leaves everything alone.
 */
export function backArrow(doc: Document): HTMLElement | "covered" | null {
  const all = [...doc.querySelectorAll<HTMLElement>("[data-back-arrow]")];
  if (!all.length) return null;
  for (const el of all.reverse()) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const top = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (top && el.contains(top)) return el;
  }
  return "covered";
}

/** A back swipe starts this close to the left edge; things that are dragged leave that strip to it. */
export const EDGE_ZONE_PX = 28;
