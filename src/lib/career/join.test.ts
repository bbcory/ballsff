/** Career — every part together: a career made the real way, in each sport's real world, with games really played (by a scripted thumb) at every position. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { CAREER_POSITIONS, type CareerPos, type CareerSave, type CareerSport, type GameAsk, type GameMode, type GameResult } from "./contract";
import { act, askFor, finishGame, newCareer, simGame, type Kit } from "./core";

const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, nset, be, bw, bset] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nfl/world/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league")]);
  nset.setPack(pack("nfl.v7.json"));
  bset.givePack(pack("nba.v1.json"));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
}, 60_000);

async function played(a: GameAsk): Promise<GameResult> {
  if (a.sport === "nfl") {
    const [{ CareerSession }, { autoDown }] = await Promise.all([import("./nfl/engine/session"), import("./nfl/engine/auto")]);
    const s = new CareerSession(a);
    const r = makeRng(a.seed + 99);
    let n = 0;
    for (let b = s.next(); b && n < 400; b = s.next(), n++) s.done(autoDown(b.down, 0.7, r));
    return s.result();
  }
  const [{ CareerGame }, { Thumb }] = await Promise.all([import("./nba/engine/game"), import("./nba/engine/thumb")]);
  const g = new CareerGame(a);
  const r = makeRng(a.seed + 5);
  while (g.carry()) {
    const t = new Thumb(g.hoop!, r, 0.7);
    for (let i = 0; i < 60 * 60 * 8; i++) {
      t.press();
      if (g.tick()) break;
    }
    g.settle();
  }
  return g.result();
}
function make(sport: CareerSport, pos: CareerPos): CareerSave {
  const k = kits[sport];
  return newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Morristown", origin: k.world.origins[0]!.id, build: k.engine.tables[pos]!.starters[0]!.build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} }, gear: {} }, sport === "nfl" ? 2023 : 2025, 21, 0);
}
/** Goes on until a game is next, taking the first choice each time. */
function toGame(k: Kit, s: CareerSave) {
  for (let i = 0; i < 40; i++) {
    const t = k.world.now(s.world, s.player).todos[0]!;
    if (t.kind === "game") return { s, id: t.id };
    s = act(k, s, t.id, { option: t.options?.find((o) => !o.locked)?.id, score: 60 } as never).save;
  }
  throw new Error("no game came up");
}
const sum = (s: CareerSave) => Object.entries(s.player.now).reduce((n, [a, v]) => n + v + (s.player.part[a] ?? 0), 0);

describe("the whole thing together", () => {
  for (const sport of ["nfl", "nba"] as const)
    it(`${sport}: at every position a played game goes back into the career`, async () => {
      const k = kits[sport];
      for (const pos of CAREER_POSITIONS[sport]) {
        const { s, id } = toGame(k, make(sport, pos));
        for (const mode of (sport === "nba" && pos !== "PG" ? ["moments"] : ["full", "moments"]) as GameMode[]) {
          const a = askFor(k, s, id, mode);
          const r = await played(a);
          const out = finishGame(k, s, id, a, r);
          const at = `${pos} ${mode}`;
          expect(sum(out.save), at).toBeGreaterThan(sum(s));
          expect(out.save.player.wear, at).toBeGreaterThanOrEqual(s.player.wear);
          expect(out.facts.some((f) => f.k === (r.won ? "game.win" : "game.loss")), at).toBe(true);
          expect(k.world.now(out.save.world, out.save.player).todos[0]!.id, at).not.toBe(id);
          // It has to survive being saved and opened again.
          const back = JSON.parse(JSON.stringify(out.save)) as CareerSave;
          const next = toGame(k, back);
          expect(simGame(k, next.s, next.id).result.grade, at).toBeGreaterThan(0);
        }
      }
    }, 240_000);
});
