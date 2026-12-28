/**
 * Career, the new story, in the town: a scene that has a real place in the City may be played there. Which scenes, where they wait, and what he
 * answered. Nothing is ever only in the town: a scene stays in `save.story.queue` until it is answered, here or in the career.
 *
 * The town never writes a career. It leaves a small note on this phone, and the career takes it up the next time it opens (`takeUp`), through the
 * same door as an answer given on the career's own screen.
 */
import type { CareerSave } from "../contract";
import type { TaleShow } from "./engine";

export type TownRoom = "FRESH CUTS";
/** The scenes that have a place in the town: the room, and what is said about it at the door. */
export const IN_TOWN: Readonly<Record<string, { room: TownRoom; line: string }>> = {
  "nba.town.two-chairs": { room: "FRESH CUTS", line: "they're talking about you" },
};
/** An answer given in the town. */
export interface TownAnswer { sport: string; slot: number; seed: number; id: string; pick: string }
export interface TownScene { of: Omit<TownAnswer, "id" | "pick">; show: TaleShow; room: TownRoom; line: string }
type Save = Pick<CareerSave, "sport" | "slot" | "seed" | "story" | "storyMode" | "tale">;

const same = (a: Omit<TownAnswer, "id" | "pick">, s: Save) => a.sport === s.sport && a.slot === s.slot && a.seed === s.seed;
const tales = (s: Save) => s.story.queue.filter((q): q is TaleShow => "tale" in q);

/** The scene that waits for him in the town, if one does. One he has answered there already doesn't wait any more. */
export function waitingInTown(save: Save | null | undefined, told: readonly TownAnswer[] = []): TownScene | null {
  if (!save || save.storyMode === "off" || !save.tale) return null;
  for (const show of tales(save)) {
    const at = IN_TOWN[show.id];
    if (at && show.choices?.length && !told.some((a) => a.id === show.id && same(a, save))) return { of: { sport: save.sport, slot: save.slot, seed: save.seed }, show, ...at };
  }
  return null;
}
/** What the barber wrote on the mirror stays there for good: the shop's last scene has him leave it, whatever he is told. */
export const soapOnMirror = (save: Save | null | undefined, told: readonly TownAnswer[] = []): boolean =>
  !!save?.tale && (save.tale.seen["nba.town.two-chairs"]?.pick === "alright" || told.some((a) => a.id === "nba.town.two-chairs" && a.pick === "alright" && same(a, save)));

/** The answers given in the town, put into the career. `done`: those of this career, which need not be kept any longer. */
export function takeUp(save: CareerSave, told: readonly TownAnswer[], reply: (s: CareerSave, id: string, pick: string) => CareerSave): { save: CareerSave; done: TownAnswer[] } {
  const done = told.filter((a) => same(a, save));
  let s = save;
  // (Answered in the career meanwhile: that answer stands.)
  for (const a of done) if (tales(s).some((q) => q.id === a.id && q.choices?.some((c) => c.id === a.pick))) s = reply(s, a.id, a.pick);
  return { save: s, done };
}

const KEY = "bb-town-said";
const isAnswer = (a: unknown): a is TownAnswer => {
  const x = a as TownAnswer | null;
  return !!x && typeof x.sport === "string" && typeof x.slot === "number" && typeof x.seed === "number" && typeof x.id === "string" && typeof x.pick === "string";
};
export function toldInTown(): TownAnswer[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter(isAnswer) : [];
  } catch {
    return [];
  }
}
const put = (list: TownAnswer[]) => {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    // (No room on the phone: the scene waits in the career, as if he had not been asked.)
  }
};
const is = (a: TownAnswer) => (b: TownAnswer) => a.id === b.id && a.sport === b.sport && a.slot === b.slot && a.seed === b.seed;
export const tellTown = (a: TownAnswer) => put([...toldInTown().filter((b) => !is(a)(b)), a]);
export const forget = (done: readonly TownAnswer[]) => put(toldInTown().filter((b) => !done.some((a) => is(a)(b))));
