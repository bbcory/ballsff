import { beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import NOT_YET from "../athlete/packs/not-yet";
import { CATCH_AT, LAID_OUT, tackleMove, TUCK, WAIST_UP, type Man } from "./football-moves";
import { catchFor, HANDS_AT, SWAT_AT, swatFor, swung, type BallAt } from "./football-moves2";
import { want } from "../athlete/packs";

const man: Man = { seed: 7, wt: 200, agi: 85, pow: 70 };
const go = (look: string, ball: BallAt, n = 0, hands = 90, line = 1) => catchFor(look, { ...man, seed: 7 + n }, n * 31, undefined, { line, hands, ball })!;
const size = (o: { ahead: number; right: number; up: number }) => Math.hypot(o.ahead, o.right, o.up);

beforeAll(async () => {
  const store = new Map([["bb-arcade", "1"]]);
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", { localStorage, location: { search: "" } });
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${u}`)));
  expect(await want("nfl-catches")).toBe(true);
  expect(await want("nfl-coverage")).toBe(true);
});

describe("a catch for where the ball will be", () => {
  it("every one it knows says when it is put away, and has the ball at the same moment", () => {
    for (const id of Object.keys(HANDS_AT)) expect(TUCK[id]![0], id).toBeGreaterThan(CATCH_AT);
  });
  it("gets near any ball a man could reach on his feet", () => {
    // (Heights: as wide as a long step, from his ankles to over his head, behind him and a stride ahead.)
    for (const [ahead, right, up] of [[0.35, 0, 0.6], [0.05, -0.62, 0.5], [0.05, 0.62, 0.5], [0.1, 0.55, 0.28], [0.2, 0, 0.3], [-0.35, 0.3, 0.65], [-0.3, -0.3, 0.3], [0.65, 0, 0.5], [0.55, 0, 0.2]] as const)
      for (let n = 0; n < 12; n++) expect(size(go("hands", { ahead, right, up }, n).off), `${[ahead, right, up]}`).toBeLessThan(0.25);
  });
  it("never goes low for a high ball, or the wrong way", () => {
    for (let n = 0; n < 40; n++) {
      const high = go("hands", { ahead: 0.1, right: 0, up: 1.05 }, n);
      expect(HANDS_AT[high.id]![2], high.id).toBeGreaterThan(0.8);
      for (const side of [1, -1]) {
        const c = go("hands", { ahead: 0, right: 0.6 * side, up: 0.5 }, n);
        expect(HANDS_AT[c.id]![1] * (c.flip ? -1 : 1) * side, c.id).toBeGreaterThan(0.3);
      }
    }
  });
  it("without a height goes by the place on the grass, and takes a jump ball in the air", () => {
    for (let n = 0; n < 40; n++) {
      const back = go("hands", { ahead: -0.35, right: 0.2 }, n);
      expect(HANDS_AT[back.id]![0], back.id).toBeLessThan(0);
      expect(back.off.up).toBe(0);
      expect(HANDS_AT[go("jump", { ahead: 0.1, right: 0 }, n).id]![2]).toBeGreaterThan(0.9);
    }
  });
  it("only leaves his feet for a dive, and only plays what passes", () => {
    const off = (NOT_YET as Record<string, readonly string[]>)["nfl-catches"] ?? [];
    for (let n = 0; n < 40; n++) for (const look of ["hands", "jump", "stride", "traffic", "onehand", "toe", "dive"]) {
      const c = go(look, { ahead: 0.6, right: -0.5, up: 0.6 }, n);
      expect(LAID_OUT.has(c.id), `${look} ${c.id}`).toBe(look === "dive");
      expect(off.includes(c.id), c.id).toBe(false);
    }
  });
  it("on real passes keeps many kinds of catch in play, and none off his shoes for a ball like any other", () => {
    // (Where 192 passes came down ahead of the man, by tenths: fit.html, Dec 25.)
    const ahead = [-0.6, -0.5, -0.4, -0.35, -0.3, -0.2, -0.15, -0.1, -0.05, 0, 0, 0, 0.05, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4];
    const tally: Record<string, number> = {};
    let all = 0;
    for (const [look, times] of [["jump", 8], ["traffic", 5], ["hands", 3]] as const)
      for (const a of ahead) for (let n = 0; n < times; n++) (tally[go(look, { ahead: a, right: 0 }, all * 7).id] ??= 0, tally[go(look, { ahead: a, right: 0 }, all * 7).id]!++, all++);
    const most = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    if (process.env["SHOW"]) console.log(all, most.map((x) => x.join(" ")).join(", "));
    expect(most.length).toBeGreaterThan(18);
    expect(most[0]![1] / all, most[0]![0]).toBeLessThan(0.2);
    expect(((tally["ctLace"] ?? 0) + (tally["ctPickLow"] ?? 0)) / all).toBeLessThan(0.03);
  });
  it("takes turns where more than one fits", () => {
    expect(new Set([...Array(40).keys()].map((n) => go("hands", { ahead: 0.25, right: -0.2, up: 0.7 }, n).id)).size).toBeGreaterThan(1);
  });
});

describe("a defender's hands", () => {
  const swat = (ball: BallAt, left: number, n = 0, dive = false) => swatFor({ ...man, seed: 7 + n }, n * 31, undefined, { ball, left, dive })!;
  it("a hand on a pass goes through where the ball is, high, at his chest or by his side", () => {
    for (const [ahead, right, up] of [[0.1, 0.1, 1.35], [0.4, 0.1, 0.95], [0.4, 0.2, 0.55], [0, 0.6, 0.9], [0, -0.6, 0.9], [0.2, -0.3, 1.25]] as const)
      for (let n = 0; n < 12; n++) expect(size(swat({ ahead, right, up }, 0.5, n).off), `${[ahead, right, up]}`).toBeLessThan(0.25);
  });
  it("a ball whose height nobody knows gets many kinds of hand", () => {
    const got = new Set<string>();
    for (const ahead of [-0.25, -0.1, 0, 0.1, 0.25]) for (const right of [-0.15, 0, 0.15]) for (let n = 0; n < 6; n++) got.add(swat({ ahead, right }, 0.45, n * 5).id);
    if (process.env["SHOW"]) console.log([...got].join(" "));
    expect(got.size).toBeGreaterThan(5);
  });
  it("is one there is time for, and he dives only if he may", () => {
    for (let n = 0; n < 40; n++) {
      expect(swat({ ahead: 0.42, right: 0.05, up: 1 }, 0.2, n).at).toBeLessThan(SWAT_AT["swJab"]![3] / 30);
      expect(/^sw(Dive|Fly)$/.test(swat({ ahead: 1.4, right: 0.2, up: 0.8 }, 0.5, n).id)).toBe(false);
    }
    expect(/^sw(Dive|Fly)$/.test(swat({ ahead: 1.4, right: 0.2, up: 0.8 }, 0.5, 0, true).id)).toBe(true);
  });
  it("an interception is one of a defender's own, near the ball", () => {
    for (const [ahead, right, up] of [[0.1, 0, 1.4], [0.3, -0.4, 0.5], [0.35, 0, 0.2]] as const)
      for (let n = 0; n < 12; n++) {
        const c = catchFor("hands", { ...man, seed: 7 + n }, n * 31, undefined, { line: 1, hands: 70, ball: { ahead, right, up }, steal: true })!;
        expect(["ctPickSky", "ctPickOne", "ctPickCut", "ctPickLow", "ctRise", "ctSplit", "ctAbove", "ctPunch", "ctUpfield"]).toContain(c.id);
        expect(size(c.off), `${c.id} ${[ahead, right, up]}`).toBeLessThan(0.25);
      }
  });
});

describe("a tackle right in front of a line he didn't reach", () => {
  it("is never one that leaves him lying past the spot", () => {
    const at = (close: boolean) => new Set(Array.from({ length: 400 }, (_, i) => tackleMove({ from: (i / 400) * Math.PI * 2 - Math.PI, runner: i % 9, tackler: (i * 5) % 8, sack: i % 11 === 0, help: false, heavier: (i % 7) * 15 - 30, load: close ? 0 : 0.5, close }, man, i * 31, undefined, undefined)));
    const ahead = ["tkBack1", "tkBack2", "tkBack3", "sack1", "tkTrip", "tkSide2", "tkFwd"], near = at(true), far = at(false);
    for (const id of ahead) expect(near.has(id), id).toBe(false);
    for (const id of ahead) expect(far.has(id), id).toBe(true);
    expect(near.size).toBeGreaterThanOrEqual(8);
  });
});

describe("hands on the run at an angle", () => {
  it("are where the table has them straight ahead or standing, and go with his run", () => {
    expect(size(swung([0.4, -0.1, 0.8], 0, 2.4))).toBeLessThan(1e-9);
    expect(size(swung([0.4, -0.1, 0.8], 1.2, 0))).toBeLessThan(1e-9);
    // (ctFrame's: high hands go with him, to either side; hands by his shoes stay.)
    const [a, b] = [swung([0.39, 0, 1], 1.2, 2.4), swung([0.39, 0, 1], -1.2, 2.4)];
    expect(a.right).toBeGreaterThan(0.15);
    expect(a.right).toBeCloseTo(-b.right, 6);
    expect(Math.abs(swung([0.3, 0, 0.2], 1.2, 2.4).right)).toBeLessThan(0.06);
  });
  it("never go further than a hand's reach", () => {
    for (const [id, [f, r, u]] of Object.entries(HANDS_AT)) if (WAIST_UP.has(id)) for (let w = -3.1; w < 3.2; w += 0.2) expect(size(swung([f, r, u], w, 3)), id).toBeLessThan(0.45);
  });
});
