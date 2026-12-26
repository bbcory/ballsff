import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Baker } from "./kit";
import { cornerOf, SHOPS_ALL } from "./cage";
import { PLACES } from "./park-scene";

describe("park places", () => {
  it("has a name, a line and its own file for each place", () => {
    for (const p of Object.values(PLACES)) {
      expect(p.name.length).toBeGreaterThan(2);
      expect(p.line.length).toBeGreaterThan(10);
      expect(typeof p.load).toBe("function");
    }
    expect(Object.keys(PLACES)).toEqual(["cage", "shore", "gym"]);
  });
});

/** The squad mode's teams (lib/park/game/teams.ts), as a court is named for them. */
const BOSSES = [
  "Sunday Shift",
  "Rim Rattlers",
  "Deep End",
  "Quick Hands",
  "The Lighthouse",
  "Screen Door",
  "Night Watch",
  "The Regulars",
].map((n) => "Home Court" + n);

describe("a boss team's corner of the city", () => {
  it("is the same corner every time for the same team", () => {
    expect(cornerOf(BOSSES[1]!)).toEqual(cornerOf(BOSSES[1]!));
  });
  it("has four different shops that exist", () => {
    for (const name of [...BOSSES, "a", ""]) {
      const c = cornerOf(name);
      expect(new Set(c.shops).size).toBe(4);
      for (const s of c.shops) expect(SHOPS_ALL[s]).toBeDefined();
      expect(c.slogan.length).toBeGreaterThan(4);
    }
  });
  it("differs from one team to the next", () => {
    const all = BOSSES.map((n) => JSON.stringify(cornerOf(n)));
    expect(new Set(all).size).toBeGreaterThanOrEqual(6);
  });
});

describe("light worked into paint", () => {
  const white = new THREE.Color(1, 1, 1);
  const bk = new Baker({
    shade: new THREE.Color(0.1, 0.1, 0.1),
    lamps: [{ at: [0, 10, 47], c: new THREE.Color(1, 1, 1), r: 20 }],
    haze: new THREE.Color(0, 0, 1),
    thick: 0.01,
    clear: 60,
  });
  it("lights what faces a lamp more than what faces away, and near more than far", () => {
    const up = bk.at(white, 0, 0, 47, 0, 1, 0);
    const down = bk.at(white, 0, 0, 47, 0, -1, 0);
    const far = bk.at(white, 40, 0, 47, 0, 1, 0);
    expect(up.r).toBeGreaterThan(down.r);
    expect(up.r).toBeGreaterThan(far.r);
    expect(down.r).toBeCloseTo(0.1, 5);
  });
  it("sends far things toward the haze and leaves near ones alone", () => {
    const near = bk.at(white, 30, 0, 47, 0, 1, 0);
    const out = bk.at(white, 600, 0, 47, 0, 1, 0);
    expect(near.b).toBeLessThan(0.5);
    expect(out.b).toBeGreaterThan(0.9);
    expect(out.r).toBeLessThan(0.05);
  });
});

describe("whose court it is", () => {
  it("carries the owner with the court, and forgets both together", async () => {
    const { parkCourt, setParkCourt } = await import("@/lib/park/court");
    setParkCourt("cage", false, { name: "Rim Rattlers", ab: "RIM", c: "#b3261e", c2: "#1b1b1b" });
    expect(parkCourt()).toEqual({
      id: "cage",
      lite: false,
      owner: { name: "Rim Rattlers", ab: "RIM", c: "#b3261e", c2: "#1b1b1b" },
    });
    setParkCourt("cage", true);
    expect(parkCourt()).toEqual({ id: "cage", lite: true });
    setParkCourt(null);
    expect(parkCourt()).toBeNull();
  });
});
