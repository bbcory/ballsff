import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import NOT_YET from "../athlete/packs/not-yet";
import { CATCH_AT, LAID_OUT, TUCK, type Man } from "./football-moves";
import { catchFor, type BallAt } from "./football-moves2";
import { HANDS_AT } from "./hands-at";
import { want } from "../athlete/packs";

const man: Man = { seed: 7, wt: 200, agi: 85, pow: 70 };
const go = (look: string, ball: BallAt, n = 0, hands = 90, line = 1) => catchFor(look, { ...man, seed: 7 + n }, n * 31, undefined, { line, hands, ball })!;
const size = (o: BallAt) => Math.hypot(...o);

beforeAll(async () => {
  const store = new Map([["bb-arcade", "1"]]);
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", { localStorage, location: { search: "" } });
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${u}`)));
  expect(await want("nfl-catches")).toBe(true);
});

describe("a catch for where the ball will be", () => {
  it("every one it knows says when it is put away, and has the ball at the same moment", () => {
    for (const id of Object.keys(HANDS_AT)) expect(TUCK[id]![0], id).toBeGreaterThan(CATCH_AT);
  });
  it("gets near any ball a man could reach on his feet", () => {
    // (Heights: as wide as a long step, from his ankles to over his head, behind him and a stride ahead.)
    for (const [ball, most] of [[[0, 0.75, 0.35], 0.15], [[0.62, 0.5, 0.05], 0.15], [[-0.62, 0.5, 0.05], 0.15], [[0.55, 0.28, 0.1], 0.15], [[0, 0.27, 0.25], 0.15], [[0.3, 0.65, -0.35], 0.15], [[-0.3, 0.3, -0.3], 0.15], [[0, 0.5, 0.65], 0.15], [[0, 0.2, 0.55], 0.15]] as [BallAt, number][])
      for (let n = 0; n < 12; n++) expect(size(go("hands", ball, n).off), `${ball}`).toBeLessThan(most + 0.1);
  });
  it("never goes low for a high ball, or the wrong way", () => {
    for (let n = 0; n < 40; n++) {
      const high = go("hands", [0, 1.05, 0.1], n);
      expect(HANDS_AT[high.id]![1], high.id).toBeGreaterThan(0.8);
      for (const side of [1, -1]) {
        const c = go("hands", [0.6 * side, 0.5, 0], n);
        const x = HANDS_AT[c.id]![0] * (c.flip ? -1 : 1);
        expect(x * side, c.id).toBeGreaterThan(0.3);
      }
    }
  });
  it("only leaves his feet for a dive, and only plays what passes", () => {
    const off = (NOT_YET as Record<string, readonly string[]>)["nfl-catches"] ?? [];
    for (let n = 0; n < 40; n++) for (const look of ["hands", "jump", "stride", "traffic", "onehand", "toe", "dive"]) {
      const c = go(look, [0.5, 0.6, 0.6], n);
      expect(LAID_OUT.has(c.id), `${look} ${c.id}`).toBe(look === "dive");
      expect(off.includes(c.id), c.id).toBe(false);
    }
  });
  it("takes turns where more than one fits", () => {
    expect(new Set([...Array(40).keys()].map((n) => go("hands", [0.2, 0.7, 0.25], n).id)).size).toBeGreaterThan(1);
  });
});
