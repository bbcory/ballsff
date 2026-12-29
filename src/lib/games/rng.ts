/**
 * Seeded randomness for Games. Every run is one 32-bit seed: the same seed and
 * the same choices always produce the same spins and the same season, so the
 * server can replay a run exactly (no trusting the phone) and a Daily is the
 * same puzzle for everyone.
 */

/** FNV-1a hash of a string to an unsigned 32-bit number. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mix two numbers into a new seed (for child streams like "season of run X"). */
export function mixSeed(a: number, b: number | string): number {
  const bb = typeof b === "string" ? hashString(b) : b >>> 0;
  let h = (a ^ Math.imul(bb, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [0, n). */
  int(n: number): number;
  /** Random item (array must not be empty). */
  pick<T>(items: readonly T[]): T;
  /** Standard normal draw. */
  normal(): number;
  /** Shuffled copy. */
  shuffle<T>(items: readonly T[]): T[];
  /** Another one that goes on exactly as this one would from here, without using any of it up. */
  copy?(): Rng;
  /** Where it is: `makeRng` of this goes on from here (for a game written down and picked up again). */
  at?(): number;
}

/** Small fast PRNG (mulberry32). Plenty for game spins, not for security. */
export function makeRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n: number) => Math.floor(next() * Math.max(1, n));
  return {
    copy: () => makeRng(s),
    at: () => s,
    next,
    int,
    pick: <T,>(items: readonly T[]) => items[int(items.length)] as T,
    normal: () => {
      const u = Math.max(1e-12, next());
      const v = next();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    shuffle: <T,>(items: readonly T[]) => {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(i + 1);
        [out[i], out[j]] = [out[j] as T, out[i] as T];
      }
      return out;
    },
  };
}

/** Seed for a Daily: the same for everyone on that Eastern day. */
export function dailySeed(day: string, game: string, sport: string): number {
  return hashString(`bb-games|${day}|${game}|${sport}`);
}

/** A fresh seed for an Unlimited run (server makes these with crypto; this is the client fallback). */
export function freshSeed(): number {
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint32Array) => Uint32Array } }).crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0] ?? 1;
  return Math.floor(Math.random() * 4294967295) >>> 0;
}
