/**
 * The City, what is heard close by him (Game sounds): his own steps, taken from his feet in the picture and never from a clock, so they stay
 * right with any walk; what he walks on; and the sound starting by itself where the app's Sound setting is on. All made here, nothing loaded.
 *
 * A street that walks him calls two things: `feet.see(body, speed, dt)` once a picture, after his body has moved, and plays what it gives back
 * (corner-sound.ts `foot`); `followSetting(sound, night)` once.
 */
import { BI } from "@/components/rebuild/athlete/athlete";
import { dice, RATE } from "@/components/rebuild/gameday/audio/bodies";

export type Floor = "pave" | "road" | "metal" | "wood" | "shop";

/** The covers in Coral Street's road and along its kerbs (corner-ground.ts draws them there). */
const LIDS = [
  [4, 4],
  [-5, -38],
  [6, -84],
  [-3, -128],
] as const;
/** What is under him on Coral Street, in its own feet (corner-scene.ts: the pavements are beyond 12 either side). */
export function floorAt(x: number, z: number, shop = false): Floor {
  if (shop) return "shop";
  if (LIDS.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 1.44)) return "metal";
  if (
    ((x >= -11.6 && x <= -10.2) || (x >= 10.2 && x <= 11.6)) &&
    [-2, -44, -120].some((k) => z >= k && z <= k + 2.6)
  )
    return "metal";
  return Math.abs(x) < 12 ? "road" : "pave";
}

/** A foot counts as up this far over where it stands (feet), and as down again this close to it. */
const UP = 0.16;
const DOWN = 0.07;
/** Slower than this he shuffles: nothing is heard. */
const SHUFFLE = 0.8;

export interface Step {
  /** 0 to 1: how hard it comes down, by how fast he goes. */
  hard: number;
  /** Which foot, a little to its side. */
  pan: number;
}

/** Watches two feet and says when one comes down. */
export class Feet {
  private low = [Infinity, Infinity];
  private up = [false, false];
  private since = [9, 9];
  /** How high each foot is over the ground he stands on, this picture. */
  step(heights: readonly [number, number], speed: number, dt: number): Step[] {
    const out: Step[] = [];
    if (dt <= 0) return out;
    for (const i of [0, 1] as const) {
      const h = heights[i];
      // (Where it stands is the lowest it has lately been; that is forgotten slowly, for a kerb.)
      this.low[i] = Math.min(h, this.low[i]! + dt * 0.25);
      this.since[i]! += dt;
      const over = h - this.low[i]!;
      if (over > UP) this.up[i] = true;
      else if (over < DOWN && this.up[i]) {
        this.up[i] = false;
        if (speed > SHUFFLE && this.since[i]! > 0.22) {
          this.since[i] = 0;
          out.push({ hard: Math.min(1, speed / 16), pan: i ? -0.08 : 0.08 });
        }
      }
    }
    return out;
  }
  /** From his body as it is drawn: the two feet's heights over where he stands. */
  see(body: Body, speed: number, dt: number): Step[] {
    const y = body.root.position.y;
    const at = (b: number) => body.bones[b]!.matrixWorld.elements[13]! - y;
    return this.step([at(BI.footp), at(BI.footn)], speed, dt);
  }
}
/** As much of his body as is needed: the athlete has both. */
export interface Body {
  root: { position: { y: number } };
  bones: readonly { matrixWorld: { elements: ArrayLike<number> } }[];
}

/** One shoe on one ground, a few times over: a knock (what the ground is), grit or give over it. Peak 1. */
const MAKE: Record<
  Floor,
  { long: number; knock: number; ring: number; grit: number; bright: number; k: number }
> = {
  // (knock: its pitch in Hz; ring: how long it sounds, s; grit: how much noise against it; bright: the noise's top, Hz; k: how loud.)
  pave: { long: 0.09, knock: 190, ring: 0.014, grit: 0.7, bright: 3800, k: 1 },
  road: { long: 0.11, knock: 120, ring: 0.018, grit: 0.9, bright: 2300, k: 0.85 },
  metal: { long: 0.2, knock: 620, ring: 0.05, grit: 0.35, bright: 5200, k: 0.9 },
  wood: { long: 0.14, knock: 150, ring: 0.035, grit: 0.35, bright: 2600, k: 1 },
  shop: { long: 0.07, knock: 160, ring: 0.012, grit: 0.45, bright: 2000, k: 0.7 },
};
export const TAKES_OF_A_STEP = 4;
export function footfall(floor: Floor, take: number): Float32Array<ArrayBuffer> {
  const m = MAKE[floor];
  const r = dice(911 + take * 37 + floor.length * 5);
  const o = new Float32Array(Math.ceil(m.long * RATE));
  const hz = m.knock * (0.9 + r() * 0.2);
  const a = 1 - Math.exp((-2 * Math.PI * m.bright) / RATE);
  const b = 1 - Math.exp((-2 * Math.PI * 350) / RATE);
  let [lp, hp] = [0, 0];
  const heel = 0.55 + r() * 0.2;
  const toe = 0.018 + r() * 0.014;
  for (let i = 0; i < o.length; i++) {
    const t = i / RATE;
    lp += (r() * 2 - 1 - lp) * a;
    hp += (lp - hp) * b;
    // (Heel, then the rest of the shoe.)
    const scrape =
      heel * Math.exp(-t / 0.006) + (t > toe ? (1 - heel) * Math.exp(-(t - toe) / 0.016) : 0);
    const knock =
      Math.sin(2 * Math.PI * hz * t) * Math.exp(-t / m.ring) +
      (floor === "metal"
        ? 0.5 * Math.sin(2 * Math.PI * hz * 2.76 * t) * Math.exp(-t / (m.ring * 0.7))
        : 0);
    o[i] =
      (knock * 0.7 + (lp - hp) * m.grit * scrape * 3) *
      Math.min(1, t / 0.001) *
      Math.min(1, (o.length - i) / 200);
  }
  const top = o.reduce((v, x) => Math.max(v, Math.abs(x)), 1e-9);
  for (let i = 0; i < o.length; i++) o[i]! *= m.k / top;
  return o;
}

/** The app's own Sound setting (components/games/kit.tsx keeps it under this name). */
export function soundSetting(): boolean {
  try {
    return localStorage.getItem("bb-games-sound") !== "off";
  } catch {
    return true;
  }
}
/** In the app there is no button: from his first touch the town is heard, where the Sound setting is on. */
export function followSetting(
  sound: { playing: boolean; on(o: { night?: boolean }): void; gone(): void; ready?(): void },
  night: () => boolean,
) {
  const kinds = ["pointerup", "touchend", "keydown"];
  const first = () => {
    for (const e of kinds) window.removeEventListener(e, first, { capture: true });
    if (soundSetting() && !sound.playing) sound.on({ night: night() });
  };
  for (const e of kinds) window.addEventListener(e, first, { capture: true, passive: true });
  // (Building the phone's sound engine can hold the page for over a second: it is done here, under the loading, and the first tap only wakes it.)
  if (soundSetting()) sound.ready?.();
  window.addEventListener("pagehide", () => sound.gone());
}
