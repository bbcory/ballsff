/**
 * Career · Football, the league years as their own pack: chapters 3 to 5, on top of the rookie season (index.ts). Only a career with the arcade look plays them (each scene
 * asks). The people are the ones index.ts and the shared part hand over; Dooley, Vickery and Ms. Orr are only names in the lines.
 */
import type { TalePack } from "../../tale/types";
import { seatVickery } from "./later";
import { NAME } from "./name";
import { SOMEBODY } from "./somebody";
import { TURN } from "./turn";

export const YEARS: TalePack = { people: () => [], moments: [...SOMEBODY, ...NAME, ...TURN], quiet: [], world: (s, name) => (name === "league.vickery" ? seatVickery(s) : s) };
