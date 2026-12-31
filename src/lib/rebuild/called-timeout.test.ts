import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../games/rng";
import { kicksNow, NEXT_SNAP } from "./coach-clock";
import { answerCall, startCall, timeoutCall, twoMinute } from "./live";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave } from "./season";
import { encodeOff, type OffCall } from "./sim";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const CALLS: OffCall[] = ["inside", "outside", "quick", "medium", "screen"];
const MINE = encodeOff({ c: "quick", id: "mine" });

/** His game, played to a play asked with one timeout left, before fourth down, where a field goal would count and is in reach. */
function oneLeft() {
  for (let seed = 1; seed <= 100; seed++) {
    const save = newSave(pack, 6, 0, seed), s = startCall(save, "jumpoff", false, true)!, rng = makeRng(seed);
    for (let n = 0; n < 200 && !s.game.over && s.game.waiting; n++) {
      const g = s.game, { left } = twoMinute(save, s);
      if (left !== null && left > 1) timeoutCall(save, s);
      else if (left === 1 && g.down < 4 && (g.q === 2 || (g.q === 4 && g.deficit >= 0 && g.deficit <= 3)) && g.fgDistance() <= g.fgRange() + 3) return { save, s };
      answerCall(save, s, g.waiting?.kind === "off" ? encodeOff({ c: CALLS[rng.int(CALLS.length)]!, tempo: "h" }) : null);
    }
  }
  throw new Error("no such moment in 100 games");
}

describe("a play already called, then his last timeout", { timeout: 120_000 }, () => {
  it("is the play that is run, and the game opened again is the same", () => {
    const { save, s } = oneLeft(), before = s.game.plays.length;
    expect(timeoutCall(save, s)).toBe(true);
    expect(s.game.timeouts[s.side]).toBe(0);
    // (A timeout gives back the run-off, 13 seconds or more, so by today's clock rules there is still time for a play.)
    expect(kicksNow(s.game.clock, 0)).toBe(false);
    answerCall(save, s, MINE);
    expect(s.game.plays[before]!.pid).toBe("mine");
    expect(["fg", "fgx"]).not.toContain(s.game.plays[before]!.k);
    const again = startCall(structuredClone(save), "jumpoff")!;
    expect(again.game.plays).toEqual(s.game.plays);
    expect(again.game.score).toEqual(s.game.score);
  });
  it("is still run if the clock put back is inside a kick's time (set by hand here: no game gets there today)", () => {
    const { save, s } = oneLeft(), before = s.game.plays.length;
    (s.game as unknown as { ran: { at: number } }).ran.at = 15;
    expect(timeoutCall(save, s)).toBe(true);
    expect(s.game.clock).toBeLessThan(NEXT_SNAP);
    answerCall(save, s, MINE);
    expect(s.game.plays[before]!.pid).toBe("mine");
    expect(["fg", "fgx"]).not.toContain(s.game.plays[before]!.k);
  });
});
