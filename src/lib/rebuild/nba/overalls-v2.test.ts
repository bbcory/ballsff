import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "./wire";
import { newSave } from "./league";
import type { NbaPack } from "./pack";

const load = (v: number) => JSON.parse(readFileSync(`public/rebuild-data/nba.v${v}.json`, "utf8")) as NbaPack;

describe("the overalls made over (nba.v2)", () => {
  const old = load(1), next = load(2);

  it("is the same league: the same men on the same teams with the same pay and games", () => {
    expect(next.players.map((p) => [p.id, p.t, p.c?.y[0]])).toEqual(old.players.map((p) => [p.id, p.t, p.c?.y[0]]));
    expect(next.games).toEqual(old.games);
  });

  it("holds about as many at each level as the scale says", () => {
    const n = (lo: number, hi = 99) => next.players.filter((p) => p.ovr >= lo && p.ovr <= hi).length;
    expect(n(95)).toBeGreaterThanOrEqual(3);
    expect(n(95)).toBeLessThanOrEqual(6);
    expect(n(90, 94)).toBeLessThanOrEqual(18);
    expect(n(85, 89)).toBeGreaterThanOrEqual(30);
    expect(n(85, 89)).toBeLessThanOrEqual(40);
    expect(n(80, 84)).toBeGreaterThanOrEqual(55);
    expect(n(80, 84)).toBeLessThanOrEqual(70);
  });

  it("starts a franchise", () => {
    const s = newSave(next, { slot: 0, team: 0, seed: 7, start: "today" });
    expect(s.players.length).toBeGreaterThan(500);
    expect(s.players.every((p) => p.ovr >= 40 && p.ovr <= 99 && p.pot >= p.ovr)).toBe(true);
  });
});
