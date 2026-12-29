/**
 * City · who comes for a scene of his career and isn't of the street: his parent at Lou's, Ray, his agent. They are the people of the career's own pictures
 * (career/tale/who.ts), the same face and clothes; one of them for a scene, in the place of whoever stands there else.
 */
import { heroLook } from "@/lib/career/hero-look";
import type { CareerSave } from "@/lib/career/contract";
import type { Outfit } from "@/components/park/clothes/wear";
import { whoIs } from "@/lib/career/tale/who";
import type { FullPerson } from "./people";
import { STORY_PEOPLE } from "./story-people";

export interface Guest { /** Who speaks, by the career's name for them. */ who: string; /** x, height, z, and which way they face. */ at: [number, number, number, number]; instead?: string; /** With a toolbox at their feet. */ tools?: true; /** With nine little ones on the Lot behind them. */ kids?: true; holds?: FullPerson["holds"]; /** Junie as she has grown by then (story-people.ts), this tall. */ grown?: number; /** Something else on than in the other pictures of them: the words of this scene say so. */ wears?: Partial<Outfit> }
/** At the counter where Dee stands else, turned to him. */
const COUNTER: Guest["at"] = [12.7, 0.5, 2.2, 3.25];
export const GUESTS: Readonly<Record<string, Guest>> = {
  "nba.home.two": { who: "parent", at: COUNTER, instead: "city-dee", tools: true },
  "nba.call.uncle": { who: "ray", at: COUNTER, instead: "city-dee", wears: { top: "zipped", topA: "#f3e6cc", topB: "#1f8f95" } },
  "nfl.lot.play": { who: "Junie", at: [21.6, 0.5, -92.6, -Math.PI / 2 + 0.25], kids: true },
  "nba.taller.left": { who: "junie", at: [23, 0.5, -104.6, -Math.PI / 2 + 0.25], holds: "dribble", grown: 0.86 },
  "nba.letter.camp": { who: "junie", at: [23, 0.5, -104.6, -Math.PI / 2 + 0.25], holds: "ball", grown: 0.86 },
  "nfl.court.drainage": { who: "Ms. Orr", at: COUNTER, instead: "city-dee" },
  "nba.town.tape": { who: "Man with a tape", at: [13, 0.5, -13.4, -Math.PI / 2 - 0.35] },
  "nfl.call.booth": { who: "agent", at: COUNTER, instead: "city-dee" },
};
/** Somebody of the career as they are in the career's own pictures, for his own place (home-tales.ts); a player in what he wears at home. */
export function comesHome(save: CareerSave, who: string): FullPerson | null {
  const w = whoIs(save, who, save.tale?.people[who]?.name ?? who), on = w?.outfit ?? w?.face.wear["usual"];
  if (!w || !on) return null;
  const { look, name, ht } = w.face;
  return { id: who, name, age: 45, doing: "", story: "Of the career story.", size: ht / 75, pose: "i_tall", way: "easy", holds: null, day: on, night: on, look: { skin: look.skin, build: look.shape, hero: heroLook(look) } as FullPerson["look"] };
}
/** The body they speak with. */
export const GUEST = "tale-guest";
export function guestOf(save: CareerSave, scene: string): FullPerson | null {
  const g = GUESTS[scene];
  if (g?.grown) return { ...STORY_PEOPLE.find((p) => p.id === "story-junie")!, id: GUEST, size: g.grown, holds: g.holds ?? null };
  const w = g && whoIs(save, g.who, save.tale?.people[g.who]?.name ?? g.who);
  if (!g || !w?.outfit) return null;
  const { look, name, ht } = w.face, on = { ...w.outfit, ...g.wears };
  return {
    id: GUEST, name, age: 45, doing: "", story: "Of the career story.", size: ht / 75, pose: "i_tall", way: "easy", holds: g.holds ?? null, day: on, night: on,
    look: { skin: look.skin, build: look.shape, hero: heroLook(look) } as FullPerson["look"],
  };
}
