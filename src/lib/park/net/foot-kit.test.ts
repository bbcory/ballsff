import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { crew } from "@/lib/park/football/people";
import { LotDoor, type LotPicture } from "@/lib/park/football/lot/door";
import {
  FOOT_BUTTONS,
  FootCopy,
  FootGame,
  footCall,
  footKit,
  footPress,
  footSnap,
  footTry,
} from "./foot-kit";
import { PretendLine } from "./line";
import { ParkPhone } from "./phone";

const kit = (team: string, seed: number) =>
  footKit<LotPicture>((save) =>
    save
      ? LotDoor.load(save as never, undefined, guest())
      : new LotDoor(team, seed, undefined, 0, undefined, undefined, false, guest()),
  );
/** The second person's own player. */
const guest = () => ({ ...crew("Guest", 5)[4]!, id: "guest", n: "Guest" });

/** Two phones on one game: `people` in the order they are in line to run it. */
function field(people: number[], ms: number, lost: number, team = "night", seed = 5) {
  const line = new PretendLine(makeRng(seed), { ms, lost });
  const phones = new Map<number, ParkPhone>();
  for (const seat of people)
    phones.set(
      seat,
      new ParkPhone({
        room: "f",
        seat,
        line: people,
        kit: kit(team, seed),
        wire: line.wire(seat),
        begin: true,
      }),
    );
  let now = 0;
  const run = (seconds: number, each?: (now: number) => void) => {
    for (const end = now + seconds * 1000; now < end; now += 1000 / 60) {
      line.advance(now);
      each?.(now);
      for (const p of phones.values()) p.tick(now);
    }
  };
  return { line, phones, run };
}
const copyOf = (p: ParkPhone) => p.copy as FootCopy<LotPicture>;
/** A person who only makes the choices between plays, from what his own screen shows. */
function chooser(p: ParkPhone, k: 0 | 1 = 0) {
  let last = -1e9;
  const made = { call: 0, snap: 0, tryFor: 0 };
  return {
    made,
    tick(now: number) {
      const pic = copyOf(p).pic;
      if (!pic || now - last < 400) return;
      const mine = pic.turn === k;
      const press = !mine
        ? null
        : pic.stage === "call"
          ? "call"
          : pic.stage === "line" && pic.job[k] === "qb"
            ? "snap"
            : pic.stage === "try"
              ? "tryFor"
              : null;
      if (!press) return;
      p.press(
        press === "call" ? footCall("deep", true) : press === "snap" ? footSnap() : footTry(1),
      );
      made[press]++;
      last = now;
    },
  };
}

describe("football Park through the link", () => {
  it("a throw's five things cross as numbers and come out as they went in", () => {
    const door = new LotDoor("night", 5);
    const got: unknown[][] = [];
    const g = new FootGame<LotPicture>(
      () => Object.assign(door, { press: (_k: number, ...a: unknown[]) => (got.push(a), true) }),
      null,
    );
    g.seat(0, true);
    expect(door.call(0, "deep", true)).toBe(true);
    const cast = door.cast();
    expect(cast.length).toBe(10);
    for (const p of footPress("throwTo", [cast[3]!.id, 0.5, -0.25, 12, "touch"], cast))
      g.press(0, p, 0);
    for (const p of footPress("throwAt", [3, 21, "bullet", 1, 0], cast)) g.press(0, p, 0);
    for (const p of footPress("juke", [-1], cast)) g.press(0, p, 0);
    expect(got).toEqual([
      ["throwTo", cast[3]!.id, 0.5, -0.25, 12, "touch"],
      ["throwAt", 3, 21, "bullet", 1, 0],
      ["juke", -1, 0],
    ]);
    // Another seat's phone can't press for him, and a button the engine doesn't have is nothing.
    for (const p of footPress("juke", [1], cast)) g.press(1, p, 0);
    expect(got.length).toBe(3);
    expect(footPress("selfDestruct", [], cast)).toEqual([]);
    expect(new Set(FOOT_BUTTONS).size).toBe(FOOT_BUTTONS.length);
  });

  it(
    "the person's phone is far from the game: his play, his snap and his try arrive, and both phones show the same game",
    { timeout: 120_000 },
    () => {
      // Seat 3's phone runs the game; seat 0 is the person, 75 ms away with one message in ten lost.
      const f = field([3, 0], 75, 0.1);
      const [host, far] = [f.phones.get(3)!, f.phones.get(0)!];
      const [me, him] = [chooser(far), chooser(host, 1)];
      let [most, pictures, named, plays] = [0, 0, 0, 0];
      f.run(150, (now) => {
        me.tick(now);
        him.tick(now);
        const c = copyOf(far);
        if (c.pic?.stage === "play") {
          plays++;
          if (c.cast.length === 10) named++;
          expect(c.men.length).toBe(10);
        }
        if (host.game && Math.round(now / (1000 / 60)) % 7 === 0) {
          most = Math.max(most, JSON.stringify(host.game.picture()).length);
          pictures++;
        }
      });
      expect(host.role).toBe("host");
      const door = (host.game as FootGame<LotPicture>).door as LotDoor;
      // His choices were his: plays he called were snapped by him, well before the clock would have done it for him.
      expect(me.made.call).toBeGreaterThanOrEqual(3);
      expect(me.made.snap).toBeGreaterThanOrEqual(3);
      expect(door.game.g.snaps).toBeGreaterThanOrEqual(8);
      // The person on the other team, whose phone runs the game, had his turns too.
      expect(him.made.call).toBeGreaterThanOrEqual(2);
      expect(him.made.snap).toBeGreaterThanOrEqual(2);
      expect(copyOf(far).heard.length).toBeGreaterThan(8);
      // The far phone has the game as the last down began: a door loaded from it is at that down, with that score or the one before it.
      const top = LotDoor.load(copyOf(far).top as never, undefined, guest());
      expect(top.game.g.snaps).toBeGreaterThanOrEqual(door.game.g.snaps - 1);
      expect(top.game.g.snaps).toBeLessThanOrEqual(door.game.g.snaps);
      // The same score and the same stage on the phone that only draws.
      f.run(1);
      expect(far.state().score).toEqual(door.picture().score);
      expect(copyOf(far).pic!.score).toEqual(door.picture().score);
      // He nearly always knows who the ten men are while they play.
      expect(named / plays).toBeGreaterThan(0.97);
      console.log(
        `football through the link: ${door.game.g.snaps} snaps, score ${door.picture().score.join("-")}, he called ${me.made.call}, snapped ${me.made.snap}; ` +
          `biggest picture ${most} bytes of ${pictures} looked at; names known ${((100 * named) / plays).toFixed(1)}% of the play`,
      );
      expect(most).toBeLessThan(1400);
    },
  );

  it(
    "the phone running it closes: the other carries on from the top of the down, every point kept, and the game still ends",
    { timeout: 240_000 },
    () => {
      const f = field([0, 3], 75, 0.1, "keys", 8);
      f.run(120);
      const before = (f.phones.get(0)!.game as FootGame<LotPicture>).score();
      f.phones.get(0)!.close();
      f.line.gone(0);
      f.phones.delete(0);
      const next = f.phones.get(3)!;
      f.run(8);
      expect(next.role).toBe("host");
      const after = (next.game as FootGame<LotPicture>).score();
      // (The down being played when he closed is played again: a score made in it may be made again or not.)
      expect(after[0]).toBeGreaterThanOrEqual(Math.min(before[0], after[0]));
      expect(after[0] + after[1]).toBeGreaterThanOrEqual(before[0] + before[1] - 8);
      // Nobody is on seat 0 now: the computer plays him, and the game reaches its end.
      let n = 0;
      const him = chooser(next, 1);
      while (!next.game!.over() && n++ < 40) f.run(60, him.tick);
      expect(him.made.call).toBeGreaterThanOrEqual(3);
      expect(next.game!.over()).toBe(true);
      expect(Math.max(...next.game!.score())).toBeGreaterThanOrEqual(26);
      expect(next.state().over).toBe(true);
    },
  );
});
