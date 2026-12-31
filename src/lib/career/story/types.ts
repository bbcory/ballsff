/**
 * Career mode — what a scene is. Scenes are data, so any chat can write them and one engine plays them.
 * The guide (voice, characters, rules, examples) is docs/career/STORY.md. Owned by the main chat.
 */
import type { CareerPlayer, CareerPos, CareerSave, CareerSport, Fact, Person, Stage } from "../contract";

/** How the scene reaches him. */
export type SceneKind =
  | "text" // one person texting him
  | "group" // the team group chat: several voices
  | "call" // a phone call, told in captions
  | "scene" // staged with the player models: a place, people, captions
  | "press" // microphones: a question, answers to pick
  | "interview" // a team or a reporter one on one: a question, answers to pick
  | "feed" // posts about him on the social feed
  | "headline" // a story in the news
  | "show"; // the national talk show

/** Where a staged scene happens. The screens have a backdrop for each. */
export type Place = "locker" | "office" | "field" | "gym" | "home" | "press" | "stage" | "bus" | "campus" | "training" | "tunnel";

/** Who is talking. `me` is him; `anon` is a stranger on the feed; anyone else is a role from the cast. */
export type Voice = Role | "me" | "anon" | "narrator";
export type Role = "parent" | "hsCoach" | "coach" | "posCoach" | "rival" | "friend" | "agent" | "writer" | "voice" | "mentor" | "gm" | "owner" | "teammate" | "rookie";
export const ROLES: Role[] = ["parent", "hsCoach", "coach", "posCoach", "rival", "friend", "agent", "writer", "voice", "mentor", "gm", "owner", "teammate", "rookie"];

export interface Beat {
  who: Voice;
  /** May hold {tokens}: see TOKENS in engine.ts. A scene whose tokens can't all be filled never plays. */
  t: string;
}

/**
 * What has to be true. All of a scene's conditions must hold; `any` holds when one of its list does.
 * Facts are what happened in the career (docs/career/CONTRACT.md lists the keys).
 */
export type Cond =
  /** The latest fact with this key, within the last `within` steps (a step = one game or one move of the calendar; leave out for ever). */
  | { fact: string; is?: string | number; gte?: number; lte?: number; within?: number }
  | { noFact: string; within?: number }
  /** How many times something has happened. */
  | { count: string; gte?: number; lte?: number; season?: boolean }
  /** His last game: a stat key, or "grade", "won" (1/0), "margin" (his team minus theirs). */
  | { last: string; gte?: number; lte?: number }
  | { flag: string; is?: string | number | boolean }
  | { noFlag: string }
  | { rel: Role; gte?: number; lte?: number }
  | { persona: "me" | "loud" | "brand"; gte?: number; lte?: number }
  | { me: "age" | "wear" | "ovr" | "followers"; gte?: number; lte?: number }
  | { pos: CareerPos[] }
  | { origin: string[] }
  | { label: string }
  /** That scene has played, at least `gap` steps ago; `choice` = and he answered this. */
  | { after: string; gap?: number; choice?: string }
  | { any: Cond[] };

export type Effect =
  /** −100…100 change in how someone feels about him. Ordinary: 3 to 8. A real break: 15 to 25. */
  | { rel: Role; by: number }
  | { persona: "me" | "loud" | "brand"; by: number }
  | { flag: string; is: string | number | boolean }
  /** Percent change to his following. */
  | { followers: number }
  /** Training points (1 or 2), or wear taken off (negative) or put on. Small. */
  | { points: number }
  | { wear: number }
  /** Progress on a character badge. */
  | { badge: "leader" | "film" | "showman" | "iron" | "mentor" | "ice"; xp: number }
  | { fact: Fact };

export interface Choice {
  id: string;
  /** What he says or does, in his words. Under 90 characters. */
  t: string;
  if?: Cond[];
  /** What comes back. */
  then?: Beat[];
  do?: Effect[];
}

export interface Scene {
  /** Unique for good: "<sport or all>.<stage>.<name>" ("nfl.college.lost-the-job"). */
  id: string;
  kind: SceneKind;
  stage: Stage[];
  /** Left out = both sports. */
  sport?: CareerSport;
  /** Whose thread, page or face it belongs to. */
  from: Role | "anon";
  place?: Place;
  /** A headline's headline, a show's topic, a call's caller line. */
  title?: string;
  if: Cond[];
  /** A feed with more than four posts is a pool: three come up each time it plays. */
  beats: Beat[];
  choices?: Choice[];
  /** Happens when it plays, whatever he picks. */
  do?: Effect[];
  /** 3 = main line, always plays when it can. 2 = belongs right now (a benching, a title). 1 = ordinary (the default). */
  rank?: 1 | 2 | 3;
  /** Takes the place of that scene when they come one at a time (arcade): only one of the two is ever played in a career. */
  insteadOf?: string;
  /** Steps before it may play again. Left out = once in a career. */
  again?: number;
}

/** The story's own part of the save (`CareerSave.story`). */
export interface LastGame {
  won: boolean;
  /** His side first. */
  score: [number, number];
  stats: Record<string, number>;
  stage: string;
  /** The other team; missing when the game went by in a skip. */
  foe?: string;
  started?: boolean;
  /** Tells one game from the next. */
  at: number;
}

export interface StoryState {
  /** Steps so far. */
  step: number;
  /** The cast the story made up. The world's own people (coaches, a general manager) win over these. */
  cast: Partial<Record<Role, string>>;
  rel: Partial<Record<Role, number>>;
  flags: Record<string, string | number | boolean>;
  /** Scene id → the last step it played, and what he answered. */
  seen: Record<string, { at: number; pick?: string }>;
  followers: number;
  /** What has been said of a winning or losing run (hard-truths.ts). */
  streak?: import("../hard-truths").StreakSaid;
  /** His last game, as it ended: what the town may say about it (city/career-words.ts). Missing in older careers. */
  last?: LastGame;
  /** Everything that has reached his phone, newest last, trimmed. Text is kept filled in, so it never changes later. */
  log: Played[];
  /** What has been written off his own numbers (career/posts.ts). Missing in older careers. */
  posts?: import("../posts").PostsKept;
  /** Scenes waiting to be shown. */
  queue: Played[];
  /** The pro club he was with at the last step, and the step he came to it (not for his first one). */
  club?: string;
  moved?: number;
  /** Scenes that wait for their gap, and how many have come in this one (tale/gap.ts). */
  held?: Played[];
  gap?: number;
}

export interface Played {
  id: string;
  kind: SceneKind;
  from: Role | "anon";
  name: string;
  place?: Place;
  title?: string;
  at: number;
  when: string;
  beats: { who: Voice; name: string; t: string }[];
  choices?: { id: string; t: string; /** Something he does: how the narrator tells it once it is picked (acts.ts). */ act?: string; then?: { who: Voice; name: string; t: string }[] }[];
  pick?: string;
  read?: boolean;
}

export type StorySave = Pick<CareerSave, "sport" | "seed" | "facts" | "storyMode"> & { player: CareerPlayer; story: StoryState };
/** What the engine is told about right now. */
export interface StoryNow {
  stage: Stage;
  when: string;
  season: number;
  team: { name: string; ab: string } | null;
  people: Person[];
  ovr: number;
  labels: string[];
  /** His last game, if one was just played. */
  last?: { stats: Record<string, number>; grade: number; won: boolean; score: [number, number]; opp: string } | undefined;
}
