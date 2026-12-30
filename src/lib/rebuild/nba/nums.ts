/**
 * Rebuild · basketball — what everybody made up wears (career/numbers.ts). The league's own players have an ESPN number for an id and keep their jersey.
 * Those the app made ("g…") and the draft picks ("c…", "d…"), who get theirs by chance at any spot, wear one that suits them. New look only. Changes the
 * save; a second time changes nothing. The die that first gave him a number is still rolled, so names and ratings stay as they were.
 */
import { dress, type Man } from "../../career/numbers";
import { arcadeOn } from "../arcade";
import type { NbaSave } from "./save";

const isMade = (id: string) => /^[gcd]\d/.test(id);

export function fitNumbers(save: NbaSave): void {
  if (!arcadeOn()) return;
  const rule = { sport: "nba" as const, level: "pro" as const, seed: save.seed, made: isMade };
  const teams = new Map<number, Man[]>();
  for (const p of save.players) {
    if (p.t >= 0) teams.set(p.t, [...(teams.get(p.t) ?? []), p]);
    else dress([p], rule);
  }
  for (const men of teams.values()) dress(men, rule);
}
