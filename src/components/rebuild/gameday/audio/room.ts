/** What a place adds to a sound: its echo. Built as numbers, so the phone (mix.ts) and the listening files (scripts/sound/tape.ts) have the same one. */
import { dice } from "./bodies";
import type { Venue } from "./ear";

/** How much of the echo there is beside the sound itself, and how strong the people's murmur is (against a sound at full). */
export const ROOM: Record<Venue, { wet: number; murmur: number }> = {
  arena: { wet: 0.2, murmur: 0.007 },
  gym: { wet: 0.3, murmur: 0.003 },
  empty: { wet: 0.32, murmur: 0 },
  // (Outdoors nothing comes back.)
  cage: { wet: 0, murmur: 0.002 },
  shore: { wet: 0, murmur: 0 },
  lot: { wet: 0, murmur: 0.002 },
  stadium: { wet: 0.11, murmur: 0.006 },
};
/** The echo itself, at `rate` a second. Null outdoors. */
export function echo(v: Venue, rate: number): Float32Array | null {
  if (!ROOM[v].wet) return null;
  const r = dice(41);
  // Seconds until it has gone, seconds before the first of it, how dull it is (0 to 1).
  const [T, first, dull] =
    v === "stadium"
      ? [0.75, 0.11, 0.86]
      : v === "arena"
        ? [0.85, 0.028, 0.72]
        : v === "gym"
          ? [0.6, 0.012, 0.5]
          : [0.75, 0.014, 0.45];
  const o = new Float32Array(Math.round((T + first) * rate));
  let y = 0;
  let sum = 0;
  for (let i = Math.round(first * rate); i < o.length; i++) {
    const t = i / rate - first;
    y += (r() * 2 - 1 - y) * (1 - dull);
    // (The stands of a stadium answer one after another; a hall all at once.)
    const lumps =
      v === "stadium" ? 0.25 + 0.75 * Math.max(0, Math.cos(2 * Math.PI * t * 7.5)) ** 4 : 1;
    o[i] = y * Math.exp((-6.9 * t) / T) * lumps;
    sum += o[i]! * o[i]!;
  }
  const k = 1 / Math.sqrt(sum || 1);
  for (let i = 0; i < o.length; i++) o[i]! *= k;
  return o;
}
