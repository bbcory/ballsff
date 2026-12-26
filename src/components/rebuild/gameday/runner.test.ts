import { describe, expect, it, vi } from "vitest";
const arcade = vi.hoisted(() => ({ on: true }));
vi.mock("../athlete/football-set", async (o) => ({ ...(await o<object>()), arcadeFootball: () => arcade.on }));
import { FOOTBALL } from "../athlete/football-data";
import { PACKS } from "../athlete/packs/index";
import { ballMove, staggerMove, type Man } from "./football-moves";
import { cueOf, runnerMove, STRING, staggerSpin, type BallKind } from "./runner";

const man = (i: number): Man => ({ seed: 7 + i * 131, wt: 190 + i * 6, agi: 68 + ((i * 7) % 28), pow: 60 + ((i * 11) % 32) });
const packs = Object.entries(PACKS).flatMap(([p, x]) => (p.startsWith("nfl-") ? Object.keys(x.like) : []));
const known = (id: string) => [id, id + "L"].some((x) => x in FOOTBALL || packs.includes(x));
const near = { side: false, goal: false };
const all = (kind: BallKind, o: Parameters<typeof runnerMove>[6] = {}) => new Set([...Array(300).keys()].map((i) => runnerMove(kind, "base", man(i % 12), i, undefined, undefined, o)));

describe("the runner's second pack", () => {
  it("only ever asks for moves there are, and uses every one", () => {
    const seen = new Set<string>([cueOf("cut", "")!, cueOf("power", "")!]);
    for (const k of ["juke", "spin", "truck", "stiff", "hurdle", "dive"] as const) for (const kind of ["juke", "truck", "stiff"] as const) for (const goal of [true, false]) for (const x of all(k, { before: { kind, ago: 0.5 }, goal })) seen.add(x);
    for (let i = 0; i < 200; i++) for (const low of [true, false]) seen.add(staggerSpin("base", man(i % 12), i, undefined, { low, side: true }));
    seen.delete("base");
    expect([...seen].filter((x) => !known(x))).toEqual([]);
    expect(Object.keys(PACKS["nfl-jukes2"].like).filter((x) => !seen.has(x) && !seen.has(x.replace(/[LR]$/, "")))).toEqual([]);
  });
  it("runs a spin on from the move just before it, and only from that one", () => {
    const spin = (kind: BallKind, ago: number) => runnerMove("spin", "spin1", man(1), 5, undefined, undefined, { before: { kind, ago } });
    expect([spin("juke", 0.6), spin("stiff", 0.6), spin("truck", 0.6), spin("hurdle", 0.6), spin("juke", STRING + 0.1)]).toEqual(["spin6", "spin7", "spin8", "spin1", "spin1"]);
  });
  it("shows what is coming, tall for a cut and low for power, but not over a move he is in", () => {
    expect([cueOf("cut", ""), cueOf("power", ""), cueOf(null, ""), cueOf("cut", "juke1L"), cueOf("power", "rbTake")]).toEqual(["cueCut", "cuePower", null, null, "cuePower"]);
  });
  it("leaves a Career player his own moves, and picks the same on both phones", () => {
    for (let i = 0; i < 40; i++) {
      const m = man(i % 9);
      const base = ballMove("juke", m, i, undefined, "dead", near);
      expect(runnerMove("juke", base, m, i, undefined, "dead")).toBe(base);
      expect(runnerMove("juke", "juke1", m, i, "juke1", undefined)).toBe(runnerMove("juke", "juke1", { ...m }, i, "juke1", undefined));
    }
  });
  it("is as it was with the arcade look off", () => {
    arcade.on = false;
    expect([runnerMove("spin", "spin1", man(1), 1, undefined, undefined, { before: { kind: "juke", ago: 0.3 } }), staggerSpin(staggerMove(man(1), 1, undefined, { low: true, side: true }), man(1), 1, undefined, { low: true, side: true }), cueOf("cut", "")]).toEqual(["spin1", "hurdle", null]);
    arcade.on = true;
  });
});
