/**
 * Rebuild · football — what everybody made up wears (career/numbers.ts): a number a real one at his spot would. The league file's players keep theirs;
 * their ids are numbers ("00-0033878"), so everybody else is made up, the draft picks too, who arrive with none. New look only. Changes the save; a
 * second time changes nothing. Seeded by the man himself, so no other die moves.
 */
import { dress, type Man } from "../career/numbers";
import { arcadeOn } from "./arcade";
import type { RebuildSave } from "./season";

const isMade = (id: string) => !!id && !/^\d/.test(id);

export function fitNumbers(save: RebuildSave): void {
  if (!arcadeOn()) return;
  const rule = { sport: "nfl" as const, level: "pro" as const, seed: save.seed, made: isMade };
  const teams = new Map<number, Man[]>(), alone: Man[] = [...(save.prospects ?? [])];
  for (const p of save.players) {
    if (p.t >= 0) teams.set(p.t, [...(teams.get(p.t) ?? []), p]);
    else alone.push(p);
  }
  for (const p of alone) dress([p], rule);
  for (const men of teams.values()) dress(men, rule);
}
