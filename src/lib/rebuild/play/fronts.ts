/**
 * The defense's fronts in the game you play against the computer, in the new look (Cory, Dec 29, 2026: "both now"). The game keeps its eleven jobs on defense; a front changes who does one of them, where he
 * stands and how he plays it, so every coverage and blitz stays written once. 4-3: a third linebacker has the third corner's job. Ranked, online, Park, the career, simmed games and the old look
 * never see it. Pure.
 */
import type { Lineup } from "../depth";
import { DEF_FORMS, frontOf, standing, type DefForm } from "../formations";
import type { DefScheme } from "../schemes";
import type { DepthChart, Player } from "../types";
import { groupOf, type Play } from "./design";
import { formationsOn } from "./men";

/** What a down is told: the front, and the man it brings in. */
export interface Front {
  id: DefForm;
  man: Player;
}
/** The fronts that are in the games. One that isn't in here is played as nickel, and the lineup page says so. */
export const FRONTS: DefForm[] = ["43", "nickel"];
export const frontIn = (f: DefForm): boolean => f !== "nickel" && FRONTS.includes(f) && formationsOn();

/** What a coach sends out: his own front against a fullback, a second tight end, the goal line and singleback with a yard or three to go; against three receivers a third corner. He sees the formation, never the play. */
export function coachFront(scheme: DefScheme | undefined, play: Play, down: number, togo: number): DefForm {
  if (down >= 3 && togo >= 7) return "dime";
  const form = play.form ?? "spread";
  return groupOf(play) !== "wr" || form === "heavy" || (form === "ace" && togo <= 3) ? frontOf(scheme) : "nickel";
}
/** The front with its man, or nothing for nickel: then a down is exactly what it always was. */
export function frontWith(id: DefForm, l: Lineup, depth: DepthChart, roster: Player[]): Front | undefined {
  if (!frontIn(id)) return undefined;
  // (The same man the lineup page shows there: it's the page's own list.)
  const man = standing(DEF_FORMS.find((f) => f.id === id)!, l, depth, roster).find((x) => x.spot.extra)?.p;
  return man ? { id, man } : undefined;
}
