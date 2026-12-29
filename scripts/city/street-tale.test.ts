import { describe, expect, it } from "vitest";
import { CHAIR } from "@/lib/career/nba/tale/chair";
import { PACK as BASKETBALL } from "@/lib/career/nba/tale";
import { SOMEBODY } from "@/lib/career/nba/tale/somebody";
import { NAME } from "@/lib/career/nba/tale/name";
import { TURN } from "@/lib/career/nba/tale/turn";
import { AGAIN } from "@/lib/career/nba/tale/again";
import { LAST } from "@/lib/career/nba/tale/last";
import { PACK as FOOTBALL } from "@/lib/career/nfl/tale";
import { YEARS } from "@/lib/career/nfl/tale/years";
import { IN_TOWN } from "@/lib/career/tale/in-town";
import type { TaleLine, TaleNow } from "@/lib/career/tale/types";
import { between, shotOf } from "./street-tale";
import { PLACES } from "./street-tales";
import { GUESTS } from "./tale-cast";
import { BESIDE } from "./ghost";
import { doorAt, walk } from "./walk-map";
import { FIELD_GROUND, atGate } from "./football-map";
import { HOOPS_ST, walksOn } from "./hoops-walk";

const hoops = walksOn(HOOPS_ST);

const now = { last: { stats: { pts: 19 } }, save: { player: { last: "Cole" }, facts: [], story: { cast: {} } }, tale: { people: {} } } as unknown as TaleNow;
/** (Words worked out from a whole career are not made here: who says it is enough.) */
const text = (l: TaleLine): string => { if (typeof l.t === "string") return l.t; try { return l.t(now); } catch { return "…"; } };

const EVERY = [...[CHAIR, SOMEBODY, NAME, TURN, AGAIN, LAST].flatMap((p) => p.moments), ...BASKETBALL.moments, ...FOOTBALL.moments, ...YEARS.moments];
describe("the scenes on the street", () => {
  it("knows the lines it looks elsewhere for by the words they have now", () => {
    const said = EVERY.flatMap((m) => [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])]).map((l) => (typeof l.t === "string" ? l.t : ""));
    for (const [room, p] of Object.entries(PLACES)) for (const s of p.seen ?? []) expect(said.some((t) => s.says.test(t)), `${room}: ${String(s.says)}`).toBe(true);
  });
  it("leave him where he can walk away, every way there is room, and at no door", () => {
    for (const [room, p] of Object.entries(PLACES)) {
      const ground = p.part === "field" ? (x: number, z: number, dx: number, dz: number) => walk(x, z, dx, dz, [], undefined, FIELD_GROUND) : p.part === "hoops" ? hoops.walk : (x: number, z: number, dx: number, dz: number) => walk(x, z, dx, dz, []);
      const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => {
        const a = (i * Math.PI) / 4;
        let [x, z] = [p.him.x, p.him.z];
        for (let k = 0; k < 20; k++) [x, z] = ground(x, z, Math.sin(a) * 0.2, Math.cos(a) * 0.2);
        return Math.hypot(x - p.him.x, z - p.him.z) > 2.5;
      });
      expect(free.length, room).toBeGreaterThanOrEqual(4);
      expect(p.part === "field" ? atGate(p.him.x, p.him.z) : p.part === "hoops" ? hoops.door(p.him.x, p.him.z) : doorAt(p.him.x, p.him.z), room).toBeFalsy();
    }
  });
  it("have a place, and a picture for every line", () => {
    for (const [id, at] of Object.entries(IN_TOWN)) {
      if (at.room === "FRESH CUTS" || at.room === "AT HOME") continue;
      const p = PLACES[at.room]!, m = EVERY.find((x) => x.id === id)!;
      expect(p, id).toBeTruthy();
      for (const l of [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])]) {
        expect(p.shots[shotOf(p, { id: l.who, t: text(l) })], `${id}: ${l.who}`).toBeTruthy();
        // (On the phone somebody is only heard.)
        if (!["narrator", "you", "quade"].includes(l.who) && !p.others) expect(p.body[l.who], `${id}: ${l.who}`).toBeTruthy();
      }
    }
  });
  it("bring somebody only for a scene that has a place, somebody who speaks in it", () => {
    for (const [id, g] of Object.entries(GUESTS)) {
      const m = EVERY.find((x) => x.id === id)!;
      expect(IN_TOWN[id], id).toBeTruthy();
      expect([...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])].some((l) => l.who === g.who), id).toBe(true);
      expect(PLACES[IN_TOWN[id]!.room]!.body[g.who], id).toBeTruthy();
    }
  });
  it("look at people from far enough that they don't thin away as somebody beside the camera", () => {
    for (const [room, p] of Object.entries(PLACES))
      for (const shot of new Set(Object.values(p.who))) {
        const v = p.shots[shot]!;
        // (It goes six hundredths nearer, and a hand is held out a foot and a half.)
        expect(0.94 * Math.hypot(v.to[0] - v.from[0], v.to[1] - v.from[1], v.to[2] - v.from[2]) - 1.5, `${room} ${shot}`).toBeGreaterThan(BESIDE);
      }
  });
  it("the camera turns the short way round", () => {
    const a = { from: [0, 6, 0] as [number, number, number], to: [1, 6, -10] as [number, number, number], deg: 38 }, b = { ...a, to: [-1, 6, -10] as [number, number, number] };
    const m = between(a, b, 0.5);
    expect(m.to[2] - m.from[2]).toBeLessThan(-9);
  });
});
