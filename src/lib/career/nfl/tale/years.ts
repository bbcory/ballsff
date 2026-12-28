/**
 * Career · Football, the league years as their own pack: chapters 3 to 7, on top of the rookie season (index.ts). Only a career with the arcade look plays them (each scene
 * asks). The people are the ones index.ts and the shared part hand over; Dooley, Vickery and Ms. Orr are only names in the lines.
 */
import type { TalePack } from "../../tale/types";
import { AGAIN, AGAIN_LATER } from "./again";
import { LAST, LAST_LATER } from "./last";
import { seatVickery } from "./later";
import { NAME } from "./name";
import { SOMEBODY } from "./somebody";
import { TURN } from "./turn";

/** What these chapters keep for 6 and 7 to read. */
const LATER = ["name.girl", "name.money", "name.title", "name.home", "name.asked-back", "name.drafted-yes", "name.drafted-coach", "name.drafted-not", "name.jersey", "name.emory", "turn.scared", "turn.stool-by", "turn.stool-there", "turn.stool-mine", "turn.answered-crandall", "turn.answered-tull", "turn.answered-sut", "turn.lot-stays", "turn.lot-gone", "turn.sit-in"];
const later = Object.fromEntries(LATER.map((m) => [m, "chapters 6 and 7: again.ts, last.ts"]));
const dooley = { id: "dooley", name: "Dooley", close: 3, respect: 3, where: "team" as const, memory: [] };

export const YEARS: TalePack = { later: { ...later, ...AGAIN_LATER, ...LAST_LATER }, people: () => [dooley], moments: [...SOMEBODY, ...NAME, ...TURN, ...AGAIN, ...LAST], quiet: [], world: (s, name) => (name === "league.vickery" ? seatVickery(s) : s) };
