/**
 * How your own player looks where he stands (alive.ts), from what the career really knows: how his last games went this season, and how worn down he is.
 * Nothing played yet, or nothing on the calendar: he is just himself.
 */
import type { Mood } from "@/components/rebuild/athlete/mood";

export interface Feeling {
  /** His face as he stands there, and when he sees who is watching: a mood and how much of it. */
  rest: [Mood, number];
  hello: [Mood, number];
  /** 0…1: he breathes deeper, his shoulders hang, he does less. */
  tired: number;
}
export const HIMSELF: Feeling = { rest: ["calm", 1], hello: ["smile", 0.6], tired: 0 };

/** Worn down from here on, and as much as it gets (`wear`, 0…100). */
const [WORN, SPENT] = [55, 90];
/** A tie is neither: it says nothing. */
const tied = (r: string) => {
  const n = r.match(/\d+/g);
  return !!n && n.length >= 2 && n[0] === n[1];
};
export function howHeFeels(games: readonly { result?: string; won?: boolean }[], wear: number): Feeling {
  const tired = Math.min(1, Math.max(0, (wear - WORN) / (SPENT - WORN)));
  const played = games.filter((g) => g.result && g.won !== undefined), last = played.at(-1);
  if (!last || tied(last.result!)) return { ...HIMSELF, tired };
  let row = 0;
  for (let i = played.length - 1; i >= 0 && played[i]!.won === last.won && !tied(played[i]!.result!); i--) row++;
  const much = row >= 3 ? 1 : 0;
  return last.won ? { rest: ["smile", 0.45 + 0.2 * much], hello: ["smile", 0.85 + 0.15 * much], tired } : { rest: ["sad", 0.35 + 0.2 * much], hello: ["sad", 0.15], tired };
}
