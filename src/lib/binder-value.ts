/**
 * Binder Value: one number for a collection of Set Cards. Pure and tested.
 *   card points = finish points × (1.25 for an insert) × serial bonus (#1 ×1.5,
 *                 #2–#5 ×1.2) + a small bump for the game's BB Score
 *   + 2 per different player collected (variety counts)
 * Rarer finishes are worth far more, so one Black 1/1 outweighs a stack of Base.
 */
import type { Finish } from "./packs";

export const FINISH_POINTS: Record<Finish, number> = {
  base: 1, holo: 3, refractor: 5, ice: 12, glass: 18, nebula: 25, goldfoil: 40, molten: 90, super: 200, moment: 250, black: 1000,
};
export const INSERT_MULT = 1.25;
export const PLAYER_POINTS = 2;

export interface ValueCard {
  finish: Finish;
  cardType?: string | null | undefined;
  serial: number | null;
  bbScore: number;
  athleteId: string;
  sport: string;
}

export function cardPoints(c: ValueCard): number {
  const base = FINISH_POINTS[c.finish] ?? 1;
  const insert = c.cardType && c.cardType !== "base" ? INSERT_MULT : 1;
  const serial = c.serial === 1 ? 1.5 : c.serial != null && c.serial <= 5 ? 1.2 : 1;
  const game = Math.max(0, Math.min(100, Number.isFinite(c.bbScore) ? c.bbScore : 0)) / 100;
  return base * insert * serial + game;
}

export function binderValue(cards: ValueCard[]): { value: number; cards: number; players: number; best: ValueCard | null } {
  let total = 0;
  let best: ValueCard | null = null;
  const players = new Set<string>();
  for (const c of cards) {
    const p = cardPoints(c);
    total += p;
    players.add(`${c.sport}:${c.athleteId}`);
    if (!best || p > cardPoints(best)) best = c;
  }
  return { value: Math.round(total + players.size * PLAYER_POINTS), cards: cards.length, players: players.size, best };
}
