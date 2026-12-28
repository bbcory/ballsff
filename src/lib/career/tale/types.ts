/**
 * Career mode, the new story ("tale"): the shapes all three parts share.
 * This file is made word for word the same on three branches. Nobody changes it; put anything extra in your own files.
 */
import type { CareerSave, Stage } from "../contract";
import type { Place, Role } from "../story/types";

export interface TalePerson {
  id: string;
  name: string;
  /** How near he lets you. */
  close: number;
  /** How much he rates you. */
  respect: number;
  where: "team" | "other" | "home" | "gone";
  /** He doesn't answer. No line of his may play on the phone. */
  silent?: boolean;
  /** What you did, in order. */
  memory: { at: number; did: string }[];
}
/** `CareerSave.tale`, optional. Missing = a career without the new story: it plays exactly as before. */
export interface TaleState {
  v: 1;
  people: Record<string, TalePerson>;
  marks: Record<string, { at: number }>;
  seen: Record<string, { at: number; pick?: string }>;
  /** Shown but not answered yet. Skipping a scene never loses its choice. */
  open: string[];
  threads: Record<string, { at: number; end?: string }>;
  /** Small things a sport keeps for itself (a drawn score, a one-game bench). */
  notes: Record<string, string | number | boolean>;
}
export interface TaleGame {
  won: boolean;
  /** Your team minus theirs. */
  margin: number;
  /** Your line, by the sport's stat keys. */
  stats: Record<string, number>;
  started: boolean;
  /** The line of the person this story is about, if he played tonight. */
  other?: Record<string, number>;
  /** Football: how your night with your friend was, for your position. */
  together?: "bad" | "middling" | "big";
}
export interface TaleNow {
  save: CareerSave;
  tale: TaleState;
  stage: Stage;
  /** The story's step (`save.story.step`). */
  step: number;
  /** Games played in this stage. */
  games: number;
  last?: TaleGame;
}
export type Test = (n: TaleNow) => boolean;
export interface TaleLine {
  /** A person's id, "you", "narrator", or a plain name for somebody who is only on the phone. */
  who: string;
  /** Plain text, or worked out from what happened. Saved filled in. */
  t: string | ((n: TaleNow) => string);
  if?: Test;
  /** Lines with the same group: only the first that is true is said. */
  group?: string;
  mood?: "easy" | "tense" | "hurt" | "proud";
}
export type TaleEffect =
  | { close: string; by: number }
  | { respect: string; by: number }
  | { silent: string; is: boolean }
  | { mark: string }
  /** Percent. */
  | { followers: number }
  /** Your coach's trust, -5 to 5. */
  | { trust: number }
  /** A door into the sport's world, done by `TalePack.world`. */
  | { world: string; value?: string | number | boolean };
export interface TaleChoice { id: string; t: string; if?: Test; lines?: TaleLine[]; do?: TaleEffect[]; /** Picking it takes him somewhere else: whoever stood with him before is not drawn there, only who speaks there. */ away?: true }
export interface Moment {
  /** "nba.bell.the-book". Unique for good. */
  id: string;
  thread: string;
  kind: "talk" | "phone" | "headline" | "faceoff" | "moment";
  when: "before-game" | "after-game" | "between" | "event";
  /** When it plays in the short school instead, where two games leave no room for it at `when`. */
  short?: "between";
  stage: Stage[];
  place?: Place;
  title?: string | ((n: TaleNow) => string);
  if: Test;
  lines: TaleLine[];
  choices?: TaleChoice[];
  /** Happens when it plays, whatever is picked. */
  do?: TaleEffect[];
  /** Ends its thread with this ending. */
  end?: string;
  /** What a stretch of the story ends on: it comes before anything else at its moment, also in a career that only stops for the big moments, and though its thread still waits for an answer. */
  must?: boolean;
  /** A turning point of a paced story: three things may come between these two games. */
  turn?: true;
  /** The day it belongs to, when that isn't the day it is put on screen ("June"). */
  date?: string;
  /** Left unanswered and the stage it belongs to is over: the first of these answers it offers is taken, as if he had picked it. */
  lapses?: string[];
  /** Once this has come, these can't happen any more: one he put off drops out without a word (a lesson on the floor, after the knee). */
  drops?: string[];
  /** In the picture without saying anything: somebody the narrator describes. */
  shows?: string[];
}
/** What a part hands over. Paths: `src/lib/career/nba/tale/index.ts` and `src/lib/career/nfl/tale/index.ts` export `PACK`; `src/lib/career/tale/shared.ts` exports `SHARED`. */
export interface TalePack {
  people: (save: CareerSave) => TalePerson[];
  moments: Moment[];
  /** A story with a pace of its own: at most two things between two games, one of them a question (three on a turning point). */
  pace?: true;
  /** A later chapter of the league story: only a career begun with the league story plays it, so that one already running goes on as it was. */
  chapter?: true;
  /** While this is so, today's scenes say nothing: the new story has the floor (the days between the draft and opening night). */
  hush?: (save: CareerSave) => boolean;
  /** Ids of today's scenes (`src/lib/career/story`, world scenes) that stay quiet in a career that has the new story. */
  quiet: string[];
  /** Pure: gives back the changed save. */
  world?: (save: CareerSave, door: string, value?: string | number | boolean) => CareerSave;
  /** The last game, read for this story. */
  game?: (save: CareerSave) => TaleGame | undefined;
  /** What today's old scenes should see as the feeling for a role (-100 to 100). */
  feeling?: (tale: TaleState) => Partial<Record<Role, number>>;
  /** Marks nothing reads yet, each with where it will be read. */
  later?: Record<string, string>;
}
