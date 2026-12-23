/**
 * Rebuild NBA · Gameday — real recorded movement for the player rig. The recordings are cut into loops (walk, jog,
 * run, dribble, slide, backpedal) and single moves (a jump shot, two crossovers) by scripts/rebuild-nba/mocap; this
 * file only looks them up and mixes them. Everything is in the rig's own player space, in heights, so the same
 * numbers fit a 6'0" guard and a 7'2" center.
 */
import { MO_CLIPS, MO_LAYOUT } from "./mocap-data";

export type ClipId = keyof typeof MO_CLIPS;
export const MO_N = MO_LAYOUT.length;
type Key = (typeof MO_LAYOUT)[number];
const at = Object.fromEntries(MO_LAYOUT.map((k, i) => [k, i])) as Record<Key, number>;
/** Where each number sits in a pose. */
export const M = at;

/** For the mirrored pose: which slot each slot is read from, and its sign. */
const FLIP: [number, number][] = MO_LAYOUT.map((k) => {
  if (k === "hy" || k === "hp" || k === "cp") return [at[k], 1];
  if (k === "hw" || k === "hr" || k === "cw" || k === "cr") return [at[k], -1];
  const other = (k[0]! + (k[1] === "R" ? "L" : "R") + k.slice(2)) as Key;
  return [at[other], k[0] === "t" || k.endsWith("x") ? -1 : 1];
});

const CLIP = Object.fromEntries(Object.entries(MO_CLIPS).map(([k, c]) => [k, { ...c, f: Float32Array.from(c.d, (x) => x / 1000) }])) as unknown as Record<ClipId, { T: number; vx: number; vz: number; n: number; f: Float32Array }>;

/** How far one full stride of a loop carries him, in heights. */
export const strideOf = (id: ClipId) => {
  const c = CLIP[id];
  return Math.hypot(c.vx, c.vz) * c.T;
};

/** Add `w` of a clip at `u` (0…1) into a pose. Loops wrap; single moves stop at their ends. */
export function addClip(out: Float32Array, id: ClipId, u: number, w: number, mirror = false, wrap = true) {
  const c = CLIP[id];
  let i = 0;
  let j = 0;
  let f = 0;
  if (c.n > 1) {
    // A mirrored loop leads with the other foot, so it starts half a stride later to stay in step with the rest.
    const p = wrap ? (((u + (mirror ? 0.5 : 0)) % 1) + 1) % 1 * c.n : Math.max(0, Math.min(1, u)) * (c.n - 1);
    i = Math.min(c.n - 1, Math.floor(p));
    f = p - i;
    j = wrap ? (i + 1) % c.n : Math.min(c.n - 1, i + 1);
  }
  const a = i * MO_N;
  const b = j * MO_N;
  for (let k = 0; k < MO_N; k++) {
    if (mirror) {
      const [s, g] = FLIP[k]!;
      out[k] = out[k]! + w * g * (c.f[a + s]! * (1 - f) + c.f[b + s]! * f);
    } else out[k] = out[k]! + w * (c.f[a + k]! * (1 - f) + c.f[b + k]! * f);
  }
}

type Body = (typeof import("./body-data"))["BODY"];
let body: Body | null = null;
let asked = false;
export const bodyFile = () => body;
/** The new players are wanted and their bodies have arrived (they are only downloaded by phones that ask for them). */
export function realReady(): boolean {
  if (!newPlayers()) return false;
  if (body) return true;
  if (!asked) {
    asked = true;
    import("./body-data").then(
      (m) => void (body = m.BODY),
      // No signal: he plays with the classic ones, and it asks again shortly.
      () => void setTimeout(() => (asked = false), 4000),
    );
  }
  return false;
}

const KEY = "bb-hoop-players";
/** A career game always uses the new players (his look and gear only show on them). On while its screen is up. */
let forced = false;
export function forceNewPlayers(on: boolean) {
  forced = on;
}
/** The new players (recorded movement and the new bodies) are a choice on this phone until they are signed off. */
let picked: boolean | null = null;
export function newPlayers(): boolean {
  if (forced) return true;
  if (picked !== null) return picked;
  try {
    return (picked = localStorage.getItem(KEY) === "new");
  } catch {
    return (picked = false);
  }
}
export function setNewPlayers(on: boolean) {
  picked = on;
  try {
    localStorage.setItem(KEY, on ? "new" : "classic");
  } catch {
    /* private mode */
  }
}

/** The new bodies, downloaded (for a screen that shows one player, whatever the games are set to). */
export async function loadBodies(): Promise<void> {
  body ??= (await import("./body-data")).BODY;
}
/** Makes something as one of the new players without touching what this phone's games are set to. Call loadBodies first. */
export function asNewPlayer<T>(make: () => T): T {
  const was = picked;
  picked = true;
  try {
    return make();
  } finally {
    picked = was;
  }
}
