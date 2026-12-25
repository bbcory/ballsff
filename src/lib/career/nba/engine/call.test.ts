import { describe, expect, it } from "vitest";
import { CALLS, HoopSim } from "@/lib/rebuild/nba/play/sim";
import { squad } from "./game.test";
import { toGame } from "./player";
import { mePlayer } from "./player.test";

/** Calls for the ball every few seconds while a teammate has it, and counts how often it comes within a second. */
function calls(chem: number, seeds: number) {
  const t = { open: 0, openGot: 0, shut: 0, shutGot: 0, wait: 0, lost: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const me = toGame(mePlayer(1, 1, 25));
    const sim = new HoopSim({ seed, off: [], teams: [[me, ...squad("u", 75, 9)], squad("t", 75)], mode: "game", quarter: 3, human: [true, false], career: { team: 0, id: me.id, chem, trust: 60 }, arcade: {} } as never);
    let asked = -1;
    let open = false;
    for (let n = 0; n < 60 * 60 * 3 && sim.phase !== "final"; n++) {
      const mine = sim.me();
      const h = sim.handler();
      if (asked >= 0) {
        const got = sim.ball.to === mine?.i && sim.ball.state === "pass";
        const over = sim.n - asked > 60 || sim.offTeam !== 0;
        if (got || over) {
          t[open ? "open" : "shut"]++;
          if (got) [t[open ? "openGot" : "shutGot"]++, (t.wait += sim.n - asked)];
          asked = -1;
        }
      } else if (mine && h && h !== mine && h.side === 0 && sim.phase === "live" && sim.offTeam === 0 && sim.ball.state === "held" && !h.shot && sim.n % 150 === 0) {
        open = sim.openness(mine) > 0;
        sim.call(0, CALLS.ball);
        asked = sim.n;
      }
      sim.step();
    }
  }
  return { open: t.openGot / Math.max(1, t.open), shut: t.shutGot / Math.max(1, t.shut), n: t.open, m: t.shut, wait: t.wait / Math.max(1, t.openGot + t.shutGot) };
}

describe("calling for the ball (arcade)", () => {
  it("an open man who calls for it gets it, whatever his teammate is doing, and at once", () => {
    // (Before this, 1 call in 56 was answered.)
    for (const chem of [15, 60, 95]) {
      const c = calls(chem, 12);
      expect(c.n).toBeGreaterThan(20);
      expect(c.open, `chem ${chem}`).toBeGreaterThan(0.85);
      expect(c.wait, `chem ${chem}`).toBeLessThan(36);
    }
  }, 60_000);
});
