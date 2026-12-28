/**
 * Career · Football, the new story: what this part hands over (`src/lib/career/tale/types.ts`). The friend whose offers never come and the
 * rival who is always there first.
 *
 *   names.ts   who they are in this career            friend.ts  the two of them as men in the football world
 *   doors.ts   what a scene can do to the career      read.ts    what a scene can ask about it
 *   five.ts    the five games of high school          friend-later.ts, rival.ts  everything after
 *
 * The story begins with the door "begin": scene 1 opens it, and whoever makes the career can open it sooner.
 */
import type { CareerSave, Person } from "../../contract";
import type { TaleGame, TalePack, TalePerson, TaleState } from "../../tale/types";
import type { Role } from "../../story/types";
import type { NflWorld } from "../world/state";
import { boothAgent, CALL, CALL_LATER } from "./call";
import { door } from "./doors";
import { FIVE } from "./five";
import { FRIEND_LATER } from "./friend-later";
import { namesFor } from "./names";
import { castName } from "../world/run";
import { QUIET } from "./quiet";
import { RIVAL_MOMENTS } from "./rival";
import { ROOKIE, ROOKIE_LATER } from "./rookie";

const person = (id: string, name: string, close: number, respect: number, where: TalePerson["where"]): TalePerson => ({ id, name, close, respect, where, memory: [] });

export function people(save: CareerSave): TalePerson[] {
  const w = save.world as NflWorld;
  const n = w.tale?.names ?? namesFor(save.seed, save.player.last);
  const coach = w.hs?.coach.name ?? (w.cast.find((x: Person) => x.role === "hsCoach")?.name || "Coach");
  return [
    person("friend", n.name, 3, 5, "team"),
    person("tull", n.rival.name, 2, 2, "other"),
    person("friend.mom", n.mom, 5, 5, "home"),
    person("dunn", n.dunn, 0, 3, "other"),
    // (Chapter 1: call.ts. The agent in the booth is one of the three the game offers later.)
    person("agent", castName(save.seed, "agent", boothAgent(save.seed)), 3, 3, "home"),
    person("coach.hs", coach, 3, 3, "team"),
    // (The rookie season's own people: rookie.ts.)
    ...([["crandall", "Crandall"], ["sut", "Sut"], ["mulgrew", "Coach Mulgrew"], ["hollings", "Coach Hollings"], ["mari", "Mari"], ["harold", "Harold"]] as const).map(([id, name]) => person(id, name, 3, 3, "team")),
    ...([["lou", "Lou"], ["barber", "The barber"], ["chair", "Chair Two"]] as const).map(([id, name]) => person(id, name, 3, 3, "home")),
  ];
}

/** The last game the player was in, with what the friend (or he, across the field) did in it. */
export function game(save: CareerSave): TaleGame | undefined {
  const l = (save.world as NflWorld).tale?.last;
  if (!l) return undefined;
  return { won: l.won, margin: l.margin, stats: l.stats, started: l.started, ...(l.other ? { other: l.other } : {}), ...(l.together ? { together: l.together } : {}) };
}

const clamp = (x: number) => Math.max(-100, Math.min(100, Math.round(x)));
export function feeling(tale: TaleState): Partial<Record<Role, number>> {
  const f = tale.people["friend"], r = tale.people["tull"];
  return { ...(f ? { friend: clamp((f.close - 3) * (f.close >= 3 ? 12 : 30) + (f.silent ? -30 : 20)) } : {}), ...(r ? { rival: clamp((r.close - 3) * 14) } : {}) };
}

// (The friend's text about the pick belongs to the night: left in his own list it came after camp had started. So it is a `must`, ahead of the drive.)
const DRAFT_CALL = "nfl.friend.draft-call", AFTER = CALL.findIndex((m) => m.id === "nfl.call.drive");
const NIGHTS = [...CALL.slice(0, AFTER), ...FRIEND_LATER.filter((m) => m.id === DRAFT_CALL).map((m) => ({ ...m, must: true })), ...CALL.slice(AFTER)];

export const PACK: TalePack = { people, moments: [...FIVE, ...NIGHTS, ...ROOKIE, ...FRIEND_LATER.filter((m) => m.id !== DRAFT_CALL), ...RIVAL_MOMENTS], quiet: QUIET, world: door, game, feeling, later: { ...ROOKIE_LATER, ...CALL_LATER } };
