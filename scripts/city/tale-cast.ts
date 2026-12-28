/**
 * City · who comes for a scene of his career and isn't of the street: his parent at Lou's, Ray, his agent. They are the people of the career's own pictures
 * (career/tale/who.ts), the same face and clothes; one of them for a scene, in the place of whoever stands there else.
 */
import { heroLook } from "@/lib/career/hero-look";
import type { CareerSave } from "@/lib/career/contract";
import type { Outfit } from "@/components/park/clothes/wear";
import { whoIs } from "@/lib/career/tale/who";
import type { FullPerson } from "./people";

export interface Guest { /** Who speaks, by the career's name for them. */ who: string; /** x, height, z, and which way they face. */ at: [number, number, number, number]; instead?: string; /** With a toolbox at their feet. */ tools?: true; /** Something else on than in the other pictures of them: the words of this scene say so. */ wears?: Partial<Outfit> }
/** At the counter where Dee stands else, turned half to him, half to Lou. */
const COUNTER: Guest["at"] = [12.7, 0.5, 2.2, 2.55];
export const GUESTS: Readonly<Record<string, Guest>> = {
  "nba.home.two": { who: "parent", at: COUNTER, instead: "city-dee", tools: true },
  "nba.call.uncle": { who: "ray", at: COUNTER, instead: "city-dee", wears: { top: "zipped", topA: "#f3e6cc", topB: "#1f8f95" } },
  "nfl.court.drainage": { who: "Ms. Orr", at: COUNTER, instead: "city-dee" },
  "nba.town.tape": { who: "Man with a tape", at: [13, 0.5, -13.4, -Math.PI / 2 - 0.35] },
  "nfl.call.booth": { who: "agent", at: COUNTER, instead: "city-dee" },
};
/** The body they speak with. */
export const GUEST = "tale-guest";
export function guestOf(save: CareerSave, scene: string): FullPerson | null {
  const g = GUESTS[scene], w = g && whoIs(save, g.who, save.tale?.people[g.who]?.name ?? g.who);
  if (!g || !w?.outfit) return null;
  const { look, name, ht } = w.face, on = { ...w.outfit, ...g.wears };
  return {
    id: GUEST, name, age: 45, doing: "", story: "Of the career story.", size: ht / 75, pose: "i_tall", way: "easy", holds: null, day: on, night: on,
    look: { skin: look.skin, build: look.shape, hero: heroLook(look) } as FullPerson["look"],
  };
}
