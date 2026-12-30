/**
 * Career · Football, the league years as their own pack: chapters 3 to 7, on top of the rookie season (index.ts). Only a career with the arcade look plays them (each scene
 * asks). The people are the ones index.ts and the shared part hand over; Dooley, Vickery and Ms. Orr are only names in the lines.
 */
import type { Moment, TalePack } from "../../tale/types";
import { AGAIN, AGAIN_LATER } from "./again";
import { LAST, LAST_LATER } from "./last";
import { aside } from "./aside";
import { door } from "./doors";
import { clubFolk, newMate, sameClub, seatVickery, vickeryBack, vickeryGone, vickeryUp } from "./later";
import { inChapter } from "./late";
import { MARKED } from "./marked";
import { NAME } from "./name";
import { pros, W } from "./read";
import { ROOKIE } from "./rookie";
import { SOMEBODY } from "./somebody";
import { THIN } from "./thin";
import { TURN } from "./turn";

/** What these chapters keep for 6 and 7 to read. */
const LATER = ["name.girl", "name.money", "name.title", "name.home", "name.asked-back", "name.drafted-yes", "name.drafted-coach", "name.drafted-not", "name.jersey", "name.emory", "turn.scared", "turn.stool-by", "turn.stool-there", "turn.stool-mine", "turn.answered-crandall", "turn.answered-tull", "turn.answered-sut", "turn.lot-stays", "turn.lot-gone", "turn.sit-in"];
const later = Object.fromEntries(LATER.map((m) => [m, "chapters 6 and 7: again.ts, last.ts"]));
const dooley = { id: "dooley", name: "Dooley", close: 3, respect: 3, where: "team" as const, memory: [] };

const SCENES: Moment[] = [...MARKED, ...SOMEBODY, ...NAME, ...TURN, ...AGAIN, ...LAST, ...THIN];
/** The first day at a club: whoever the story calls his teammate from now on wasn't at college with him. */
const NEW: Moment = { id: "nfl.newmate.day", thread: "nfl.newmate", kind: "moment", when: "event", stage: ["pro"], if: (n) => !!W(n).tale?.arcade && pros(n) === 0, end: "done", lines: [], do: [{ world: "league.newmate" }] };

/** Every summer of these chapters the club wants him back. (Nothing is said: he is in the room again.) */
const BACK: Moment[] = ["a", "b", "c", "d"].map((x, i, l) => ({ id: `nfl.vickeryback${x}.now`, thread: `nfl.vickeryback${x}`, kind: "moment", when: "event", stage: ["pro"], end: "done", lines: [], do: [{ world: "league.vickery-back" }],
  if: (n) => !!W(n).tale?.arcade && pros(n) > 0 && !!n.tale.seen["nfl.drafted.camp"] && (!i || !!n.tale.seen[`nfl.vickeryback${l[i - 1]}.now`]) && vickeryGone(n) && sameClub(n) && inChapter("name", "turn", "again")(n) }));

export const YEARS: TalePack = { later: { ...later, ...AGAIN_LATER, ...LAST_LATER }, people: () => [dooley], moments: [NEW, ...BACK, ...clubFolk(SCENES, [...ROOKIE, ...SCENES])], quiet: [], aside,
  world: (s, name) => (name === "league.vickery" ? seatVickery(s) : name === "league.vickery-up" ? vickeryUp(s) : name === "league.vickery-back" ? vickeryBack(s) : name === "league.newmate" ? newMate(s) : name === "last" ? door(s, "last") : s) };
