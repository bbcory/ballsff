import { describe, expect, it } from "vitest";
import { LotGame } from "./game";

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
    expect([...a.jobs].sort()).toEqual(["def", "qb", "skill"]);
    expect(b.jobs.has("skill")).toBe(true);
    // Somebody who never throws doesn't beat anybody.
    expect(a.game.g.won).toBe(1);
  });
  it("is the same game twice from the same seed", { timeout: 120_000 }, () => {
    const a = play("keys", 9, false), b = play("keys", 9, false);
    expect(a.downs).toBe(b.downs);
    expect(a.game.g.score).toEqual(b.game.g.score);
  });
});
