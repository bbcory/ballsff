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

  it.each([true, false])("a friend who turns up after the maker stopped waiting is told at once (older friend: %s)", (older) => {
    let now = 1000;
    const phones: MateDrive[] = [];
    const heard: { bye?: boolean; on?: boolean }[] = [];
    const wire = (to: number) => ({ send: (_: string, m: unknown) => void (to === 1 && heard.push(m as { bye?: boolean }), phones[to]?.hear(older && to === 1 ? { ...(m as object), on: undefined } : m)) });
    const run = (seconds: number) => {
      for (const end = now + seconds * 1000; now < end; now += 100) for (const p of phones) p.tick();
    };
    phones[0] = new MateDrive(0, wire(1), "c", {} as never, () => now);
    run(61);
    phones[0]!.carryOn();
    heard.length = 0;
    phones[1] = new MateDrive(1, wire(0), "c", {} as never, () => now);
    run(1);
    expect(heard.every((m) => m.bye && m.on)).toBe(true);
    expect(heard.length).toBeGreaterThan(0);
    expect(phones[0]!.view().alone).toBe(true);
    // An older phone reads a goodbye, as before, and plays on; a newer one says so and lets its person choose.
    expect(phones[1]!.view()).toMatchObject(older ? { alone: true, waiting: false } : { alone: false, waiting: true, never: true, passed: true });
    run(30);
    if (older) return;
    expect(phones[1]!.view().alone).toBe(false);
    phones[1]!.carryOn();
    expect(phones[1]!.view()).toMatchObject({ alone: true, passed: false, runs: true });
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
