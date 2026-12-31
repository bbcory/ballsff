/**
 * "Who gets the pass", in a game with friends: each phone's ring is drawn from a copy of the game that never gets the passer's stick. It has to name
 * the man the game's own phone will throw to. Nothing about the throw changes, and nothing more goes over the line.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { testSquad } from "@/lib/park/game/teams";
import { forceArcade } from "@/lib/rebuild/arcade";
import { CT } from "@/lib/rebuild/nba/play/court";
import { IN } from "@/lib/rebuild/nba/play/sim";
import { SquadCopy, squadKit, type SquadGame } from "./park-kit";
import { PretendLine } from "./line";
import { parkBench, Table } from "./table";

afterEach(() => (forceArcade(false), vi.restoreAllMocks()));

const setup = (seed: number) => ({ seed, squad: testSquad(), seats: [0, 1, 2], foe: "sunday" as const, to: 7 });
const WAYS = Array.from({ length: 16 }, (_, k) => [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)] as const);

/** The man of `seat` with the ball at the top, a teammate on each side of him, the other team out of the way of one. */
function stand(game: SquadGame, seat: number) {
  const sim = game.g.sim;
  for (let i = 0; i < 30000 && (sim.phase !== "live" || sim.park?.check || game.g.manOf(seat)?.side !== 0); i++) game.step();
  for (const k of [0, 1, 2]) game.seat(k, true);
  const me = game.g.manOf(seat)!;
  const [a, b] = sim.ents.filter((e) => e.side === me.side && e !== me);
  const put = (e: typeof me, x: number, y: number) => Object.assign(e, { x, y, vx: 0, vy: 0, act: "idle", shot: null, mv: 0, cut: 0, stun: 0, down: 0, jump: 0 });
  put(me, CT.rimX, CT.rimY + 20);
  put(a!, CT.rimX - 16, CT.rimY + 14);
  // (Not quite mirrored: a dead tie is settled by the last twentieth of a foot, which the picture rounds away.)
  put(b!, CT.rimX + 16, CT.rimY + 11);
  sim.ents.filter((e) => e.side !== me.side).forEach((d, k) => put(d, CT.rimX - 17 + k * 1.5, CT.rimY + 12));
  Object.assign(sim.ball, { state: "held", holder: me.i });
  sim.park!.clear = true;
  return { me, a: a!, b: b! };
}

/** One friend's press of PASS with no man tapped: who his ring said, and who the game's phone threw to. */
function once(way: readonly [number, number] | null) {
  const kit = squadKit(setup(5), 1);
  const game = kit.game(null) as SquadGame;
  const copy = kit.copy() as SquadCopy;
  stand(game, 1);
  if (way) (copy.point(...way), copy.steer(...way), game.stick(1, ...way));
  copy.apply(game.picture());
  const ring = copy.sim.passTarget(copy.man()!)!.i;
  const from = game.g.sim.events.length;
  game.press(1, [IN.pass, -1, 0], 0);
  const ev = game.g.sim.events.slice(from).find((e) => e.k === "pass") as { to: number };
  return { ring, threw: ev.to, sx: [copy.sim.sx[0], copy.sim.sy[0]] };
}

describe("a friend's ring names the man the game will throw to", () => {
  it("whichever way his stick points, and without it", () => {
    forceArcade(true);
    const all = [null, ...WAYS].map(once);
    for (const r of all) expect(r.ring).toBe(r.threw);
    // (The stick really picks: not one man whatever he does, or this would prove nothing.)
    expect(new Set(all.map((r) => r.threw)).size).toBe(2);
    // (Lent for the answer only: the copy's own stick is as it was.)
    for (const r of all) expect(r.sx).toEqual([0, 0]);
  });

  it("the old look's copy is as before: its pick doesn't look at the stick", () => {
    forceArcade(false);
    const all = WAYS.map(once);
    expect(new Set(all.map((r) => r.ring)).size).toBe(1);
    expect(all.some((r) => r.ring !== r.threw)).toBe(true);
  });

  it("over the line, on the friend's phone and on the phone that runs the game", () => {
    forceArcade(true);
    for (const seat of [0, 1]) {
      const bench = parkBench(setup(5));
      const t = new Table({ seed: 5, people: [0, 1], bench: { ...bench, thumb: () => () => undefined }, ms: 80, lost: 0 });
      const wait = (frames: number) => {
        for (let i = 0; i < frames; i++) t.frame();
      };
      wait(60);
      const threw: number[] = [];
      for (const way of [WAYS[0]!, WAYS[8]!, WAYS[1]!, WAYS[9]!]) {
        const host = t.phone(0)!.game as SquadGame;
        const phone = t.phone(seat)!;
        stand(host, seat);
        phone.stick(...way);
        // (He holds it: the stick is taken off his man for the test, so he stays where he was put.)
        const run = vi.spyOn(host.g.sim, "step").mockImplementation(() => void host.g.sim.n++);
        wait(40);
        const copy = phone.copy as SquadCopy;
        const ring = copy.sim.passTarget(copy.man()!)!.i;
        const from = host.g.sim.events.length;
        phone.press([IN.pass, -1, 0]);
        wait(30);
        const ev = host.g.sim.events.slice(from).find((e) => e.k === "pass") as { to: number };
        expect(ring, `seat ${seat}, way ${way[0].toFixed(1)}`).toBe(ev.to);
        threw.push(ev.to);
        run.mockRestore();
        phone.stick(0, 0);
        wait(90);
      }
      expect(new Set(threw).size).toBe(2);
    }
  }, 60_000);
});

/** A whole game on two pretend phones, each with the new copy or the old one, and everything either sent. */
function game(look: readonly [boolean, boolean]) {
  const sent: string[] = [];
  const plain = PretendLine.prototype.wire;
  vi.spyOn(PretendLine.prototype, "wire").mockImplementation(function (this: PretendLine, seat: number) {
    const w = plain.call(this, seat);
    return { ...w, send: (c: string, m: unknown) => (sent.push(`${seat} ${c} ${JSON.stringify(m)}`), w.send(c, m)) };
  });
  const bench = parkBench(setup(9));
  const t = new Table({
    seed: 9,
    people: [0, 1],
    // (A copy asks which look is on once, when it is made. Off is the app before this: it never asks the stick.)
    bench: { ...bench, kit: (seat) => ({ ...bench.kit(seat), copy: () => (forceArcade(look[seat]!), bench.kit(seat).copy()) }) },
    ms: 80,
    lost: 0.03,
  });
  const over = t.run(600);
  vi.restoreAllMocks();
  return { over, wrong: t.wrong, results: t.results().map((r) => r.score), sent };
}

describe("an old version and a new one in the same room", () => {
  it("send what two old ones send, byte for byte, and play to the same end, whichever of the two runs the game", () => {
    const old = game([false, false]);
    expect([old.over, old.wrong]).toEqual([true, 0]);
    for (const look of [[true, false], [false, true], [true, true]] as const) {
      const r = game(look);
      expect([r.over, r.wrong, r.results], `${look}`).toEqual([true, 0, old.results]);
      expect(r.sent.length).toBe(old.sent.length);
      expect(r.sent.findIndex((m, i) => m !== old.sent[i]), `${look}`).toBe(-1);
    }
  }, 180_000);
});
