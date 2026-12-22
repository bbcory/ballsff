/**
 * Rebuild — Spotlight. Pure.
 *
 * A Cornerstone who has earned Spotlight (traits.ts hasSpotlight) plays above
 * his rating when the game is on the line: the ratings behind his signature
 * ability go up by SPOT_LIFT for that snap. The same rule applies to every
 * team, a person's or the computer's, and it never moves his rating on the
 * sheet. Simulated, watched and play-called games apply it in sim.ts; Jump In
 * can apply it by handing `spotlit(player)` to a down played in a spotlight
 * moment.
 */
import { abilityOf, type Ability } from "./play/stars";
import { hasSpotlight } from "./traits";
import type { AttrKey, Player } from "./types";

/** Rating points added in a spotlight moment. */
export const SPOT_LIFT = 4;

/** The ratings behind each signature ability. */
export const SPOT_KEYS: Record<Ability, AttrKey[]> = {
  cannon: ["thp", "thd"],
  dime: ["ths", "thm"],
  escape: ["elu", "tor", "tup"],
  ankle: ["elu", "agi"],
  truck: ["pow", "bsc"],
  burner: ["spd", "acc"],
  jump: ["cit", "cth"],
  yac: ["yac", "elu"],
  route: ["rte", "rel"],
  anchor: ["pbk", "rbk"],
  wrecker: ["prp", "prf"],
  enforcer: ["tak", "rsh"],
  lockdown: ["man", "zon"],
  hawk: ["zon", "bsk"],
};

/** When Spotlight is on, in words. */
export const SPOT_RULE = "On in the fourth quarter or overtime of a one-score game, and in the second half of a playoff game within two scores.";

/** Is this snap a spotlight moment? `margin` is one side's score minus the other's. */
export function spotlightMoment(x: { q: number; margin: number; playoff?: boolean | undefined }): boolean {
  const m = Math.abs(x.margin);
  return (x.q >= 4 && m <= 8) || (!!x.playoff && x.q >= 3 && m <= 16);
}

/** The rating points he adds in a spotlight moment (null when he doesn't have Spotlight). */
export function spotlightLift(p: Player | undefined, by = SPOT_LIFT): Partial<Record<AttrKey, number>> | null {
  if (!p || !hasSpotlight(p)) return null;
  const ab = abilityOf(p);
  if (!ab) return null;
  return Object.fromEntries(SPOT_KEYS[ab].map((k) => [k, by]));
}

/** The player as he plays in a spotlight moment: a copy with the lift applied (himself when he has no Spotlight). */
export function spotlit(p: Player): Player {
  const lift = spotlightLift(p);
  if (!lift) return p;
  const a = { ...p.a };
  for (const [k, v] of Object.entries(lift) as [AttrKey, number][]) a[k] = Math.min(99, (a[k] ?? 60) + v);
  return { ...p, a };
}
