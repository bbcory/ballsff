/**
 * Career · gear he has to earn, both sports. A locked option says in words how it opens (`locked` in the worlds' gear lists); here is what those words
 * mean, read from what has happened in his career so far, so a career that earned something long ago has it too.
 */
import type { Fact, GearSlot } from "./contract";

type Told = Pick<Fact, "k" | "v">;
/** The small honors that aren't "a major award" (football's ids: the freshman team, the awards of a week). */
const SMALL = new Set<unknown>(["fresh", "opow", "dpow", "rpow"]);
const some = (test: (f: Told) => boolean) => (facts: readonly Told[]) => facts.some(test);
/** By the words on the lock. (gear-open.test.ts: every lock in both lists is here.) */
export const EARNED: Record<string, (facts: readonly Told[]) => boolean> = {
  "Win a rivalry game": some((f) => f.k === "game.rival" && (f.v === "won" || f.v === "win")),
  "Win a conference title": some((f) => f.k === "title" && (f.v === "conf" || f.v === "national" || f.v === "pro")),
  "Win a title": some((f) => f.k === "title" && (f.v === "national" || f.v === "pro" || f.v === "conf")),
  "Win a major award": some((f) => f.k === "mvp" || (f.k === "award" && !SMALL.has(f.v))),
  "Make a Pro Bowl": some((f) => f.k === "allstar"),
  "Do a sponsor shoot": some((f) => f.k === "sponsor"),
  "Win an MVP or a national player of the year award": some((f) => f.k === "mvp" || (f.k === "award" && f.v === "npoy")),
};
const earned = (words: string | undefined, facts: readonly Told[]) => !!words && !!EARNED[words]?.(facts);

/** The list as he may use it: what he has earned has no lock on it any more. */
export function gearFor(slots: GearSlot[], facts: readonly Told[], /** What the admin opened or locked, by "slot:option". */ given: Record<string, boolean> = {}): GearSlot[] {
  return slots.map((s) => ({
    ...s,
    ...(s.options
      ? {
          options: s.options.map((o) => {
            const set = given[`${s.k}:${o.id}`];
            if (set === false) return { ...o, locked: "Locked by the admin" };
            return set || earned(o.locked, facts) ? { id: o.id, name: o.name } : o;
          }),
        }
      : {}),
  }));
}
const end = (t: string) => t.toLowerCase().split(" ").at(-1)!;
/** "Gold gloves" says what it is; "Chrome" needs "(helmet finish)". */
const said = (name: string, slot: string) => (end(name).includes(end(slot)) || end(slot).includes(end(name)) ? name : `${name} (${slot.toLowerCase()})`);
/** Everything he has opened, as "slot:option", and what each is called. */
export const openGear = (slots: GearSlot[], facts: readonly Told[]) => slots.flatMap((s) => (s.options ?? []).filter((o) => earned(o.locked, facts)).map((o) => ({ id: `${s.k}:${o.id}`, name: said(o.name, s.name) })));
/** What he hasn't been told about yet, in one line, and the new list of what he knows. Nothing new: null. */
export function newGear(slots: GearSlot[], facts: readonly Told[], told: readonly string[]): { say: string; told: string[] } | null {
  const fresh = openGear(slots, facts).filter((x) => !told.includes(x.id));
  if (!fresh.length) return null;
  const names = fresh.map((x) => x.name), last = names.pop()!;
  return { say: `New to wear: ${names.length ? `${names.join(", ")} and ${last}` : last}. Under Player, Look and gear.`, told: [...told, ...fresh.map((x) => x.id)] };
}
