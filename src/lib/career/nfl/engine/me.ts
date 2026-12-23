/**
 * Career · Football · the created player as the game engine sees him: a Rebuild `Player` with his ratings of today,
 * put into his team's lineup (or kept out of it for the drives he sits).
 */
import { autoDepth, lineupFrom, type Lineup } from "@/lib/rebuild/depth";
import { STARTERS, ovrFrom } from "@/lib/rebuild/positions";
import type { Attrs, Player, Pos } from "@/lib/rebuild/types";
import type { CareerPlayer, FootballPos, Side } from "../../contract";

/** The career player as a Rebuild player, at today's ratings. */
export function toPlayer(c: CareerPlayer): Player {
  const pos = c.pos as FootballPos;
  const a = { ...c.now } as Attrs;
  return {
    id: c.id, n: `${c.first} ${c.last}`.trim(), p: pos, t: 0, j: c.num, age: c.age, ht: c.body.ht, wt: c.body.wt, col: "", exp: 0, dy: 0, dr: 0, dp: 0, h: "", e: "",
    ovr: ovrFrom(pos, a), pot: ovrFrom(pos, c.ceil as Attrs), dev: 0, arch: "", a, st: "act",
  };
}

/** How many at his position are on the field in the game engine (it plays 11 personnel against nickel). */
const ON_FIELD: Record<FootballPos, number> = { QB: 1, RB: 1, WR: 3, TE: 1, EDGE: 2, LB: 2, CB: 3, S: 2 };

/**
 * His team's lineup with him on the field (`inn`) and with him on the bench (`out`). On the field he takes the spot
 * his rating earns among the starters, or the last starting spot if it doesn't earn one: the coach put him in.
 */
export function lineups(side: Side, me: Player): { inn: Lineup; out: Lineup } {
  const roster = [...(side.roster as Player[]).filter((p) => p.id !== me.id), me];
  const depth = autoDepth(roster);
  const pos = me.p as FootballPos & Pos;
  const order = (depth[pos] ?? []).filter((id) => id !== me.id);
  const byId = new Map(roster.map((p) => [p.id, p]));
  const n = Math.max(1, ON_FIELD[pos] ?? STARTERS[pos]);
  const rank = order.filter((id) => (byId.get(id)?.ovr ?? 0) > me.ovr).length;
  const at = Math.min(rank, n - 1);
  const inn = lineupFrom({ ...depth, [pos]: [...order.slice(0, at), me.id, ...order.slice(at)] }, roster);
  const out = lineupFrom({ ...depth, [pos]: order }, roster.filter((p) => p.id !== me.id));
  return { inn, out };
}

export const lineupOf = (side: Side): Lineup => lineupFrom(autoDepth(side.roster as Player[]), side.roster as Player[]);
