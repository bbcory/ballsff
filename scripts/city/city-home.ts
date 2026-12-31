/**
 * The parent on Coral Street, from the career on this phone: the one played last, the same list his own place reads (his-room.ts).
 * Reads only, keeps nothing but the two lines.
 */
import { fromHome, type FromHome } from "@/lib/city/from-home";
import { told, type Told } from "@/lib/city/talk";
import { give, purse } from "@/lib/city/coins";
import { JERSEY_ID, jerseyOf, type Jersey } from "@/lib/city/jersey";
import { keepOutfit, myOutfit } from "@/components/park/clothes/mine";
import { listCareers, loadCareer } from "@/lib/career/store";
import { theirs } from "./from-career";
import { spotsOfYou } from "./city-you";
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

/** His own jersey, of the career the street talks about (lib/city/jersey.ts). A trade: what he has of it, and on him, takes the new colors. */
export async function cityJersey(list: typeof listCareers = listCareers, load: typeof loadCareer = loadCareer, spots = spotsOfYou()): Promise<Jersey | null> {
  try {
    const cards = (await Promise.all([list("nba"), list("nfl")])).flat().flatMap((c) => (c ? [c] : []));
    // (Of the very career whose number he wears in the City, city-you.ts: not of whichever was played last.)
    for (const [sport, slot] of spots) {
      const c = cards.find((k) => k.sport === sport && k.slot === slot);
      const save = c && (await load(sport, slot).catch(() => null));
      if (!c || !save?.player) continue;
      const jersey = jerseyOf(told(save), c);
      const had = purse().owned.find((o) => o.id === JERSEY_ID);
      if (jersey && had && JSON.stringify(had.set) !== JSON.stringify(jersey.set)) {
        const on = myOutfit();
        if (Object.entries(had.set).every(([k, v]) => (on as unknown as Record<string, unknown>)[k] === v)) keepOutfit({ ...on, ...jersey.set });
        give({ id: JERSEY_ID, name: jersey.name, set: jersey.set });
      }
      return jersey;
    }
  } catch {
    // (A save that can't be read is no career to the street.)
  }
  return null;
}

/** Who wears his jersey once there is one. */
export const FANS: ReadonlySet<string> = new Set(["city-moe", "city-dee"]);
export function inJersey(p: FullPerson, jersey: Jersey | null): FullPerson {
  if (!jersey || !FANS.has(p.id)) return p;
  return { ...p, num: jersey.num, day: { ...p.day, ...jersey.set }, night: { ...p.night, ...jersey.set } };
}

/** A career's parent may be Mom: the same walk, toolbox and work clothes, on a woman's figure (Dee's, gone grey). */
export function asParent(p: FullPerson, home: FromHome | null): FullPerson {
  if (p.id !== "city-dad" || home?.name !== "Mom") return p;
  const her = NEAR.find((n) => n.id === "city-dee")!, hero = her.look.hero!;
  return { ...p, name: "Mom", size: her.size, look: { ...her.look, hero: { ...hero, face: { ...hero.face, age: 0.7, bags: 0.35, fold: 0.45 }, hair: { ...hero.hair!, color: "#77726c" } } } };
}
