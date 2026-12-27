import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { PretendLine } from "./line";
import { ParkRoom } from "./room";

/** The maker and a friend in a game, on a pretend line. */
function playing() {
  const line = new PretendLine(makeRng(4), { ms: 75, lost: 0.1 });
  const asleep = new Set<number>();
  const rooms = [0, 1].map((k) => {
    const wire = line.wire(k);
    return new ParkRoom({
      wire: {
        ...wire,
        send: (c, m) => void (asleep.has(k) || wire.send(c, m)),
        join: (c, on) => wire.join(c, (m) => void (asleep.has(k) || on(m))),
        leave: (c) => wire.leave(c),
      },
      code: "HOOPS",
      me: { id: `id${k}`, name: k ? "Sam" : "Cory" },
      make: k === 0,
      foe: "sunday",
    });
  });
  let now = 0;
  const run = (seconds: number) => {
    for (const end = now + seconds * 1000; now < end; now += 100) {
      line.advance(now);
      rooms.forEach((r, k) => !asleep.has(k) && r.tick(now));
    }
  };
  run(8);
  const [a, b] = [rooms[0]!, rooms[1]!];
  a.start(9);
  run(4);
  expect(b.state().go?.seed).toBe(9);
  return { a, b, run, asleep };
}
const END = { seed: 9, score: [7, 3] as [number, number], stats: [[7, 1, 0, 0, 0, 1], null] };

describe("how a game ended, for a friend who wasn't there", () => {
  it.each([20, 240])("asleep %i seconds over the final whistle: he wakes to the game put away and its result kept", (s) => {
    const { a, b, run, asleep } = playing();
    asleep.add(1);
    run(2);
    a.again(false, END);
    run(s);
    asleep.delete(1);
    run(4);
    expect(b.state().at).toBe("in");
    expect(b.state().go).toBeNull();
    expect(b.state().ended).toEqual(END);
  });
  it("the maker leaves in the middle: the game is put away with no result", () => {
    const { a, b, run } = playing();
    a.again();
    run(3);
    expect(b.state().go).toBeNull();
    expect(b.state().ended).toBeNull();
  });
  it("a result for another game, or a bad one, is not carried", () => {
    const { a, b, run } = playing();
    a.again(false, { ...END, seed: 5 });
    run(3);
    expect(b.state().ended).toBeNull();
  });
});
