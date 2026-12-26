import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport } from "./contract";
import { act, simGame, type Kit } from "./core";
import { SKIPPED, towardLine } from "./practice";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset, w] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league"), import("./nfl/world/world")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  w.setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
}, 60_000);

/** The old career on its next practice. */
function atPractice(name: string) {
  let s = structuredClone(old[name]!);
  const k = kits[s.sport], find = () => k.world.now(s.world, s.player).todos.find((x) => x.kind === "drill");
  for (let i = 0; i < 6 && !find(); i++) {
    const t = k.world.now(s.world, s.player).todos.find((x) => x.id !== "skip")!;
    s = t.kind === "game" ? simGame(k, s, t.id).save : act(k, s, t.id, { option: t.options?.find((o) => !o.locked)?.id }).save;
  }
  return { k, s, id: find()?.id };
}
const worth = (k: Kit, s: CareerSave) => [s.player.points + (k.world.toward?.(s.world) ?? 0), ...k.world.people(s.world).map((p) => p.trust ?? 0)];

describe("a practice", () => {
  it.each(["open: nba school", "open: nba college", "open: nba rookie", "open: nfl college", "v0: nba school", "v0: nba college"])("%s: played badly it is never less than skipped, played well it is more, and it is shown", (name) => {
    const { k, s, id } = atPractice(name);
    expect(id, "a practice").toBeTruthy();
    const skip = act(k, s, id!, { score: SKIPPED }, { show: true, skipped: true }), none = worth(k, skip.save);
    for (const score of [0, 20, 45, 60, 75, 95]) {
      const out = act(k, s, id!, { score }, { show: true }), got = worth(k, out.save);
      got.forEach((v, i) => expect(v, `${score}`).toBeGreaterThanOrEqual(none[i]! - 1e-9));
      expect(out.practice).toMatchObject({ score, played: true });
    }
    const good = act(k, s, id!, { score: 95 }, { show: true });
    expect(worth(k, good.save)[0]!).toBeGreaterThan(none[0]!);
    if (s.sport === "nba") expect(towardLine(good.practice!.toward!)).toMatch(/training point/);
    expect(skip.practice!.played).toBe(false);
  });
  it("without the arcade look a bad one costs what it always did, and nothing is shown", () => {
    const { k, s, id } = atPractice("open: nba school");
    const bad = act(k, s, id!, { score: 0 }), skip = act(k, s, id!, { score: SKIPPED });
    expect(worth(k, bad.save)[0]!).toBeLessThan(worth(k, skip.save)[0]!);
    expect(bad.practice).toBeUndefined();
  });
});
