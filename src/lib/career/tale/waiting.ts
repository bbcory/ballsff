/**
 * Career story · what waits to be read never piles up (Cory, Dec 28: no nagging). At most three: what the main story turns on
 * stays while its chapter lasts, everyday ones go first. One that passes just goes: nothing is answered, so nothing is gained,
 * lost or later spoken of as if he had. A career that already has a pile loses one of the old ones a game.
 */
import type { CareerSave, Stage } from "../contract";
import type { Played } from "../story/types";
import { isTale } from "./engine";
import { seasonOf } from "./season";
import type { Moment, TalePack } from "./types";

export const WAITING = 3;
/** The step the rule began at, in a career's own notes: what waited before it goes slowly. */
const SINCE = "base.waiting";

/** Does the story still turn on this one? */
function holds(m: Moment | undefined, s: CareerSave, stage: Stage): boolean {
  if (!m || !m.stage.includes(stage)) return false;
  if (m.must || m.closes || m.tag?.then) return true;
  return m.tag?.for === "chapter" && [m.tag.chapter].flat().includes(seasonOf(s.tale)?.ch);
}

/** The queue kept short. `game`: a game has just gone by, which is when one of an old pile may go. */
export function thin(packs: readonly (TalePack | undefined)[], save: CareerSave, stage: Stage, game: boolean): CareerSave {
  if (!save.tale) return save;
  const began = save.tale.notes[SINCE];
  const since = typeof began === "number" ? began : save.story.step;
  const moments = new Map(packs.flatMap((p) => p?.moments ?? []).map((m) => [m.id, m]));
  const kept = (q: Played) => isTale(q) && holds(moments.get(q.id), save, stage);
  const queue = save.story.queue;
  const gone = new Set<Played>();
  // (What has come under the rule: the oldest everyday ones first, until three wait.)
  let over = queue.filter((q) => q.at >= since).length - WAITING;
  for (const q of queue) {
    if (over <= 0) break;
    if (q.at < since || kept(q)) continue;
    gone.add(q);
    over--;
  }
  if (game) {
    const old = queue.find((q) => q.at < since && !kept(q));
    if (old && queue.length > WAITING) gone.add(old);
  }
  const notes = began === since ? save.tale.notes : { ...save.tale.notes, [SINCE]: since };
  if (!gone.size) return notes === save.tale.notes ? save : { ...save, tale: { ...save.tale, notes } };
  const ids = new Set([...gone].map((q) => q.id));
  return { ...save, tale: { ...save.tale, notes, open: save.tale.open.filter((id) => !ids.has(id)) }, story: { ...save.story, queue: queue.filter((q) => !gone.has(q)) } };
}
