/**
 * Career story · what waits to be read never piles up (Cory, Dec 28: no nagging). At most three: what the main story turns on
 * stays while its chapter lasts (so a chapter full of them can be more than three), everyday ones go first. One that passes just goes: nothing is answered, so nothing is gained,
 * lost or later spoken of as if he had. A career that already has a pile loses one of the old ones a game. One a day: after he answers one,
 * the others that waited stay back until the career moves on. At retirement, what belonged to the playing days goes before the last chapter.
 */
import type { CareerSave, Stage } from "../contract";
import type { Played } from "../story/types";
import { isTale } from "./engine";
import { seasonOf } from "./season";
import type { Moment, TalePack } from "./types";
import { CAMP } from "./gap";

export const WAITING = 3;
/** The step the rule began at, in a career's own notes: what waited before it goes slowly. */
const SINCE = "base.waiting";

/** The chapter now, and the step it began at. */
const CH = "base.chapter", CH_AT = "base.chapterAt";
const chapterNow = (s: CareerSave, stage: Stage) => (stage === "retired" ? "end" : (seasonOf(s.tale)?.ch ?? (stage === "predraft" ? "call" : "before")));

/** Does the story still turn on this one? `from`: when this chapter began; what came before it belongs to a chapter that is over. */
function holds(m: Moment | undefined, q: Played, s: CareerSave, stage: Stage, from: number): boolean {
  if (!m || !m.stage.includes(stage) || q.at < from) return false;
  if (m.must || m.closes || m.tag?.then) return true;
  return m.tag?.for === "chapter" && [m.tag.chapter].flat().includes(seasonOf(s.tale)?.ch);
}

/** The step he last read a scene at. */
const READ = "base.read";
export const answered = (s: CareerSave): CareerSave => (s.tale ? { ...s, tale: { ...s.tale, notes: { ...s.tale.notes, [READ]: s.story.step } } } : s);
/** Is it offered now? Not when he has read one since the career last moved and this one had already waited. (Draft night and camp come together: they are one stretch.) */
export const offered = (s: CareerSave, q: Played): boolean => !isTale(q) || CAMP.test(q.id) || q.at >= s.story.step || s.tale?.notes[READ] !== s.story.step;

/** The queue kept short. `game`: a game has just gone by, which is when one of an old pile may go. */
export function thin(packs: readonly (TalePack | undefined)[], save: CareerSave, stage: Stage, game: boolean): CareerSave {
  if (!save.tale) return save;
  const began = save.tale.notes[SINCE];
  const since = typeof began === "number" ? began : save.story.step;
  const moments = new Map(packs.flatMap((p) => p?.moments ?? []).map((m) => [m.id, m]));
  const chapter = chapterNow(save, stage), was = save.tale.notes[CH], at = save.tale.notes[CH_AT];
  // (The step's own new scenes are the new chapter's: they carry the step it began at.)
  const from = was === chapter ? Number(at ?? 0) : was === undefined ? 0 : save.story.step;
  const kept = (q: Played) => isTale(q) && holds(moments.get(q.id), q, save, stage, from);
  const queue = save.story.queue;
  const gone = new Set<Played>(stage === "retired" ? queue.filter((q) => isTale(q) && !moments.get(q.id)?.stage.includes("retired")) : []);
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
  const notes = began === since && was === chapter ? save.tale.notes : { ...save.tale.notes, [SINCE]: since, [CH]: chapter, [CH_AT]: from };
  if (!gone.size) return notes === save.tale.notes ? save : { ...save, tale: { ...save.tale, notes } };
  const ids = new Set([...gone].map((q) => q.id));
  return { ...save, tale: { ...save.tale, notes, open: save.tale.open.filter((id) => !ids.has(id)) }, story: { ...save.story, queue: queue.filter((q) => !gone.has(q)) } };
}
