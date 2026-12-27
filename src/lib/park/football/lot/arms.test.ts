import { describe, expect, it } from "vitest";
import type { PasserId } from "@/lib/park/football/lot-looks";
import { HANDS } from "./deuce";
import { LotGame } from "./game";

/** Twelve downs where a teammate throws to him and he stands there: when the ball left, how it was thrown, how each ended. */
function downs(arm?: PasserId) {
  const game = new LotGame("night", 4);
  if (arm) game.throwsIt(arm);
  const out: { at: number; kind: string | undefined; text: string }[] = [];
  for (let n = 0; n < 60 && out.length < 12 && !game.over; n++) {
    if (game.choosing) game.tryFor(1);
    const d = game.start(game.ours ? { play: (["cross", "deep", "flood"] as const)[n % 3]!, mine: false } : undefined);
    const { sim } = d.down;
    sim.snap();
    let at = 0, kind: string | undefined;
    for (let i = 0; i < 2400 && !sim.result; i++) {
      game.step();
      if (!at && sim.phase === "air") [at, kind] = [sim.t, sim.ball.air?.kind];
    }
    const text = game.finish().text;
    if (d.job === "skill") out.push({ at, kind, text });
  }
  return out;
}

describe("park football, who throws to him", () => {
  it("is Deuce as before when nobody is chosen", { timeout: 120_000 }, () => expect(downs("calm")).toEqual(downs()));
  it("throws each one's way", { timeout: 200_000 }, () => {
    const [calm, loud, old, young] = [downs(), downs("loud"), downs("old"), downs("young")];
    const thrown = (d: ReturnType<typeof downs>) => d.filter((x) => x.at > 0);
    const soon = (d: ReturnType<typeof downs>) => thrown(d).reduce((a, x) => a + x.at, 0) / thrown(d).length;
    expect(thrown(loud).every((x) => x.kind === "bullet")).toBe(true);
    expect(thrown(old).every((x) => x.kind === "lob")).toBe(true);
    expect(soon(young)).toBeLessThan(soon(calm));
    expect(thrown(young).length).toBeGreaterThanOrEqual(thrown(calm).length);
    expect(Object.keys(HANDS)).toHaveLength(4);
  });
  it("keeps Deuce where two people play, and gives the other man his name", () => {
    const solo = new LotGame("night", 4);
    solo.throwsIt("old");
    expect(solo.mates[0]!.n).toBe("Unc");
  });
});
