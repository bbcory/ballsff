/**
 * People on both teams: a first, rough version with one person a side. Seats 0 to 2 are the squad's, 3 to 5 the other team's.
 * What is checked here is that both sides move and press as their own thumbs say, and that a whole game is played. How fair
 * it is between the two people is not measured yet.
 */
import { describe, expect, it } from "vitest";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { AWAY, ParkGame, type ParkSetup } from "./game";
import { testSquad } from "./teams";

const others = (): PPlayer[] => testSquad().map((p, k) => ({ ...p, id: `away${k}`, n: `Away ${k}` }));
const setup = (seed: number, home = [0], away = [0]): ParkSetup => ({ seed, squad: testSquad(), seats: home, foe: "rooftop", away: { squad: others(), seats: away } });

/** A plain thumb through the game's own calls: takes it back, goes to the rim and shoots; on defense stays on his man and jumps at a shot. */
function thumb(g: ParkGame, seat: number, shots: { n: number }) {
  const sim = g.sim;
  const me = g.manOf(seat);
  if (!me || g.checking || sim.phase !== "live") return;
  const to = (x: number, y: number) => {
    const l = Math.hypot(x - me.x, y - me.y);
    g.stick(seat, l > 1 ? (x - me.x) / l : 0, l > 1 ? (y - me.y) / l : 0);
  };
  if (g.has(seat)) {
    if (me.shot) {
      if (me.shot.rel < 0 && me.shot.t >= me.shot.ideal) g.shootUp(seat);
      return;
    }
    const r = rimDist(me.x, me.y) || 1;
    if (!g.cleared) return to(me.x + ((me.x - CT.rimX) / r) * 9, me.y + Math.max(0.5, (me.y - CT.rimY) / r) * 9);
    if (r > 9) return to(CT.rimX, CT.rimY);
    if (me.act === "idle") {
      g.shootDown(seat);
      shots.n++;
    }
    return;
  }
  if (me.side === 1) {
    const his = sim.ents.find((e) => e.side === 0 && e.man === me.i);
    if (!his) return;
    to(his.x + (CT.rimX - his.x) * 0.15, his.y + (CT.rimY - his.y) * 0.15);
    if (his.shot && his.shot.rel < 0 && me.act === "idle" && Math.hypot(his.x - me.x, his.y - me.y) < 6) g.contest(seat);
    return;
  }
  // Off the ball on offense: ask for it now and then.
  if (sim.n % 90 === 0) g.call(seat, 0);
  g.stick(seat, 0, 0);
}

function play(g: ParkGame, seats: number[], max = 60 * 900) {
  const shots = seats.map(() => ({ n: 0 }));
  let n = 0;
  for (; n < max && !g.over; n++) {
    seats.forEach((s, k) => thumb(g, s, shots[k]!));
    g.step();
  }
  return { n, shots: shots.map((s) => s.n) };
}

/**
 * The other team's buttons need one line in the game underneath (sim.ts `pin()` calling `parkPin`), which waits for that
 * file's owner. Until it is in, these are skipped: asked of the game itself, not of the source.
 */
function awayHooked(): boolean {
  const g = new ParkGame(setup(3));
  for (let n = 0; n < 400 && g.checking; n++) g.step();
  g.step();
  const me = g.manOf(AWAY)!;
  return g.sim.ctrl[me.side] === me.i;
}

describe.runIf(awayHooked())("people on both teams", () => {
  it("seats 3 to 5 are the other team's men, and the squad's seats are as they were", () => {
    const g = new ParkGame(setup(11, [0, 1], [0, 2]));
    expect(g.manOf(0)!.team).toBe(0);
    expect(g.manOf(1)!.pl.id).toBe("mate1");
    expect(g.manOf(2)).toBe(null);
    expect(g.manOf(AWAY)!.team).toBe(1);
    expect(g.manOf(AWAY)!.pl.id).toBe("away0");
    expect(g.manOf(AWAY + 1)!.pl.id).toBe("away2");
    expect(g.manOf(AWAY + 2)).toBe(null);
    expect(g.save().on).toEqual([true, true, false, true, true]);
  });

  it("each side's man goes where his own thumb says, on offense and on defense", () => {
    for (const seed of [3, 4]) {
      const g = new ParkGame(setup(seed));
      for (let n = 0; n < 400 && g.checking; n++) g.step();
      expect(g.checking).toBe(false);
      const [a, b] = [g.manOf(0)!, g.manOf(AWAY)!];
      // One of them is on offense and one on defense, whichever the seed gave the ball.
      expect(a.side).not.toBe(b.side);
      const at = [a.x, b.x];
      g.stick(0, 1, 0);
      g.stick(AWAY, -1, 0);
      for (let n = 0; n < 40; n++) g.step();
      expect(g.manOf(0)!.x - at[0]!).toBeGreaterThan(2);
      expect(g.manOf(AWAY)!.x - at[1]!).toBeLessThan(-2);
    }
  });

  it("a whole game: both people shoot, both score, somebody wins, and the same inputs play the same game again", () => {
    const g = new ParkGame(setup(21));
    const { n, shots } = play(g, [0, AWAY]);
    expect(g.over).toBe(true);
    expect(g.winner).not.toBe(-1);
    expect(shots[0]).toBeGreaterThan(3);
    expect(shots[1]).toBeGreaterThan(3);
    const box = g.final();
    const pts = (line: { id: string; pts: number }[], id: string) => line.find((p) => p.id === id)!.pts;
    expect(pts(box.hl, "you")).toBeGreaterThan(0);
    expect(pts(box.al, "away0")).toBeGreaterThan(0);
    const again = ParkGame.replay(setup(21), g.inputs, n);
    expect(again.sim.score).toEqual(g.sim.score);
  });

  it("an empty seat on a team with people is the computer's, and a person can leave and come back", () => {
    const g = new ParkGame(setup(31, [0, 1], [0, 1]));
    // The second away person leaves at once; the first leaves for a while in the middle.
    g.seat(AWAY + 1, false);
    const shots = { n: 0 };
    let n = 0;
    for (; n < 60 * 900 && !g.over; n++) {
      if (n === 1500) g.seat(AWAY, false);
      if (n === 3000) g.seat(AWAY, true);
      thumb(g, 0, { n: 0 });
      thumb(g, 1, { n: 0 });
      thumb(g, AWAY, shots);
      g.step();
    }
    expect(g.over).toBe(true);
    expect(g.sim.score[0] + g.sim.score[1]).toBeGreaterThan(21);
    // The away team scored with nobody on it too.
    expect(g.sim.score[1]).toBeGreaterThan(0);
  });

  it("carried on from a save, the same seats are people on both teams", () => {
    const g = new ParkGame(setup(41, [0, 1], [0]));
    g.seat(1, false);
    for (let n = 0; n < 900; n++) {
      thumb(g, 0, { n: 0 });
      thumb(g, AWAY, { n: 0 });
      g.step();
    }
    const save = g.save();
    const h = ParkGame.load(setup(41, [0, 1], [0]), save);
    expect(h.save().on).toEqual([true, false, false, true]);
    expect(h.sim.score).toEqual(g.sim.score);
    play(h, [0, AWAY]);
    expect(h.over).toBe(true);
  });
});
