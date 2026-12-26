/**
 * Park football · who he is: one of his own football career players, or the stand-in.
 *
 * READING ONLY. Nothing here writes to a career save, and nothing that happens in the park goes back into one.
 *
 * In the Lot he throws, catches, runs, covers and rushes in the same game, whatever he is in his career, and the four with him and
 * the five against him are park players. A career player only has the ratings of his own position (a passer has no catching or
 * tackling at all). So he comes as himself (name, number, height and weight, look) on the stand-in's ratings, with what his career
 * trained a little better (`own`), and within that half of what makes one of his ratings different from his others. No rating ends
 * more than `most` from the stand-in's. A passer throws better than the stand-in and tackles like him; nobody is helpless at a job
 * his career never asked of him, and nobody arrives 20 better than the men he plays with. (My choice of numbers; not measured yet.)
 */
import type { CareerPlayer } from "@/lib/career/contract";
import { toPlayer } from "@/lib/career/nfl/engine/me";
import { loadCareer } from "@/lib/career/store";
import type { Attrs, Player } from "@/lib/rebuild/types";
import { stand } from "./lot/game";

/** What a rating of his own position gets, how much of his own shape is kept, and the most any one rating may differ from the stand-in's. */
export const LOT_YOU = { own: 4, keep: 0.5, most: 10 } as const;
/** Him in the park, with his career look carried along for whoever draws him. */
export type LotYou = Player & { look?: CareerPlayer["look"] };

/** A career player as he plays in the Lot. A copy: the career's own object is not touched. */
export function lotPlayer(c: CareerPlayer): LotYou {
  const [him, base] = [toPlayer(c), stand()];
  const his = him.a as unknown as Record<string, number | undefined>;
  const std = base.a as unknown as Record<string, number>;
  const got = Object.keys(std).map((k) => his[k]).filter((v): v is number => typeof v === "number");
  const mean = got.length ? got.reduce((s, v) => s + v, 0) / got.length : 0;
  const a = Object.fromEntries(
    Object.entries(std).map(([k, v]) => {
      const mine = his[k];
      const by = typeof mine === "number" ? Math.max(-LOT_YOU.most, Math.min(LOT_YOU.most, LOT_YOU.own + (mine - mean) * LOT_YOU.keep)) : 0;
      return [k, Math.round(Math.max(40, Math.min(99, v + by)))];
    }),
  ) as unknown as Attrs;
  // (In the down he is lined up by where he stands, not by his career position; the park's men are all listed the same way.)
  return { ...base, id: him.id, n: him.n, j: him.j, age: him.age, ht: him.ht, wt: him.wt, a, look: c.look };
}

/** Him for one pick: `slot` a football career on this phone, or null (or an empty slot) for the stand-in. Never writes anything. */
export async function lotYou(slot: number | null): Promise<LotYou> {
  const save = slot === null ? null : await loadCareer("nfl", slot).catch(() => null);
  return save ? lotPlayer(save.player) : stand();
}
