/**
 * Career · Football, a career of the league story: which of today's scenes (world/scenes-pro.ts, story/chapter-pro.ts) can't be true now and so wait, or belong to another
 * career. The scenes themselves stay as they are: a career without the league story plays them as it always did. Pure.
 */
import type { CareerSave } from "../../contract";
import type { Scene } from "../../story/types";
import type { NflWorld } from "../world/state";

const W = (s: CareerSave) => s.world as NflWorld;
const pros = (s: CareerSave) => W(s).hist.filter((h) => h.stage === "pro").length;
/** A man's first year, and no other. */
const FIRST_YEAR = new Set(["nfl.pro.made-roster", "nfl.pro.rookie-room", "nfl.pro.cactus-late", "nfl.pro.rookie-deal", "nfl.pro.first-game", "nfl.pro.draft-list-season", "nfl.pro.draft-rise", "nfl.pro.trade-up", "nfl.pro.undrafted-camp", "all.pro.mentor-meets", "all.pro.first-check", "all.pro.drafted-first"]);
/** The veteran's two goodbyes: after the first of them he is gone. */
const GOES = ["nfl.pro.mentor-retires", "all.pro.mentor-leaves"];
/** He was in his twelfth year when they met: this many of the player's seasons later he has stopped, said or not. */
const MOST = 7;
const read = new WeakMap<Scene, boolean>();
/** He is in it, or it talks about him. */
const about = (x: Scene): boolean => { let v = read.get(x); if (v === undefined) read.set(x, (v = x.from === "mentor" || /"mentor"|\{mentor/.test(JSON.stringify([x.title, x.beats, x.choices])))); return v; };
const mentorGone = (s: CareerSave) => GOES.some((id) => !!s.story.seen[id]);

/** The first title and the first MVP are told once, by one of three: the shared scene, football's own, or the league story's (marked.ts). */
const TOLD_BY = { title: ["all.pro.title", "nfl.pro.title"], mvp: ["all.pro.mvp", "nfl.pro.mvp"] } as const;
const turn = (s: CareerSave, k: keyof typeof TOLD_BY) => TOLD_BY[k][(s.seed + (k === "mvp" ? 1 : 0)) % 3];
/** The one of today's scenes that tells it in this career. None: the league story does. */
export function tellsIt(s: CareerSave, k: keyof typeof TOLD_BY): string | undefined {
  const id = turn(s, k);
  if (!id || (k === "title" && (mentorGone(s) || pros(s) > MOST))) return undefined;
  // ("Fourteen years": two after they met.)
  return id === "nfl.pro.title" && W(s).pro?.phase !== "decide" && pros(s) !== 2 ? undefined : id === "nfl.pro.title" && W(s).pro?.phase === "decide" && pros(s) !== 3 ? undefined : id;
}
export const TELLS = TOLD_BY;

/** Not now, or not in this career. */
export function aside(x: Scene, s: CareerSave): boolean {
  const w = W(s);
  if (w.stage !== "pro") return false;
  if (FIRST_YEAR.has(x.id) && pros(s) > 0) return true;
  if (about(x) && (GOES.includes(x.id) ? mentorGone(s) : mentorGone(s) || pros(s) > MOST)) return true;
  for (const k of ["title", "mvp"] as const) if ((TOLD_BY[k] as readonly string[]).includes(x.id)) return tellsIt(s, k) !== x.id;
  switch (x.id) {
    // ("One year. They want a one-year ... you'd have played year two at thirty-five.")
    case "nfl.pro.last-contract": return s.player.age !== 34 || [...s.facts].reverse().find((f) => f.k === "contract")?.v !== 1;
    // (On its day, before the game: last.ts, "sign".)
    case "nfl.pro.last-home-game": return true;
    // ("Have you thought about when?")
    case "nfl.pro.retire-question": return !!w.tale?.bye;
    default: return false;
  }
}
