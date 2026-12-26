/** The football side of Park's page (park-side.tsx draws it, the same as basketball's): its words, and what the first button plays. */
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { nextUp, type SideRecord, type Why } from "./park-side";

export const FOOTBALL_RULES = "Five on five, and you play one man all game, offense and defense. There's no line: two lights go out, then somebody may come for the passer. First to 26.";
/** The shortest way to say it, before his first game. */
export const FOOTBALL_FIRST = "Five on five at the Lot. You play one man, both ways. First to 26.";
export const footballNext = (last: string, record: SideRecord): { id: string; why: Why } => nextUp(FOOTBALL_TEAMS, last, record);
