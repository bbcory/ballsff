import { describe, expect, it } from "vitest";
import { MATES, MateDrive } from "./two-mates";

/** A phone whose friend says nothing, on a clock of its own. */
function lone(seat: 0 | 1) {
  let now = 1000;
  const game = new MateDrive(seat, { send: () => undefined }, "c", {} as never, () => now);
  const run = (seconds: number) => {
    for (const end = now + seconds * 1000; now < end; now += 100) game.tick();
  };
  return { game, run };
}

describe("TWO ON TWO with a friend who is never heard from", () => {
  it.each([0, 1] as const)("seat %i: waits, and after a minute may go on with a computer teammate", (seat) => {
    const { game, run } = lone(seat);
    run(MATES.never / 1000 - 2);
    expect(game.view()).toMatchObject({ waiting: true, never: false, alone: false });
    run(3);
    expect(game.view()).toMatchObject({ waiting: true, never: true, alone: false });
    // (Nothing happens by itself.)
    run(120);
    expect(game.view().alone).toBe(false);
    game.carryOn();
    expect(game.view()).toMatchObject({ waiting: false, never: false, alone: true, runs: true });
  });

  it("time with this phone put away is not waited time", () => {
    const { game, run } = lone(0);
    run(50);
    game.away = true;
    run(240);
    game.away = false;
    run(50);
    expect(game.view().never).toBe(false);
    run(12);
    expect(game.view().never).toBe(true);
  });
});
