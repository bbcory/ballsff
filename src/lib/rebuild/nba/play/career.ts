/**
 * Rebuild NBA · Gameday — what a Career player brings to a game beyond the league's 14 skills. Pure.
 *
 * The league runs on 14 skills (`NAttrs`). A created player has 22: finishing is four skills, handling two, passing
 * two, athleticism five. When a player carries `cx` (only Career puts it there), the game reads those finer ratings
 * wherever they say more; everyone else gets them worked out from the 14 so that **nothing changes for them**:
 * `fineOf` of a player without `cx` gives back exactly the numbers the game used before.
 *
 * Career's own folder (src/lib/career/nba/engine) builds `cx`; see its HANDOFF.md for what each rating does here.
 */
import type { PPlayer } from "./sim";

/** The finer ratings, 25–99. */
export interface Fine {
  /** Finishing: standing close shots, lay-ups on the move, dunks, post moves. */
  cls: number;
  lay: number;
  dnk: number;
  pst: number;
  /** Handle (keeping it, dribble moves) and how much speed he keeps with the ball. */
  hnd: number;
  swb: number;
  /** Passing: how hard and true, and what he sees. */
  pac: number;
  vsn: number;
  /** The body. */
  spd: number;
  acc: number;
  vrt: number;
  str: number;
  sta: number;
}

/** What Career adds to a player in a game. */
export interface CareerExt {
  f: Fine;
  /** Badges on for this game: id → rarity (1 Bronze … 5 Legend). Real players get theirs worked out from ratings. */
  b?: Record<string, number>;
  /** The heat-up ability he carries, if any. */
  sig?: string;
  /** Chosen animation set by slot. Looks only, except where a set's notes say so (release speed). */
  an?: Record<string, string>;
}

const cache = new WeakMap<PPlayer, Fine>();

/** His finer ratings: his own if he has them, otherwise the league skill each one came from. */
export function fineOf(pl: PPlayer): Fine {
  if (pl.cx) return pl.cx.f;
  let f = cache.get(pl);
  if (!f) {
    const a = pl.a;
    f = { cls: a.ins, lay: a.ins, dnk: a.ins, pst: a.ins, hnd: a.hnd, swb: a.hnd, pac: a.pas, vsn: a.pas, spd: a.ath, acc: a.ath, vrt: a.ath, str: strengthGuess(pl), sta: 75 };
    cache.set(pl, f);
  }
  return f;
}

/** A league player's strength, from his size and athleticism (the league has no strength rating). Only read in a game with a Career player in it. */
export function strengthGuess(pl: Pick<PPlayer, "ht" | "wt" | "a">): number {
  const wt = pl.wt ?? 195 + (pl.ht - 75) * 6.5;
  return Math.max(35, Math.min(97, Math.round(58 + (pl.ht - 76) * 1.6 + (wt - (195 + (pl.ht - 75) * 6.5)) * 0.22 + (pl.a.ath - 70) * 0.2)));
}

/** A badge's rarity on this player (0 = he doesn't have it on). */
export const badgeOf = (pl: PPlayer, id: string): number => pl.cx?.b?.[id] ?? 0;

/** A game where a person plays one player (sim.ts `SimOptions.career`). */
export interface CareerRules {
  /** His team (0 home, 1 away) and his id on its roster. */
  team: 0 | 1;
  id: string;
  /** 0…100: how much his teammates look for him when the game starts. Good plays raise it during the game, bad ones lower it. */
  chem: number;
  /** 0…100: how much the coach lets him do. Under 55 he runs what is called; from there he may call plays with the ball. */
  trust: number;
}
