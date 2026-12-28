import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { crew } from "@/lib/park/football/people";
import { LotDoor } from "@/lib/park/football/lot/door";
import {
  FOOT,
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
  footKit<LotDoor>((save) =>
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
const copyOf = (p: ParkPhone) => p.copy as FootCopy<LotDoor>;
/** The game this phone draws: the real one where it runs, its own copy of it elsewhere. */
const doorOf = (p: ParkPhone) =>
  p.role === "host" && p.game ? (p.game as FootGame<LotDoor>).door : copyOf(p).door;
/** A person who only makes the choices between plays, from what his own screen shows. */
function chooser(p: ParkPhone, k: 0 | 1 = 0) {
  let last = -1e9;
  const made = { call: 0, snap: 0, tryFor: 0 };
  return {
    made,
    tick(now: number) {
      const pic = doorOf(p)?.picture();
      if (!pic || now - last < 400 || pic.turn !== k) return;
      const press =
        pic.stage === "call"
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
/** A thumb that wanders, so the game is fed sticks all the time. */
const wander = (p: ParkPhone, salt: number) => (now: number) => {
  if (Math.round(now / (1000 / 60)) % 9 === 0)
    p.stick(Math.sin(now / 700 + salt), Math.cos(now / 1100 + salt));
};

describe("football Park through the link", () => {
  it("a field is still loading: the game stands still on both phones from the same step on, no clock runs, and it goes on as one game", () => {
    const { phones, run } = field([0, 3], 90, 0.05), [a, b] = [phones.get(0)!, phones.get(3)!];
    const host = () => a.game as FootGame<LotDoor> | null;
    run(12, () => host()?.stands(true));
    // (Longer than the ten seconds after which a play is chosen for him.)
    expect([doorOf(a)!.picture().stage, doorOf(b)!.picture().stage, a.role, b.role]).toEqual(["call", "call", "host", "guest"]);
    expect(copyOf(b).behind).toBeLessThan(40);
    host()!.stands(false);
    const one = chooser(a), two = chooser(b, 1);
    run(40, (now) => (one.tick(now), two.tick(now)));
    expect(one.made.call + two.made.call).toBeGreaterThan(0);
    expect(copyOf(b).mended).toBe(0);
    run(3);
    expect(doorOf(b)!.picture().score).toEqual(doorOf(a)!.picture().score);
  }, 60_000);
  it("a throw's five things cross as numbers and come out as they went in", () => {
    const door = new LotDoor("night", 5);
    const got: unknown[][] = [];
    const g = new FootGame(
      () => Object.assign(door, { press: (_k: number, ...a: unknown[]) => (got.push(a), true) }),
      null,
    );
    g.seat(0, true);
    g.press(0, footCall("deep", true));
    const cast = door.cast();
    expect(cast.length).toBe(10);
    for (const p of footPress("throwTo", [cast[3]!.id, 0.5, -0.25, 12, "touch"], cast))
      g.press(0, p);
    for (const p of footPress("throwAt", [3, 21, "bullet", 1, 0], cast)) g.press(0, p);
    for (const p of footPress("juke", [-1], cast)) g.press(0, p);
    expect(got).toEqual([
      ["throwTo", cast[3]!.id, 0.5, -0.25, 12, "touch"],
      ["throwAt", 3, 21, "bullet", 1, 0],
      ["juke", -1, 0],
    ]);
    // A seat that isn't in the game presses nothing, and a button the engine doesn't have is nothing.
    for (const p of footPress("juke", [1], cast)) g.press(2, p);
    expect(got.length).toBe(3);
    expect(footPress("selfDestruct", [], cast)).toEqual([]);
    expect(new Set(FOOT_BUTTONS).size).toBe(FOOT_BUTTONS.length);
  });

  // [milliseconds each way, share of messages lost]
  it.each([[60, 0.1], [75, 0], [75, 0.1], [80, 0.1], [80, 0.3], [90, 0.2], [120, 0.1], [120, 0.3]])(
    "a person on each team, %i ms apart, share lost %f: both phones play the very same game, a moment apart",
    { timeout: 120_000 },
    (ms, lost) => {
      // Seat 3's phone runs the game; seat 0's draws its own copy of it from the calls it is sent.
      const f = field([3, 0], ms, lost);
      const [host, far] = [f.phones.get(3)!, f.phones.get(0)!];
      const [me, him] = [chooser(far), chooser(host, 1)];
      const thumbs = [wander(far, 1), wander(host, 2)];
      // What the running phone's game looked like at each step, and how many calls it had made by then, to hold the far phone's against.
      const was = new Map<number, [look: string, calls: number]>();
      let hooked = false;
      const game = () => host.game as FootGame<LotDoor>;
      let [checked, behind, most, bytes, pictures] = [0, 0, 0, 0, 0];
      const look = (d: LotDoor) =>
        JSON.stringify([
          d.picture().stage,
          d.picture().left,
          d.picture().turn,
          d.save(),
          d.picture().men,
          d.picture().ball,
        ]);
      f.run(150, (now) => {
        me.tick(now);
        him.tick(now);
        for (const t of thumbs) t(now);
        if (!host.game) return;
        if (!hooked) {
          // The running game as it is just before each step, with everything done at that step.
          hooked = true;
          const d = game().door;
          const step = d.step.bind(d);
          d.step = () => {
            was.set(game().n, [look(d), (game() as unknown as { i: number }).i]);
            was.delete(game().n - 600);
            step();
          };
        }
        const c = copyOf(far);
        if (c.door && c.told && c.behind > 0) {
          const mine = c.told.n - c.behind;
          const then = was.get(mine);
          // (A press made at this very step and still on its way, or lost and coming again: the far phone stands before it
          // and has not made it yet. The two are held against each other only where both have made the same calls.)
          if (then !== undefined && (c as unknown as { next: number }).next === then[1]) {
            // (A phone that rebuilds a choosing screen from the last save has its choosing clock a step behind the other's
            // until the pick: nothing but that clock may differ, and by no more than that.)
            const [mineNow, his] = [JSON.parse(look(c.door)), JSON.parse(then[0])];
            if (mineNow[0] === "call" && Math.abs(mineNow[1] - his[1]) === 1) mineNow[1] = his[1];
            expect(JSON.stringify(mineNow)).toBe(then[0]);
            checked++;
          }
          behind += c.behind;
          most = Math.max(most, c.behind);
        }
        if (Math.round(now / (1000 / 60)) % 7 === 0) {
          bytes = Math.max(bytes, JSON.stringify(game().picture()).length);
          pictures++;
        }
      });
      expect(host.role).toBe("host");
      const door = game().door;
      // Step for step the same men in the same places, for two and a half minutes.
      // (The far phone is at the newest step it was told about more of the time than it was, and only steps behind are compared.)
      expect(checked).toBeGreaterThan(6000);
      expect(copyOf(far).mended).toBe(0);
      // Both people had their turns: plays called and snapped across the link and on the phone that runs it.
      expect(me.made.call).toBeGreaterThanOrEqual(2);
      expect(him.made.call).toBeGreaterThanOrEqual(2);
      // (With two people nobody snaps: a computer teammate throws to the one, and the other covers him.)
      const jobs = door.picture().job;
      expect(jobs.includes("qb")).toBe(false);
      expect(door.game.g.snaps).toBeGreaterThanOrEqual(8);
      // The far phone is a fraction of a second behind, not more.
      // (At 75 ms under 18 steps; further apart, more by the way there and the lost messages.)
      expect(behind / checked).toBeLessThan(18 + Math.max(0, ms - 75) / 8 + lost * 20);
      f.run(1);
      expect(far.state().score).toEqual(door.picture().score);
      expect(copyOf(far).door!.picture().score).toEqual(door.picture().score);
      console.log(
        `football through the link: ${door.game.g.snaps} snaps, score ${door.picture().score.join("-")}; calls ${me.made.call}+${him.made.call}, snaps ${me.made.snap}+${him.made.snap}; ` +
          `same game at ${checked} steps; far phone behind ${(behind / checked).toFixed(1)} steps usual, ${most} most; biggest message ${bytes} bytes of ${pictures}`,
      );
      expect(bytes).toBeLessThan(2500);
    },
  );

  it(
    "a phone that draws a different game is put right at the next choice between plays",
    { timeout: 120_000 },
    () => {
      const f = field([3, 0], 75, 0.1);
      const far = f.phones.get(0)!;
      const him = chooser(f.phones.get(3)!, 1);
      f.run(20, him.tick);
      const c = copyOf(far);
      expect(c.mended).toBe(0);
      // Its game goes wrong by itself (as two different phones' arithmetic might): a touchdown the other phone never saw.
      c.door!.game.g.score[0] += 7;
      f.run(40, him.tick);
      expect(c.mended).toBeGreaterThanOrEqual(1);
      const host = f.phones.get(3)!.game as FootGame<LotDoor>;
      f.run(1);
      expect(c.door!.picture().score).toEqual(host.door.picture().score);
      // (Between plays the running phone speaks less often, so the far one is told less often how far it may go.)
      expect(c.behind).toBeLessThan(150);
    },
  );

  it(
    "who plays comes from the phone that runs the game: a phone holding other men, or none, still plays the same game",
    { timeout: 120_000 },
    () => {
      const line = new PretendLine(makeRng(4), { ms: 75, lost: 0.3 });
      const built: [number, unknown][] = [];
      const phone = (seat: number, men: unknown) =>
        new ParkPhone({
          room: "m",
          seat,
          line: [0, 3],
          kit: footKit<LotDoor>((save, m) => {
            built.push([seat, m]);
            const g = { ...guest(), n: String(m) };
            return save
              ? LotDoor.load(save as never, undefined, g)
              : new LotDoor("night", 5, undefined, 0, undefined, undefined, false, g);
          }, men),
          wire: line.wire(seat),
          begin: true,
        });
      const [a, b] = [phone(0, "Sam"), phone(3, "somebody else")];
      let now = 0;
      const run = (seconds: number, each?: () => void) => {
        for (const end = now + seconds * 1000; now < end; now += 1000 / 60) {
          line.advance(now);
          each?.();
          a.tick(now);
          b.tick(now);
        }
      };
      // The far phone asks while it has heard of the game but not who plays (as the screen does).
      const ask = () => {
        if (b.role !== "host" && copyOf(b).wants && Math.round(now) % 300 < 17)
          b.press([FOOT.ask, 0, 0]);
      };
      run(12, ask);
      expect(copyOf(b).wants).toBe(false);
      expect(built.filter(([seat]) => seat === 3).every(([, m]) => m === "Sam")).toBe(true);
      const name = (p: ParkPhone) =>
        doorOf(p)!
          .cast()
          .find((c) => c.id === "guest")!.n;
      expect(name(b)).toBe("Sam");
      // The first phone goes: the other carries on with the same men, not its own.
      a.close();
      line.gone(0);
      const tick = a.tick.bind(a);
      a.tick = () => {};
      run(8);
      void tick;
      expect(b.role).toBe("host");
      expect(name(b)).toBe("Sam");
    },
  );

  it(
    "the phone running it closes: the other carries on from the top of the down, every point kept, and the game still ends",
    { timeout: 240_000 },
    () => {
      const f = field([0, 3], 75, 0.1, "keys", 8);
      f.run(120);
      const before = (f.phones.get(0)!.game as FootGame<LotDoor>).score();
      f.phones.get(0)!.close();
      f.line.gone(0);
      f.phones.delete(0);
      const next = f.phones.get(3)!;
      f.run(8);
      expect(next.role).toBe("host");
      const after = (next.game as FootGame<LotDoor>).score();
      // (The down being played when he closed is played again: a score made in it may be made again or not.)
      expect(after[0] + after[1]).toBeGreaterThanOrEqual(before[0] + before[1] - 8);
      // Nobody is on seat 0 now: the computer plays him, the other person keeps choosing, and the game reaches its end.
      const him = chooser(next, 1);
      let n = 0;
      while (!next.game!.over() && n++ < 40) f.run(60, him.tick);
      expect(him.made.call).toBeGreaterThanOrEqual(3);
      expect(next.game!.over()).toBe(true);
      expect(Math.max(...next.game!.score())).toBeGreaterThanOrEqual(26);
      expect(next.state().over).toBe(true);
      // The game is stepped on until the screen has its end: not stopped at the last touchdown.
      expect(doorOf(next)!.picture().stage).toBe("over");
    },
  );
});

describe("five on five with a friend: a line gone for fifteen seconds (the maker's game counts)", () => {
  it.each([["the friend's", 3], ["the maker's", 0]] as const)("%s: the maker stays the one who runs it, his score never goes down, and both show the same", (_, gone) => {
    const { line, phones, run } = field([0, 3], 75, 0.03), a = phones.get(0)!, b = phones.get(3)!;
    let most = 0, fell = false;
    const one = chooser(a), two = chooser(b, 1);
    const each = (now: number) => {
      one.tick(now), two.tick(now);
      const all = (doorOf(a)?.picture().score ?? [0, 0]).reduce((x, y) => x + y, 0);
      if (all < most) fell = true;
      most = Math.max(most, all);
    };
    run(30, each);
    line.cut(gone, true);
    run(15, each);
    line.cut(gone, false);
    run(12, each);
    expect([a.role, b.role, fell]).toEqual(["host", "guest", false]);
    run(2, each);
    expect(doorOf(b)!.picture().score).toEqual(doorOf(a)!.picture().score);
  }, 120_000);
});
