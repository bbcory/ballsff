/**
 * Career: another number (293). Before a new pro season, which also covers a move to a new team, he may take one of the free
 * ones. Football's fit his spot, basketball's popular ones come first, nobody is offered 62, and a shirt already hanging in
 * his room keeps the number he wore there. New look only. Pure.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { CareerPos, CareerSport, FiledFact, Todo } from "./contract";
import { fits } from "./numbers";

export const NUMBER_CHOICE = { on: true };
export const numberOn = () => NUMBER_CHOICE.on && arcadeOn();

const POPULAR = [0, 1, 3, 5, 11, 23, 2, 4, 7, 8, 9, 10, 12, 13, 15, 20, 21, 22, 24, 25, 30, 32, 33, 34, 35, 55, 14, 31, 41, 45];
const SHOWN = 8;

/** Up to eight free numbers for his spot. */
export function freeNumbers(sport: CareerSport, pos: CareerPos, mine: string, taken: ReadonlySet<string>): string[] {
  const all = sport === "nba" ? [...POPULAR, ...Array.from({ length: 100 }, (_, i) => i).filter((n) => !POPULAR.includes(n))] : Array.from({ length: 100 }, (_, i) => i);
  const free = all.map(String).filter((n) => n !== "62" && n !== mine && !taken.has(n) && fits(sport, pos, "pro", n));
  if (sport === "nba") return free.slice(0, SHOWN);
  // (Spread over his position's range rather than the first eight in a row.)
  const step = Math.max(1, free.length / SHOWN);
  return free.filter((_, i) => Math.floor(i / step) !== Math.floor((i - 1) / step)).slice(0, SHOWN);
}

/** The choice, offered beside training camp. `wearer`: a teammate who has his number. */
export function numberTodo(id: string, sport: CareerSport, pos: CareerPos, mine: string, taken: ReadonlySet<string>, wearer?: string): Todo[] {
  const free = freeNumbers(sport, pos, mine, taken);
  if (!free.length) return [];
  const note = wearer ? `${wearer} wears ${mine} here, and isn't giving it up.` : `You wear ${mine}. These are free.`;
  return [{ id, kind: "decision", title: "Your number", note, options: [{ id: "keep", label: `Stay with ${mine}` }, ...free.map((n) => ({ id: n, label: `Number ${n}` }))] }];
}

/** Said once when he changes: the old number, and the first season in the new one (his hanging shirts read it). */
export const numberFact = (from: string, to: string, season: number) => ({ k: "number", v: `${from}:${season}`, t: `Switched from ${from} to ${to}` });

/** The number he wore in `season`, from today's and the changes on file. */
export function numberIn(season: number, today: string, facts: readonly Pick<FiledFact, "k" | "v">[]): string {
  const next = facts
    .filter((f) => f.k === "number")
    .map((f) => String(f.v).split(":"))
    .filter(([, from]) => Number(from) > season)
    .sort((a, b) => Number(a[1]) - Number(b[1]))[0];
  return next?.[0] ?? today;
}
