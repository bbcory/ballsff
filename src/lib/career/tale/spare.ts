/**
 * Career story · the spares (Cory, Dec 30: the career is the league): small scenes for a place in a league season that nothing else can take, so that no
 * year goes by with a gap in it. Each comes once in a career and asks for nothing: no door, no mark, no change to any number. Pure.
 */
import type { Moment, TaleLine } from "./types";
import type { RoleNow, TeamNow } from "./season";

export interface Spare {
  id: string;
  /** Where it is (a place the scene screen knows). */
  place: NonNullable<Moment["place"]>;
  title: string;
  lines: TaleLine[];
  /** His answers, each with what comes back. */
  say: [string, TaleLine[]][];
  role?: RoleNow[];
  team?: TeamNow[];
  kind?: Moment["kind"];
  /** Only late in a career: from LATE_AGE, and before he has said this season is the last. */
  late?: boolean;
}
const LATE_AGE = 31;

export const spares = (sport: "nba" | "nfl", list: Spare[]): Moment[] =>
  list.map((x) => ({
    id: `${sport}.spare.${x.id}`,
    thread: `${sport}.spare.${x.id}`,
    kind: x.kind ?? "talk",
    when: "between",
    stage: ["pro"],
    place: x.place,
    title: x.title,
    end: "done",
    tag: { for: "town", filler: true, ...(x.role ? { role: x.role } : {}), ...(x.team ? { team: x.team } : {}) },
    if: (n) => n.stage === "pro" && (!x.late || (n.save.player.age >= LATE_AGE && (n.save.world as { tale?: { bye?: number } }).tale?.bye === undefined)),
    lines: x.lines,
    choices: x.say.map(([t, lines], i) => ({ id: `c${i}`, t, lines })),
  }));
