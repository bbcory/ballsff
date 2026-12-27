/**
 * City · PACK DAY, what there is to know without drawing it (pack-room.ts draws it). Looks only: five of the Park's own forty men, the same five all day. Nothing is given,
 * nothing is spent, nothing is left to luck and no card is rarer than another.
 */
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";

export interface Card {
  id: string;
  n: string;
  j: string;
  team: string;
  c: string;
  c2: string;
}
export const ALL: readonly Card[] = FOOTBALL_TEAMS.flatMap((t) => t.men.map((m) => ({ id: m.id, n: m.n, j: m.j, team: t.name, c: t.c, c2: t.c2 })));
export const HAND = 5;
/** The day, as a number that goes up at midnight where the phone is. */
export const dayOf = (now: Date): number => Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
/** Today's five. `again`: how many packs he has looked at already today; each is another five. */
export const five = (day: number, again = 0): Card[] => Array.from({ length: HAND }, (_, i) => ALL[(day * 7 + again * HAND * 11 + i * 11) % ALL.length]!);
/** How far across the top it has to be torn before it comes open. */
export const TORN = 0.82;
/** The tear after the finger is at `x` of the pack's width: it never closes again. */
export const tear = (was: number, x: number): number => Math.max(was, Math.min(1, Math.max(0, x)));
/** How long a card waits before it turns (milliseconds): the last one a beat longer. */
export const waits = (turned: number): number => (turned === HAND - 1 ? 520 : 0);
