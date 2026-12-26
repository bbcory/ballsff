import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave } from "./contract";
import { act, askFor, finishGame, type Kit } from "./core";
import { GOAL } from "./goals";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
let k: Kit;
beforeAll(async () => {
  const [be, bw, bset] = await Promise.all([import("./nba/engine"), import("./nba/world"), import("./nba/world/league")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  k = { engine: be.engine!, world: bw.world!, scenes: [] };
}, 60_000);

/** The old career's next game with goals in it, and the same night with none of them reached and with all. */
function night(name: string) {
  let s = structuredClone(old[name]!);
  for (let i = 0; i < 30; i++) {
    const t = k.world.now(s.world, s.player).todos.find((x) => x.id !== "skip")!;
    if (t.kind === "game") {
      const ask = askFor(k, s, t.id, "sim", { earn: true }), r = k.world.sim(ask);
      if (ask.goals?.length) return { s, id: t.id, ask, r };
      s = finishGame(k, s, t.id, ask, r).save;
    } else s = act(k, s, t.id, { score: 60, option: t.options?.find((o) => !o.locked)?.id ?? "" }).save;
  }
  throw new Error("no night with goals");
}
const total = (s: CareerSave) => s.player.points + k.world.toward!(s.world);

describe("the night's goals", () => {
  it.each(["open: nba school", "open: nba college", "open: nba rookie", "plain: nba star", "v0: nba school"])("%s: each one reached pays its part and some followers, and nothing else moves", (name) => {
    const { s, id, ask, r } = night(name), stage = k.world.now(s.world, s.player).stage;
    const go = (met: boolean, show = true) => finishGame(k, s, id, ask, { ...r, goals: ask.goals!.map(() => met) }, { show });
    const [no, yes] = [go(false), go(true)];
    expect(no.goalPay!.met).toBe(0);
    expect(total(yes.save) - total(no.save)).toBeCloseTo(ask.goals!.length * GOAL[stage] * (yes.goalPay!.each / GOAL[stage]), 1);
    expect(yes.save.story.followers).toBeGreaterThan(no.save.story.followers);
    expect(yes.save.player.ceil, "how far he can go stays").toEqual(no.save.player.ceil);
    expect(yes.save.player.now).toEqual(no.save.player.now);
    expect(go(true, false).goalPay).toBeUndefined();
    expect(total(go(true, false).save)).toBeCloseTo(total(go(false, false).save), 6);
  });
  it("a whole pro season of goals is a few training points at most", () => {
    expect(82 * 1.5 * GOAL.pro).toBeLessThan(4);
  });
});
