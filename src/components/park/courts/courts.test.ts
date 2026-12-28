import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Baker } from "./kit";
import { cornerOf, rowBanner, rowStep, SHOPS_ALL } from "./cage";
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

describe("the Cage notices a row", () => {
  it("is the place as it always is below three wins, and for every game that has no row", () => {
    for (const w of [undefined, 0, 1, 2, -1, Number.NaN]) expect(rowStep(w)).toBe(0);
  });
  it("steps up at the third, the sixth and the tenth win, and stays there", () => {
    expect([3, 5, 6, 9, 10, 11, 60].map((w) => rowStep(w))).toEqual([1, 1, 2, 2, 3, 3, 3]);
  });
  it("counts on the banner", () => {
    expect(rowBanner(10)[1]).toBe("10 IN A ROW");
    expect(rowBanner(23)[1]).toBe("23 IN A ROW");
  });
  it("is told with the court, and only when there is a row", async () => {
    const { parkCourt, setParkCourt } = await import("@/lib/park/court");
    const owner = { name: "Pops", ab: "SUN", c: "#b3261e", c2: "#1b1b1b" };
    setParkCourt("cage", false, owner, 6);
    expect(parkCourt()).toEqual({ id: "cage", lite: false, owner, row: 6 });
    setParkCourt("cage", false, owner, 0);
    expect(parkCourt()).toEqual({ id: "cage", lite: false, owner });
    setParkCourt(null);
  });
});

describe("the Shore after dark", () => {
  it("is asked for by whoever comes in at night, only for the Shore, and forgotten again", async () => {
    const { parkCourt, setParkCourt, setParkNight } = await import("@/lib/park/court");
    setParkNight(true);
    setParkCourt("shore");
    expect(parkCourt()).toEqual({ id: "shore", lite: false, night: true });
    for (const id of ["cage", "gym"] as const) {
      setParkCourt(id);
      expect(parkCourt()).toEqual({ id, lite: false });
    }
    setParkNight(false);
    setParkCourt("shore");
    expect(parkCourt()).toEqual({ id: "shore", lite: false });
    setParkCourt(null);
  });
  it("has its own light, water and haze on the ground (each piece of the day's found and changed)", async () => {
    const { GROUND_BODY, NIGHT_BODY } = await import("./shore");
    for (const [day, night] of [["vec3 lit = vec3(1.12", "float pool"], ["vec3(0.005, 0.46, 0.46)", "vec3(0.01, 0.045, 0.12)"], ["float leaf", "float walk"], ["fr * 0.5;", "fr * 0.22;"]] as const) {
      expect(GROUND_BODY).toContain(day);
      expect(NIGHT_BODY).not.toContain(day);
      expect(NIGHT_BODY).toContain(night);
    }
    const haze = (s: string) => /mix\(outgoingLight, (vec3\([^)]*\)), \(1\.0 - exp\(-out2/.exec(s)?.[1];
    expect(haze(NIGHT_BODY)).toBeTruthy();
    expect(haze(NIGHT_BODY)).not.toBe(haze(GROUND_BODY));
  });
});
