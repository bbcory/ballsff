import { describe, expect, it } from "vitest";
import { PACK as BASKETBALL } from "@/lib/career/nba/tale";
import { SOMEBODY } from "@/lib/career/nba/tale/somebody";
import { NAME } from "@/lib/career/nba/tale/name";
import { TURN } from "@/lib/career/nba/tale/turn";
import { AGAIN } from "@/lib/career/nba/tale/again";
import { LAST } from "@/lib/career/nba/tale/last";
import { MARKED } from "@/lib/career/nba/tale/marked";
import { CHAIR } from "@/lib/career/nba/tale/chair";
import { PACK as FOOTBALL } from "@/lib/career/nfl/tale";
import { YEARS } from "@/lib/career/nfl/tale/years";
import { IN_TOWN } from "@/lib/career/tale/in-town";
import { AT_HOME, homePlace } from "./home-tales";
import { FURNITURE } from "./his-room";
import { DEEP, HOME_IN, groundOf } from "./his-walk";
import { shotOf } from "./street-tale";
import { free } from "./walk-map";

const EVERY = [CHAIR, SOMEBODY, NAME, TURN, AGAIN, LAST, MARKED, BASKETBALL, FOOTBALL, YEARS].flatMap((p) => p.moments);
const linesOf = (id: string) => { const m = EVERY.find((x) => x.id === id)!; return [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])]; };
const ids = Object.keys(AT_HOME), ground = groundOf(FURNITURE);
describe("the scenes in his own place", () => {
  it("are the ones the town says wait there, and all of them", () => {
    expect(ids.sort()).toEqual(Object.entries(IN_TOWN).filter(([, x]) => x.room === "AT HOME").map(([id]) => id).sort());
  });
  it("bring at most two, who speak in it, and look elsewhere only for words that are said", () => {
    for (const id of ids) {
      const s = AT_HOME[id]!, said = linesOf(id);
      expect(s.comes.length, id).toBeLessThanOrEqual(2);
      expect(s.comes.some((c) => said.some((l) => l.who === c.who)), id).toBe(true);
      for (const l of said) expect(homePlace(id)!.shots[shotOf(homePlace(id)!, { id: l.who, t: typeof l.t === "string" ? l.t : "…" })], `${id} ${l.who}`).toBeTruthy();
    }
    const words = ids.flatMap(linesOf).map((l) => (typeof l.t === "string" ? l.t : ""));
    for (const id of ids) for (const x of AT_HOME[id]!.seen ?? []) expect(words.some((t) => x.says.test(t)), `${id} ${String(x.says)}`).toBe(true);
  });
  it("see them from inside the room, and not with their nose at the lens", () => {
    for (const id of ids) for (const [name, v] of Object.entries(homePlace(id)!.shots)) for (const from of [v.from, v.up?.from ?? v.from]) {
      expect([Math.abs(from[0]) < 7.9, from[1] < 8.7, from[2] < -0.3 && from[2] > -2 * DEEP + 0.4], `${id} ${name} ${from.join()}`).toEqual([true, true, true]);
      if (AT_HOME[id]!.comes.some((c) => c.who === name)) expect(0.94 * Math.hypot(v.to[0] - from[0], v.to[1] - from[1], v.to[2] - from[2]), `${id} ${name}`).toBeGreaterThan(4);
    }
  });
  it("leave him standing free in the room, from where he gets to the door", () => {
    for (const id of ids) {
      const h = AT_HOME[id]!.him, boxes = AT_HOME[id]!.comes.map((c) => ({ name: c.who, x0: c.at[0] - (c.how === "lies" ? 6.6 : 0.8), x1: c.at[0] + 0.8, z0: c.at[1] - 0.9, z1: c.at[1] + 0.9 }));
      const g = { ...ground, boxes: [...ground.boxes, ...boxes] };
      expect(free(h.x, h.z, [], g), id).toBe(true);
      // (Any way round there is, in half foot steps.)
      const key = (x: number, z: number) => `${Math.round(x * 2)},${Math.round(z * 2)}`, seen = new Set([key(h.x, h.z)]), next: [number, number][] = [[h.x, h.z]];
      let out = false;
      while (next.length && !out) {
        const [x, z] = next.pop()!;
        out = Math.hypot(x - HOME_IN[0], z - HOME_IN[1]) < 1;
        for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) if (!seen.has(key(x + dx, z + dz)) && free(x + dx, z + dz, [], g)) (seen.add(key(x + dx, z + dz)), next.push([x + dx, z + dz]));
      }
      expect(out, id).toBe(true);
    }
  });
});
