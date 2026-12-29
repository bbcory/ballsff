/**
 * The defense's fronts in the game you play against the computer, in the new look (Cory, Dec 29, 2026: "both now"). The game keeps its eleven jobs on defense; a front changes who does one of them, where he
 * stands and how he plays it, so every coverage and blitz stays written once. 4-3: a third linebacker has the third corner's job. 3-4: a third lineman is inside and an edge man stands up for the
 * third corner; when a linebacker is called to come, it's the edge man who comes and the linebacker covers. Dime: a sixth back has the second linebacker's job. Ranked, online, Park, the career, simmed games and the old look
 * never see it. Pure.
 */
import type { Lineup } from "../depth";
import { DEF_FORMS, frontOf, standing, type DefForm } from "../formations";
import type { DefScheme } from "../schemes";
import type { DepthChart, Player } from "../types";
import { groupOf, LOOKS, type DefLook, type Play } from "./design";
import { formationsOn } from "./men";

/** What a down is told: the front, and who does which of the jobs instead of the nickel man. */
export interface Front {
  id: DefForm;
  jobs: Partial<Record<string, Player>>;
  /** The same for another call, when he changes it at the line (3-4 only: elsewhere the call doesn't matter). */
  of?: (look: DefLook) => Front["jobs"];
}
/** A back's coverage is graded among backs, a linebacker's among linebackers: worth so many points when he has a linebacker's man or zone. */
const COVERS = 20;
/** The fronts that are in the games: take one out and it's played as nickel, and the lineup page says so. */
export const FRONTS: DefForm[] = ["43", "34", "nickel", "dime"];
export const frontIn = (f: DefForm): boolean => f !== "nickel" && FRONTS.includes(f) && formationsOn();

/** What a coach sends out: his own front against a fullback, a second tight end, the goal line and singleback with a yard or three to go; against three receivers a third corner. He sees the formation, never the play. */
export function coachFront(scheme: DefScheme | undefined, play: Play, down: number, togo: number): DefForm {
  if (down >= 3 && togo >= 7) return "dime";
  const form = play.form ?? "spread";
  return groupOf(play) !== "wr" || form === "heavy" || (form === "ace" && togo <= 3) ? frontOf(scheme) : "nickel";
}
/** The front with its man, or nothing for nickel: then a down is exactly what it always was. */
export function frontWith(id: DefForm, look: DefLook, l: Lineup, depth: DepthChart, roster: Player[]): Front | undefined {
  if (!frontIn(id)) return undefined;
  // (The same man the lineup page shows there: it's the page's own list.)
  const man = standing(DEF_FORMS.find((f) => f.id === id)!, l, depth, roster).find((x) => x.spot.extra)?.p;
  return man ? { id, jobs: jobsOf(id, look, man, l), ...(id === "34" ? { of: (x: DefLook) => jobsOf(id, x, man, l) } : {}) } : undefined;
}
export function jobsOf(id: DefForm, look: DefLook, man: Player, l: Lineup): Front["jobs"] {
  if (id === "43") return { CB3: man };
  if (id === "dime") return { LB2: { ...man, a: { ...man.a, ...Object.fromEntries((["man", "zon", "awr"] as const).map((k) => [k, Math.min(99, (man.a[k] ?? 60) + COVERS)])) } } };
  const comes = LOOKS[look].rush;
  if (comes.includes("LB1")) return { DL0: man, LB1: l.EDGE[0], CB3: l.LB[0] };
  if (comes.includes("LB2")) return { DL3: man, LB2: l.EDGE[1], CB3: l.LB[1] };
  return { DL3: man, CB3: l.EDGE[1] };
}
