import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inkFor, inkSpec, INK_AT } from "@/components/rebuild/athlete/arcade-ink";
import { arcadeAppearance } from "@/components/rebuild/nba/gameday/arcade-looks";
import { inkIds, inkOf, inkSeed, readInk } from "./ink";
import { appearanceOf } from "./nba/play/appearance";
import { footballLook } from "./play/looks";

const men = (f: string) =>
  (
    JSON.parse(readFileSync(`public/rebuild-data/${f}.json`, "utf8")) as {
      players: { id: string; ht: number; wt: number; p: never }[];
    }
  ).players;
const nba = new Map(men("nba.v1").map((p) => [p.id, p]));
const nfl = new Map(men("nfl.v7").map((p) => [p.id, p]));

describe("who has tattoos", () => {
  it("reads the letters", () => {
    expect(readInk("0sncR")).toEqual({ armR: "full", neck: "few", chest: "few", legR: "few" });
  });
  it("only marks men who are in the league files, each with something", () => {
    for (const id of inkIds()) {
      expect(nba.has(id) || nfl.has(id), id).toBe(true);
      expect(Object.keys(inkOf(id)!).length, id).toBeGreaterThan(0);
    }
  });
  it("draws exactly where he is marked, something that exists, the same every time", () => {
    for (const id of inkIds()) {
      const p = nba.get(id);
      const ink = p
        ? arcadeAppearance(appearanceOf(p), id).hero?.ink
        : footballLook(nfl.get(id)!).hero.ink;
      expect(Object.keys(ink ?? {}).sort(), id).toEqual(Object.keys(inkOf(id)!).sort());
      for (const at of INK_AT)
        if (ink![at]) expect(inkSpec(ink![at], at)[0], `${id} ${ink![at]}`).toBeGreaterThan(0);
      expect(ink).toEqual(inkFor(inkOf(id)!, inkSeed(id)));
    }
  });
  it("keeps the dark sleeve for the men marked for it", () => {
    for (const id of inkIds())
      for (const [at, v] of Object.entries(inkFor(inkOf(id)!, inkSeed(id))))
        expect(/-4#/.test(v), id).toBe(inkOf(id)![at as "armL"] === "dark");
  });
  it("leaves everybody else bare in the arcade look", () => {
    for (const [id, p] of nba)
      if (!inkOf(id)) expect(arcadeAppearance(appearanceOf(p), id).hero?.ink ?? {}, id).toEqual({});
    for (const [id, p] of nfl) if (!inkOf(id)) expect(footballLook(p).hero.ink, id).toBeUndefined();
  });
  it("never touches a created player", () => {
    const a = { ...appearanceOf({ id: "mc-1", ht: 77 }), hero: { ink: { armL: "x-lion" } } };
    expect(arcadeAppearance(a, "mc-1")).toBe(a);
  });
});
