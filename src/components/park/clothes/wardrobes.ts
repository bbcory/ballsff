/**
 * A few fixed wardrobes for the players' paint. A game's paint only has what somebody in it wears (wear.ts), and every
 * different set of garments is a paint of its own, which a phone takes seconds to build the first time. Left at that,
 * the first game against each differently dressed team waited again. So a game is rounded up to the first of these
 * that holds everything worn in it, and the same few paints come back against every team:
 *   0 every team on the courts (the Old Gym's five on five too), 1 every team in the Lot (football), 2 all of them.
 * (There was a smaller one for the first teams of the courts. It took as long to build as the courts' whole one, and
 * brought a second build at the Old Gym after the Cage, so it went.)
 * What a person wears himself that none of them holds is added on top: one paint more, until he changes clothes.
 * Worked out from the teams' own outfits, so a new team or a new look for one can't fall outside (wardrobes.test.ts).
 */
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { footballOutfits } from "./football-outfits";
import { gameOutfits } from "./mine";
import { SQUAD_NOW } from "./park-outfits";
import { gearOfOutfit, needsOf, type Outfit } from "./wear";

const of = (who: Record<string, Outfit | undefined>): string[] => Object.values(who).flatMap((o) => (o ? needsOf(gearOfOutfit(o)) : []));
/** What a game against this team needs, with a person in the clothes everybody starts in. */
export const courtNeeds = (team: string): string[] => [...new Set(of(gameOutfits(team, SQUAD_NOW["you"]!)))].sort();
export const lotNeeds = (team: string): string[] => [
  ...new Set(of(footballOutfits(team, Array.from({ length: 5 }, (_, i) => ({ id: `w${i}` })), SQUAD_NOW["you"]!, "w0"))),
].sort();
let made: readonly (readonly string[])[] | null = null;
/**
 * The wardrobes: one, with what the courts' and the Lot's teams wear. (Three were tried, the courts', the Lot's and
 * both: on a quiet PC each builds in 2.0 to 2.4 s and the one with everything in 2.2 s, so one it is, and whoever
 * has played on the courts has the Lot's paint already.)
 */
export function wardrobes(): readonly (readonly string[])[] {
  if (made) return made;
  const join = (...lists: readonly string[][]) => [...new Set(lists.flat())].sort();
  const courts = PARK_TEAMS.map((t) => courtNeeds(t.id));
  const lot = FOOTBALL_TEAMS.map((t) => lotNeeds(t.id));
  return (made = [join(...courts, ...lot)]);
}
/** Which wardrobe a set of needs is rounded up to (its place in `wardrobes()`), and what it leaves out. */
export function wardrobeOf(needs: Iterable<string>): { at: number; extra: string[] } {
  const want = [...new Set(needs)];
  const all = wardrobes();
  let best = { at: 0, extra: want };
  for (let at = 0; at < all.length; at++) {
    const extra = want.filter((k) => !all[at]!.includes(k));
    // (The first that holds it all; failing that, the one that leaves the least out, the earlier of two alike.)
    if (!extra.length) return { at, extra };
    if (extra.length < best.extra.length) best = { at, extra };
  }
  return best;
}
/** For `dressGame`: a game's needs, rounded up. Nobody dressed stays nobody dressed (no clothes in the paint at all). */
export function roundUp(needs: readonly string[]): string[] {
  if (!needs.length) return [];
  const { at, extra } = wardrobeOf(needs);
  return [...wardrobes()[at]!, ...extra];
}
