/** Career — a player half made on the old screens opens on the right one of the six, with everything he had chosen. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerPos } from "./contract";
import type { Kit } from "./core";
import { readMake, STEPS, WAS } from "./make-draft";
import { openStyles } from "./open";

const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
let kit: Kit;
beforeAll(async () => {
  const [engine, world, set] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nfl/world/world")]);
  set.setPack(pack("nfl.v7.json"));
  kit = { engine: engine.engine!, world: world.world!, scenes: [] };
}, 60_000);

/** The old screens, in their order, and where each opens now. */
const OLD = [
  ["start", "who"], ["pos", "who"], ["skill", "strengths"], ["body", "strengths"], ["size", "size"], ["ratings", "ratings"],
  ["moves", "game"], ["take", "game"], ["compare", "him"], ["done", "him"], ["look", "him"], ["name", "who"],
] as const;

const chosen = () => {
  const t = kit.engine.tables["WR" as CareerPos]!;
  const build = openStyles(t)[0]!.build;
  return {
    build,
    look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: {}, tattoos: {} },
    gear: { home: { boots: "b2" } },
    moves: { juke: "dead-leg" },
    two: ["one", "two"],
    base: build,
    who: { first: "Jay", last: "Rivers", num: "7", town: "Akron" },
    origin: kit.world.origins[0]!.id,
  };
};

describe("a player half made before", () => {
  it.each(OLD)("on %s opens on %s with nothing lost", (old, now) => {
    const his = chosen();
    // (Kept as it was then: the way he had come, the furthest screen last.)
    const d = readMake(JSON.stringify({ v: 2, way: ["start", old], ...his }), kit.engine.tables)!;
    expect(d.at).toBe(now);
    const { build, base, ...rest } = his;
    expect(d).toMatchObject(rest);
    expect(d.build).toEqual(JSON.parse(JSON.stringify(build)));
    expect(d.base).toEqual(JSON.parse(JSON.stringify(base)));
  });
  it("every old screen has its place, and each of the six takes one", () => {
    expect(Object.keys(WAS).sort()).toEqual(OLD.map(([old]) => old).sort());
    expect(STEPS.every((s) => OLD.some(([, now]) => now === s))).toBe(true);
  });
  it("one kept on the six screens comes back where he was", () => {
    const d = readMake(JSON.stringify({ v: 3, at: "size", where: "college", ...chosen() }), kit.engine.tables)!;
    expect([d.at, d.where]).toEqual(["size", "college"]);
  });
  it("nonsense is nobody", () => {
    expect([null, "", "{", JSON.stringify({ v: 1 }), JSON.stringify({ v: 2, way: [], ...chosen() })].map((x) => readMake(x, kit.engine.tables))).toEqual([null, null, null, null, null]);
  });
});
