import { describe, expect, it } from "vitest";
import { LOT } from "../rules";
import { FIRST_OUT, LotGame } from "./game";

/** Nobody touches anything: every down must still end, and the game with it. */
function play(teamId: string, seed: number, mine: boolean) {
  const game = new LotGame(teamId, seed);
  let downs = 0;
  const jobs = new Set<string>();
  while (!game.over && downs < 400) {
    if (game.choosing) game.tryFor(1);
    const d = game.start(game.ours ? { play: (["cross", "deep", "flood", "pitch"] as const)[downs % 4]!, mine } : undefined);
    jobs.add(d.job);
    expect(d.down.sim.byId.has("you")).toBe(true);
    d.down.sim.snap();
    for (let i = 0; i < 2400 && !d.down.sim.result; i++) game.step();
    expect(d.down.sim.result, `down ${downs} never ended (${d.job}, ${d.play.id})`).toBeTruthy();
    const line = game.finish();
    expect(line.text.length).toBeGreaterThan(3);
    downs++;
  }
  return { game, downs, jobs };
}

describe("park football, the played game", () => {
  it("a game where he stands still ends, with him in every job", { timeout: 120_000 }, () => {
    const a = play("night", 3, true);
    const b = play("night", 4, false);
    expect(a.game.over).toBe(true);
    expect(b.game.over).toBe(true);
    // (He throws in the first game, so he is only a receiver there if a pitch is called before it ends; the second game has him as one.)
    expect(a.jobs.has("def") && a.jobs.has("qb")).toBe(true);
    expect(b.jobs.has("skill")).toBe(true);
    // Somebody who never throws doesn't beat anybody.
    expect(a.game.g.won).toBe(1);
  });
  it("starts each team's first drive on the 12, and the later ones on the 6", () => {
    const game = new LotGame("night", 3);
    expect(game.g.yl).toBe(LOT.start + FIRST_OUT);
    expect(game.need).toBe(LOT.middle - LOT.start - FIRST_OUT);
    const starts: number[][] = [[], []];
    let was = -1;
    for (let n = 0; !game.over && n < 400; n++) {
      if (game.choosing) game.tryFor(1);
      const { g } = game;
      if (g.down === 1 && !g.tryFor && !g.over && g.drives !== was && (g.yl === LOT.start || g.yl === LOT.start + FIRST_OUT)) (starts[g.poss]!.push(g.yl), (was = g.drives));
      const d = game.start(game.ours ? { play: "deep", mine: false } : undefined);
      d.down.sim.snap();
      for (let i = 0; i < 2400 && !d.down.sim.result; i++) game.step();
      game.finish();
    }
    // (A team that only ever got the ball where the other lost it has no start of its own to look at.)
    for (const s of starts) {
      if (!s.length) continue;
      expect(s[0]).toBe(LOT.start + FIRST_OUT);
      expect(s.slice(1).every((y) => y === LOT.start)).toBe(true);
    }
    expect(starts[0]!.length + starts[1]!.length).toBeGreaterThan(1);
  });
  it("is the same game twice from the same seed", { timeout: 120_000 }, () => {
    const a = play("keys", 9, false), b = play("keys", 9, false);
    expect(a.downs).toBe(b.downs);
    expect(a.game.g.score).toEqual(b.game.g.score);
  });
});
