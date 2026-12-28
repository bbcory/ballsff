/**
 * Career · Football: the two made-up men of the rookie season on the roster of the club that takes him. The veteran (Crandall) on the 53 and the
 * practice squad man (Sut). Both are rated under everybody at his position and under him, so nobody's place moves and the club is no stronger. Pure.
 */
import { archetypeFor, ovrFrom } from "@/lib/rebuild/positions";
import { buildAttrs } from "@/lib/rebuild/ratings";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { Player } from "@/lib/rebuild/types";
import type { CareerPlayer } from "../../contract";
import { meId } from "../world/roster";
import { rngFor } from "../world/util";

export const ROOM = [
  { id: "g-tape-crandall", name: "Dale Crandall", st: "act", exp: 11, age: 34, under: 1 },
  { id: "g-tape-sut", name: "Wendell Sutter", st: "ps", exp: 3, age: 26, under: 3 },
] as const;

export function seatRoom(save: RebuildSave, p: CareerPlayer, seed: number): void {
  const me = save.players.find((x) => x.id === meId(p));
  if (!me || me.t < 0 || save.players.some((x) => x.id === ROOM[0].id)) return;
  const there = save.players.filter((x) => x.t === me.t && x.p === me.p);
  const low = Math.min(...there.map((x) => x.ovr), me.ovr);
  const worn = new Set(save.players.filter((x) => x.t === me.t).map((x) => x.j));
  for (const m of ROOM) {
    const rng = rngFor(seed, "tape-room", m.id);
    const at = rng.int(2 ** 31);
    let want = low - m.under, a = buildAttrs(me.p, want, {}, at);
    while (ovrFrom(me.p, a) >= low && want > 20) a = buildAttrs(me.p, --want, {}, at);
    let num = 1 + rng.int(98);
    while (worn.has(String(num))) num = 1 + (num % 98);
    worn.add(String(num));
    const ovr = ovrFrom(me.p, a);
    const man: Player = { id: m.id, n: m.name, p: me.p, t: me.t, j: String(num), age: m.age, ht: me.ht, wt: me.wt, col: "", exp: m.exp, dy: 0, dr: 0, dp: 0, h: "", e: "", ovr, pot: ovr, dev: 0, arch: archetypeFor(me.p, a), a, st: m.st };
    save.players.push(man);
  }
}
