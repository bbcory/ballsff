/**
 * The parent on Coral Street, from the career on this phone: the one played last, the same list his own place reads (his-room.ts).
 * Reads only, keeps nothing but the two lines.
 */
import { fromHome, type FromHome } from "@/lib/city/from-home";
import { told, type Told } from "@/lib/city/talk";
import { listCareers, loadCareer } from "@/lib/career/store";
import { theirs } from "./from-career";
import { NEAR, type FullPerson } from "./people";

export async function cityHome(list: typeof listCareers = listCareers, load: typeof loadCareer = loadCareer): Promise<(FromHome & { told?: Told | null }) | null> {
  try {
    const cards = theirs((await Promise.all([list("nba"), list("nfl")])).flat().flatMap((c) => (c ? [c] : [])));
    for (const c of cards) {
      const save = await load(c.sport, c.slot).catch(() => null);
      if (save) {
        const home = fromHome(save);
        return home && { ...home, told: told(save) };
      }
    }
  } catch {
    // (A save that can't be read is no career to the street.)
  }
  return null;
}

/** A career's parent may be Mom: the same walk, toolbox and work clothes, on a woman's figure (Dee's, gone grey). */
export function asParent(p: FullPerson, home: FromHome | null): FullPerson {
  if (p.id !== "city-dad" || home?.name !== "Mom") return p;
  const her = NEAR.find((n) => n.id === "city-dee")!, hero = her.look.hero!;
  return { ...p, name: "Mom", size: her.size, look: { ...her.look, hero: { ...hero, face: { ...hero.face, age: 0.7, bags: 0.35, fold: 0.45 }, hair: { ...hero.hair!, color: "#77726c" } } } };
}
