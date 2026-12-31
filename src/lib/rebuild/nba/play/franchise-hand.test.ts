import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { LEVEL_EASE } from "@/components/rebuild/nba/gameday/prefs";
import { landing } from "./bigman";
import { WholeThumb } from "./bot";
import "../wire";
import { newSave, standings } from "../league";
import { finishLive } from "../live";
import type { NbaPack } from "../pack";
import type { NbaSave } from "../save";
import { simDay, userGameToday } from "../season";
import { BX } from "../types";
import { bookPlayed, PlayedGame, startPlayed, type Amount } from "./franchise";
import { HoopSim } from "./sim";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
/** A save sitting on a night you play. */
function night(seed = 5): NbaSave {
  const s = newSave(pack, { slot: 0, team: 3, seed, start: "today" } as Parameters<typeof newSave>[1]);
  for (let k = 0; k < 10 && !userGameToday(s); k++) simDay(s);
  return s;
}
/**
 * What is "by hand against the computer" has to run in a franchise game too (the screen calls it `online`, so a "not online" guard would switch it
 * off there). One test a piece, on a game built the way franchise-game.tsx builds it in the new look.
 */
function franchise(on: (h: HoopSim, me: 0 | 1, thumb: WholeThumb) => boolean, press = true) {
  for (let seed = 5; seed < 12; seed++) {
    const s = night(seed);
    startPlayed(s, true);
    const g = userGameToday(s)!;
    const home = g.h === s.team;
    const game = new PlayedGame(s, g, 4, { ease: LEVEL_EASE.pro.ease, lift: home ? [0, LEVEL_EASE.pro.cpu] : [LEVEL_EASE.pro.cpu, 0], arcade: true, byFt: true, flow: true, plays: true, stunts: true, guard: true });
    while (game.carry()) {
      const h = game.hoop!;
      const me = h.human[0] ? 0 : 1;
      const thumb = new WholeThumb(h, me, makeRng(seed), "ordinary", "ordinary");
      for (let k = 0; k < 60 * 60 * 40 && h.phase !== "final"; k++) {
        if (press) thumb.press();
        h.step();
        if (on(h, me, thumb)) return true;
      }
      game.settle();
    }
  }
  return false;
}

describe("by hand against the computer, in a franchise game", () => {
  it("the man the stick points at is ringed, and the pass goes to him", () => {
    let aimed = -1;
    expect(
      franchise((h, me) => {
        const b = h.ball.state === "held" ? h.ents[h.ball.holder] : undefined;
        if (aimed >= 0) return h.events.some((e) => e.k === "pass" && "to" in e && e.to === aimed);
        if (!b || b.team !== me || b.act !== "idle" || h.phase !== "live") return false;
        const to = h.ents.find((e) => e.team === me && e !== b)!;
        const d = Math.hypot(to.x - b.x, to.y - b.y);
        h.stick(me, (to.x - b.x) / d, (to.y - b.y) / d);
        h.step();
        const t = h.aimedAt();
        if (!t) return false;
        aimed = t.i;
        h.pass(me);
        return false;
      }),
    ).toBe(true);
  });
  it("SWITCH goes to the man who can stop the ball", () => {
    let called = 0;
    const spy = vi.spyOn(HoopSim.prototype as unknown as { swapToStopper: (h: unknown) => void }, "swapToStopper").mockImplementation(() => void called++);
    expect(
      franchise((h, me) => {
        if (h.phase === "live" && h.ents[h.ball.holder]?.team !== me && h.ball.state === "held") h.swap(me);
        return called > 0;
      }),
    ).toBe(true);
    spy.mockRestore();
  });
  // (It plays on until he is at the line: several seconds on a busy machine.)
  it("a free throw on the gold goes in", { timeout: 60_000 }, () => {
    expect(franchise((h) => h.events.some((e) => e.k === "release" && e.kind === "ft" && !e.auto && e.chance === 1))).toBe(true);
  });
  it("the landing mark shows off a miss", () => {
    expect(franchise((h) => !!landing(h))).toBe(true);
  });
});
describe("gold free throws and a game half played before them", () => {
  const made = () => {
    const s = night(5);
    startPlayed(s, true);
    return { s, g: userGameToday(s)! };
  };
  const rules = (game: PlayedGame) => (game.hoop as unknown as { arc: { rules: { ftOld?: boolean } } }).arc.rules;
  it("a new game has them and says so in the save; a half-played one without the word finishes by the old ones", () => {
    const { s, g } = made();
    const first = new PlayedGame(s, g, 4, { arcade: true });
    expect(first.carry()).toBe(true);
    expect(rules(first).ftOld).toBeUndefined();
    first.settle();
    first.keep(s);
    expect(s.live!.stand!.gold).toBe(true);
    const again = new PlayedGame(s, g, 4, { arcade: true });
    expect(again.carry()).toBe(true);
    expect(rules(again).ftOld).toBeUndefined();
    delete s.live!.stand!.gold;
    const old = new PlayedGame(s, g, 4, { arcade: true });
    expect(old.carry()).toBe(true);
    expect(rules(old).ftOld).toBe(true);
    old.settle();
    old.keep(s);
    expect(s.live!.stand!.gold).toBeUndefined();
  });
});
