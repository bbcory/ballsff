/**
 * City · "Keep it" in FRESH CUTS' chair: the cut goes where his hair lives, in the save of the player who walks the City (city-you.ts picks him),
 * so City, Park and career all show it. His own hair colour stays. Nobody made yet: kept on the phone, for the City's plain man.
 */
import { CHIN, CUTS } from "./cuts-data";
import { spotsOfYou } from "./city-you";
import { listCareers, loadCareer, writeStep } from "@/lib/career/store";
import { phone } from "@/lib/park/kept";

export interface Cut {
  hair: string;
  beard: string;
}
const KEY = "bb-city-cut";
const known = (c: Cut): boolean => CUTS.some((x) => x.id === c.hair) && CHIN.some((x) => x.id === c.beard);

/** The plain man's kept cut, if one is. */
export function keptCut(store = phone()): Cut | null {
  try {
    const c = JSON.parse(store?.getItem(KEY) ?? "null") as Cut | null;
    return c && known(c) ? c : null;
  } catch {
    return null;
  }
}

const real = { load: loadCareer, list: listCareers, write: writeStep };

/** True: it is in his save. False: there is no made player (kept on the phone), or the save changed under it (tried again next time he keeps). */
export async function keepCut(cut: Cut, io = real, store = phone(), now = Date.now()): Promise<boolean> {
  if (!known(cut)) return false;
  for (const [sport, slot] of spotsOfYou(store)) {
    const save = await io.load(sport, slot).catch(() => null);
    if (!save?.player) continue;
    const card = (await io.list(sport).catch(() => []))[slot];
    const look = save.player.look;
    if (!card || !look) return false;
    const next = {
      ...save,
      updated: now,
      player: {
        ...save.player,
        look: {
          ...look,
          hair: { ...look.hair, style: CUTS.find((x) => x.id === cut.hair)!.style },
          beard: { ...look.beard, style: CHIN.find((x) => x.id === cut.beard)!.style },
        },
      },
    };
    return io.write(save, next, { ...card, updated: now }).catch(() => false);
  }
  store?.setItem(KEY, JSON.stringify(cut));
  return false;
}
