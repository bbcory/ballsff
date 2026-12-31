/**
 * Career · the next one remembers the last (new look). When a man retires, a small record of him is kept on this phone; a career started
 * afterwards, in the same sport, carries it and hears of him three times. Words and his number only: no rating moves. Pure but for the two
 * lines that read and write the phone.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { CareerSave, CareerSport } from "./contract";
import type { Played, Voice } from "./story/types";

export const BEFORE = { on: true };
export const beforeOn = () => BEFORE.on && arcadeOn();

export interface Before {
  name: string;
  num: string;
  /** The club that hung his number up, when one did. */
  hung?: string;
  hof: boolean;
}

const key = (sport: CareerSport) => `bb-career-before:${sport}`;
export function keepBefore(sport: CareerSport, b: Before) {
  try {
    localStorage.setItem(key(sport), JSON.stringify(b));
  } catch {
    /* (A phone with no room, or none to write on: the next one just hasn't heard of him.) */
  }
}
export function lastBefore(sport: CareerSport): Before | null {
  try {
    const b = JSON.parse(localStorage.getItem(key(sport)) ?? "null") as Before | null;
    return b && typeof b.name === "string" && typeof b.num === "string" ? b : null;
  } catch {
    return null;
  }
}

export const NUMBER_ASK = "before.number";

const beat = (who: Voice, name: string, t: string) => ({ who, name, t });

/** What he hasn't heard yet and is due now, put with the things waiting to be read. */
export function beforeBeats(save: CareerSave, now: { stage: string; when: string; team: string | null }, bigNight = false): CareerSave {
  const b = save.before;
  if (!b || !BEFORE.on || save.storyMode === "off") return save;
  const heard = new Set(b.heard ?? []);
  const due: Omit<Played, "at" | "when">[] = [];
  // Only a man the Hall took is spoken of by grown-ups; the kid at school knows the number anyway.
  const great = b.hof && !!b.hung;
  if (now.stage === "hs" && save.player.num === b.num && !heard.has("school"))
    due.push({ id: "before.school", kind: "scene", from: "teammate", name: "A kid on the team", place: "locker", beats: [beat("teammate", "A kid on the team", `You're wearing ${b.num}? Like ${b.name}? No pressure, man.`)] });
  if (bigNight && great && now.stage === "pro" && !heard.has("night"))
    due.push({ id: "before.night", kind: "scene", from: "anon", name: "The announcer", place: "field", title: "On the broadcast", beats: [beat("narrator", "The announcer", `"Nobody around here has done that since ${b.name}."`)] });
  if (great && now.stage === "pro" && now.team === b.hung && !heard.has("number"))
    due.push({
      id: NUMBER_ASK, kind: "scene", from: "anon", name: "The equipment man", place: "locker", title: `Number ${b.num}`,
      beats: [beat("narrator", "", `It's up in the rafters here. ${b.name}, ${b.num}.`), beat("anon", "The equipment man", "You want me to ask him about it, or not?")],
      choices: [
        { id: "wear", t: "Ask to wear it", then: [beat("narrator", "", `${b.name} calls you himself. "Wear it. Just don't be polite about it."`)] },
        { id: "leave", t: "Leave it up there", then: [beat("anon", "The equipment man", "Good. I didn't want to get the ladder.")] },
      ],
    });
  if (!due.length) return save;
  const queue = [...save.story.queue, ...due.map((q) => ({ ...q, at: save.story.step, when: now.when }))];
  return { ...save, before: { ...b, heard: [...heard, ...due.map((q) => q.id.slice("before.".length))] }, story: { ...save.story, queue } };
}
