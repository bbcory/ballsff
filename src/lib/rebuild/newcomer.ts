/**
 * A man you trade for or sign goes where he belongs on your depth chart, by overall: ahead of the first man at his position
 * who is rated lower. The rest keep your order. Pure.
 */
import { isActive } from "./depth";
import { STARTERS } from "./positions";
import { depthOf, type RebuildSave } from "./season";
import type { Player, Pos } from "./types";

export interface Placed {
  p: Player;
  /** The man right ahead of him, when he doesn't start. */
  behind?: Player;
}

export function placeNewcomer(save: RebuildSave, id: string): Placed | null {
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t !== save.team || !isActive(p)) return null;
  const chart = depthOf(save, save.team);
  const byId = new Map(save.players.map((x) => [x.id, x]));
  const list = (chart[p.p] ?? []).filter((x) => x !== id);
  const found = list.findIndex((x) => byId.get(x)!.ovr < p.ovr);
  const at = found < 0 ? list.length : found;
  list.splice(at, 0, id);
  save.depth[save.team] = { ...chart, [p.p]: list };
  return { p, ...(at < STARTERS[p.p] ? {} : { behind: byId.get(list[at - 1]!)! }) };
}

/** The line said about him. */
export const placedLine = (r: Placed) => `${r.p.n}: ${r.behind ? `he's behind ${r.behind.n}` : "he starts now"}.`;

/** Why a better man sits: he has no place on your chart yet, or that is its order. */
export function whySits(save: RebuildSave, pos: Pos, betterId: string): string {
  return (save.depth[save.team]?.[pos] ?? []).includes(betterId) ? "That's the order on your chart." : "He just came and isn't placed yet.";
}
