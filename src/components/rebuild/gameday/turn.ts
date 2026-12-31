/**
 * Which way the game lies on a screen that stays upright (Cory, Dec 26, 2026: "I should be able to hold my phone the
 * opposite way and it flip the screen, and if I have portrait lock then it locks it").
 *
 * A phone that turns its own screen needs none of this. On one that doesn't, the phone's tilt says which long side is
 * up. A web page can't see the phone's own rotation lock, so the pause menu has one: flip it by hand and it stays.
 * iPhone gives the tilt only after a yes, and only when asked inside a tap: asked once, never again after a no.
 * Behind the arcade switch: with it off the game lies the one way it always did.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

/** 1: the game's top is at the phone's right side (turned to the left). -1: at its left side. */
export type Way = 1 | -1;
type Box = { left: number; top: number; right: number; width: number; height: number };
interface Kept {
  way: Way;
  /** Turns with the phone; off once he flipped it by hand or said so. */
  auto: boolean;
  /** iPhone's question was answered with no. */
  no: boolean;
}
const KEY = "bb.turn.v1";
/** How surely a side has to be up, and for how long, before the picture turns. */
const SURE = 0.5;
const HOLD = 300;

let kept: Kept | null = null;
const hear = new Set<() => void>();
function read(): Kept {
  if (kept) return kept;
  const plain: Kept = { way: 1, auto: true, no: false };
  if (typeof window === "undefined") return plain;
  try {
    const p = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Kept>;
    kept = { way: p.way === -1 ? -1 : 1, auto: p.auto !== false, no: p.no === true };
  } catch {
    kept = plain;
  }
  return kept;
}
function write(next: Partial<Kept>) {
  kept = { ...read(), ...next };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* private mode */
  }
  hear.forEach((f) => f());
}

export const way = (): Way => (typeof window !== "undefined" && arcadeOn() ? read().way : 1);
export const turnsAlone = (): boolean => read().auto;
export const onTurn = (f: () => void) => {
  hear.add(f);
  return () => void hear.delete(f);
};
/** Flipped by hand: it stays that way. */
export const flip = () => write({ way: read().way === 1 ? -1 : 1, auto: false });

/** Turned that way by the phone itself, as a game starts. */
export const turnTo = (to: Way) => write({ way: to });

/** Which way the phone is held, from its tilt; null while it is upright or flat. Both sides are the phone's own, not the screen's. */
export function wayOf(beta: number, gamma: number): Way | null {
  const b = (beta * Math.PI) / 180;
  const g = (gamma * Math.PI) / 180;
  const right = -Math.cos(b) * Math.sin(g);
  const top = Math.sin(b);
  if (Math.abs(right) < SURE || Math.abs(right) < Math.abs(top)) return null;
  return right > 0 ? 1 : -1;
}

/** A touch at the real screen's x and y, in the game's own. */
export function turnedXY(to: Way, x: number, y: number, r: Box): [number, number, number, number] {
  return to === 1 ? [y - r.top, r.right - x, r.height, r.width] : [r.top + r.height - y, x - r.left, r.height, r.width];
}
export const turnedDelta = (to: Way, dx: number, dy: number): [number, number] => (to === 1 ? [dy, -dx] : [-dy, dx]);
/** The style that lays a wide box over an upright screen of w by h. */
export const turnedStyle = (to: Way, w: number, h: number) => ({
  top: 0,
  left: 0,
  width: h,
  height: w,
  transformOrigin: "top left",
  transform: to === 1 ? `translateX(${w}px) rotate(90deg)` : `translateY(${h}px) rotate(-90deg)`,
});

type Asks = { requestPermission?: () => Promise<string> };
const asks = () => (typeof window === "undefined" ? undefined : (window as unknown as { DeviceOrientationEvent?: Asks }).DeviceOrientationEvent);
let asked = false;
/** Call inside a tap. Only iPhone asks anything, and only once a visit. */
export function askTilt() {
  const d = asks();
  if (asked || !d?.requestPermission || !arcadeOn() || !read().auto || read().no) return;
  asked = true;
  d.requestPermission().then(
    (r) => write({ no: r !== "granted" }),
    () => void (asked = false),
  );
}
/**
 * Whether iPhone would still have to ask. (Called outside a tap: where he said yes before it answers yes without a question, and only where it would have
 * to show one it refuses. So nothing is ever shown by this.)
 */
/** Known at once, without asking the phone: there is nothing to ask. */
export const tiltSettled = (): boolean => asked || !asks()?.requestPermission || !arcadeOn() || !read().auto || !!read().no;
export async function tiltOpen(): Promise<boolean> {
  const d = asks();
  if (tiltSettled() || !d?.requestPermission) return false;
  try {
    const r = await d.requestPermission();
    asked = true;
    write({ no: r !== "granted" });
    return false;
  } catch {
    return true;
  }
}
/** "No, I'll tap": never asked again. "Turns with your phone" in the pause menu asks once more. */
export const noTilt = () => write({ no: true });
/** "Turns with your phone" in the pause menu: on asks iPhone again, off keeps it as it lies. */
export function setTurnsAlone(auto: boolean) {
  write(auto ? { auto, no: false } : { auto });
  if (auto) {
    asked = false;
    askTilt();
  }
}

/** Follow the phone while a game is up. */
export function followPhone(): () => void {
  if (!arcadeOn()) return () => undefined;
  let want: Way | null = null;
  let since = 0;
  const on = (e: DeviceOrientationEvent) => {
    if (e.beta == null || e.gamma == null || !read().auto) return;
    const to = wayOf(e.beta, e.gamma);
    if (to === null || to === read().way) return void (want = null);
    const now = Date.now();
    if (to !== want) [want, since] = [to, now];
    else if (now - since >= HOLD) {
      want = null;
      write({ way: to });
    }
  };
  window.addEventListener("deviceorientation", on);
  return () => window.removeEventListener("deviceorientation", on);
}
