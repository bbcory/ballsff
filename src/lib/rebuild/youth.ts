/**
 * The computer's depth charts. New franchises with `youth` on: a team that is rebuilding or out of it starts a man under 24
 * who is within three points of the veteran (27 or older) ahead of him. Everybody else: by overall. Pure.
 */
import { autoDepth } from "./depth";
import { STARTERS } from "./positions";
import type { RebuildSave } from "./season";
import { teamMode } from "./trade";
import type { DepthChart, Player, Pos } from "./types";

export const YOUNG = 24;
export const VETERAN = 27;
export const CLOSE = 3;

/** Move close-enough young men over veteran starters, best young man first. */
export function playYouth(depth: DepthChart, byId: Map<string, Player>): DepthChart {
  const out: DepthChart = {};
  for (const pos of Object.keys(depth) as Pos[]) {
    const list = [...(depth[pos] ?? [])];
    for (let i = Math.min(STARTERS[pos], list.length) - 1; i >= 0; i--) {
      const vet = byId.get(list[i]!)!;
      if (vet.age < VETERAN) continue;
      const j = list.findIndex((id, k) => k >= STARTERS[pos] && byId.get(id)!.age < YOUNG && byId.get(id)!.ovr >= vet.ovr - CLOSE);
      if (j >= 0) [list[i], list[j]] = [list[j]!, list[i]!];
    }
    out[pos] = list;
  }
  return out;
}

/** The chart the computer sets for team `t` from this roster. */
export function aiDepth(save: RebuildSave, t: number, roster: Player[]): DepthChart {
  const depth = autoDepth(roster);
  if (!save.youth || teamMode(save, t) !== "rebuild") return depth;
  return playYouth(depth, new Map(roster.map((p) => [p.id, p])));
}

/** The word that starts it: `?youth=2`, in the new look, when the franchise is made. */
export const youthWord = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("youth") === "2";
