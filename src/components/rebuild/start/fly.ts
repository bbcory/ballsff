/**
 * A team that is on the page already when its game is started (its helmet or ball) is not shown a second time: that very one flies from its place into its half,
 * and on the way back to its place again. Found by its picture, so no page has to say anything.
 */
import type { SportKey } from "@/lib/rebuild/app";
import { objectSrc } from "../app/stage";

/** Smaller ones (in lists, on chips) stay where they are. Pixels. */
const LEAST = 84;
export interface Found {
  el: HTMLImageElement;
  /** The picture it has there: on the page a helmet may look the other way. */
  src: string;
  /** Its middle and how wide it is, in pixels of the glass. */
  x: number;
  y: number;
  w: number;
}
export function findTeam(sport: SportKey, ab: string | undefined): Found | null {
  if (!ab || typeof document === "undefined") return null;
  const names = [objectSrc(sport, ab, true), objectSrc(sport, ab, false)];
  let best: Found | null = null;
  for (const el of document.querySelectorAll<HTMLImageElement>("img.rx-obj")) {
    const src = names.find((n) => el.getAttribute("src") === n);
    if (!src || el.closest(".gs-root")) continue;
    const r = el.getBoundingClientRect(), [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (r.width < LEAST || x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue;
    if (!best || r.width > best.w) best = { el, src, x, y, w: r.width };
  }
  return best;
}
/** The way between the place on the page and its own, for something whose middle is at `r` and which stands in something drawn `big` times its size. */
export function flight(f: Pick<Found, "x" | "y" | "w">, r: { left: number; top: number; width: number; height: number }, big: number, turnsRound: boolean): { transform: string }[] {
  const x = (f.x - r.left - r.width / 2) / big, y = (f.y - r.top - r.height / 2) / big, k = f.w / r.width, m = (1 + k) / 2;
  const there = `translate(${x}px, ${y}px) scale(${k}, ${k})`, here = "translate(0px, 0px) scale(1, 1)";
  // (It looks the other way there: it turns round on its way, and is its other picture from the middle on.)
  return turnsRound ? [{ transform: there }, { transform: `translate(${x / 2}px, ${y / 2}px) scale(0.02, ${m})` }, { transform: here }] : [{ transform: there }, { transform: here }];
}
