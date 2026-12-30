import { afterEach, describe, expect, it } from "vitest";
import type { NAttrs } from "../../types";
import { fineOf } from "../career";
import { HoopSim, type Flight, type PPlayer } from "../sim";
import { LIVE, mem, type OwnId, OWN } from "./base";
import { again, boardMore, boardUp, downAt, guessAt, outlet, REB, REBOUNDING, tapAhead, upAgain } from "./rebounding";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k));
function game(id: OwnId) {
  LIVE.add(OWN[id].kind);
  const us = team("h");
  us[1] = { ...us[1]!, id: "me", cx: { f: fineOf(us[1]!), feel: true, kind: OWN[id].kind, sig: id, rare: 3 } };
  const s = new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 4, human: [true, false], arcade: { flow: true, plays: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, tap: { heat: 100, left: 0 } } });
  s.takeOver();
  s.phase = "live";
  return { s, me: s.me()! };
}
const flight = { x0: 30, y0: 18, x1: 25.5, y1: 5, bx: 4, by: 6, bz: 8, t: 20, T: 60, kind: "jumper", make: false } as unknown as Flight;
afterEach(() => LIVE.clear());

describe("Glass Cleaner", () => {
  it("guesses the same for a make as for a miss, within its distance of where it would come down", () => {
    const [x, y] = downAt(flight);
    const [gx, gy] = guessAt(flight, REB.off[0]);
    expect(Math.hypot(gx - x, gy - y)).toBeLessThanOrEqual(REB.off[0] + 1e-9);
    expect(guessAt({ ...flight, make: true }, 2)).toEqual(guessAt(flight, 2));
  });
  it("shows a gray ring while the shot is up", () => {
    const { s, me } = game("sig.glass");
    s.ball.state = "shot";
    s.ball.fl = flight;
    expect(REBOUNDING.sights!(s, me, "sig.glass")).toMatchObject([{ k: "ring", sure: false }]);
  });
});

describe("Second Chance", () => {
  it("is up again near the end of a jump while the ball is loose, and only his", () => {
    const { s, me } = game("hot.reb");
    s.ball.state = "loose";
    (s as unknown as { reb: boolean }).reb = true;
    me.jump = 24;
    expect(upAgain(s, me)).toBe(false);
    me.jump = 6;
    expect(upAgain(s, me)).toBe(true);
    again(s, me);
    expect(me.jump).toBe(22);
    me.jump = 6;
    const other = s.ents.find((e) => e !== me)!;
    other.jump = 6;
    expect(upAgain(s, other)).toBe(false);
  });
  it("shows nothing for the jump itself, only for the board it wins, four times a spell at the most", () => {
    const { s, me } = game("hot.reb");
    for (let i = 0; i < 6; i++) {
      s.ball.state = "loose";
      me.jump = 6;
      again(s, me);
      expect(mem(s).mom?.n).not.toBe(s.n);
      expect(boardMore(s, me)).toBeGreaterThan(0);
      boardUp(s, me);
      expect(mem(s).mom?.n === s.n).toBe(i < REB.most);
      expect(boardMore(s, me)).toBe(0);
      s.n += 100;
    }
  });
});

describe("Board Boss", () => {
  it("his side runs and the outlet is his for a while", () => {
    const { s, me } = game("pure.reb");
    expect(boardUp(s, me)).toBe(true);
    expect(outlet(s, me)).toBe(true);
    s.n += REB.outlet[1];
    expect(outlet(s, me)).toBe(false);
  });
  it("throws to the man he tapped as soon as he has it", () => {
    const { s, me } = game("pure.reb");
    const to = s.ents.find((e) => e.team === me.team && e !== me)!;
    s.ball.state = "loose";
    (s as unknown as { reb: boolean }).reb = true;
    me.jump = 12;
    tapAhead(s, me, to.i);
    s.ball.state = "held";
    s.ball.holder = me.i;
    REBOUNDING.step!(s, me, "pure.reb");
    expect(s.ball.state).toBe("pass");
    expect(s.ball.to).toBe(to.i);
  });
});
