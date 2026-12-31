/** The guest's ring and the passing rule between phones, together: with the word on, the ring names the man the host's `passTarget` picks. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { testSquad } from "@/lib/park/game/teams";
import { forceArcade } from "@/lib/rebuild/arcade";
import { CT } from "@/lib/rebuild/nba/play/court";
import { IN } from "@/lib/rebuild/nba/play/sim";
import type { SquadCopy, SquadGame } from "./park-kit";
import { parkBench, Table } from "./table";

afterEach(() => (forceArcade(false), vi.restoreAllMocks()));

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
  put(b!, CT.rimX + 16, CT.rimY + 11);
  sim.ents.filter((e) => e.side !== me.side).forEach((d, k) => put(d, CT.rimX - 17 + k * 1.5, CT.rimY + 12));
  Object.assign(sim.ball, { state: "held", holder: me.i });
  sim.park!.clear = true;
}

describe("two phones with the passing rule on", () => {
  it("the guest's ringed man is the host's pick, whichever side the stick points", () => {
    forceArcade(true);
    const bench = parkBench({ seed: 5, squad: testSquad(), seats: [0, 1, 2], foe: "sunday", to: 7, pass: 1 });
    const t = new Table({ seed: 5, people: [0, 1], bench: { ...bench, thumb: () => () => undefined }, ms: 80, lost: 0 });
    const wait = (frames: number) => {
      for (let i = 0; i < frames; i++) t.frame();
    };
    wait(60);
    const threw: number[] = [];
    for (const way of [[1, 0], [-1, 0]] as const) {
      const host = t.phone(0)!.game as SquadGame;
      const guest = t.phone(1)!;
      expect(host.g.sim.opts.passAim).toBe(true);
      stand(host, 1);
      guest.stick(way[0], way[1]);
      const run = vi.spyOn(host.g.sim, "step").mockImplementation(() => void host.g.sim.n++);
      wait(40);
      const copy = guest.copy as SquadCopy;
      const ring = copy.sim.passTarget(copy.man()!)!.i;
      const from = host.g.sim.events.length;
      guest.press([IN.pass, -1, 0]);
      wait(30);
      const ev = host.g.sim.events.slice(from).find((e) => e.k === "pass") as { to: number };
      // (`to` is what the host's `passTarget` picked at the press: nobody was tapped.)
      expect(ring, `way ${way[0]}`).toBe(ev.to);
      threw.push(ev.to);
      run.mockRestore();
      guest.stick(0, 0);
      wait(90);
    }
    expect(new Set(threw).size).toBe(2);
  }, 60_000);
});
