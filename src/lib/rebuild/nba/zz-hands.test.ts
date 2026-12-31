import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import "./wire";
import { NGameSim } from "./engine";
import { NGameSim as Old } from "./zz-engine-old";
import { newSave, setupGame } from "./league";
import type { NbaPack } from "./pack";
import { HoopSim, type PPlayer } from "./play/sim";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;

it("hands off: every box score is the same as before the coaching work", () => {
  const save = newSave(pack, { slot: 0, team: 0, seed: 77, start: "today" });
  let same = 0;
  const list = save.games.slice(0, 1230);
  for (const g of list) {
    const s = setupGame(save, g);
    const [a, b] = [new NGameSim(s.home, s.away, s.seed, {}), new Old(s.home, s.away, s.seed, {})];
    a.runAll();
    b.runAll();
    if (JSON.stringify(a.sides.map((x) => [x.score, x.st])) === JSON.stringify(b.sides.map((x) => [x.score, x.st]))) same++;
  }
  console.log(`HANDS | ${same} of ${list.length} games identical`);
  expect(same).toBe(list.length);
}, 600_000);

it("two on one: the game's own men", () => {
  const man = (id: string, ht: number): PPlayer => ({ id, n: `zz ${id}`, j: "1", p: "SG", ht, a: { ins: 75, mid: 70, tp: 70, ft: 70, hnd: 75, pas: 75, orb: 50, drb: 50, idf: 65, pdf: 70, stl: 60, blk: 40, ath: 75, iq: 70 }, td: { us: 50, t3: 40, rim: 50, fd: 45 } });
  for (const lean of ["ball", "mate"] as const)
    for (const act of ["pass", "take"] as const) {
      let made = 0, lost = 0, none = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const sim = new HoopSim({ seed, off: [man("me", 76), man("mate", 78)], def: [man("d", 78)], mode: "half", human: [true, true], career: { team: 0, id: "me", chem: 90, trust: 60 } });
        const [me, mate, d] = sim.ents as [(typeof sim.ents)[number], (typeof sim.ents)[number], (typeof sim.ents)[number]];
        Object.assign(me, { x: 20, y: 34 });
        Object.assign(mate, { x: 38, y: 26 });
        Object.assign(d, { x: 26, y: 18 });
        Object.assign(sim.ball, { state: "held", holder: me.i, x: me.x, y: me.y });
        const seen = sim.events.length;
        let done = "";
        for (let t = 0; t < 60 * 6 && !done; t++) {
          const to = lean === "ball" ? me : mate;
          const h = Math.hypot(to.x - d.x, to.y - d.y) || 1;
          if (t < 90) sim.stick(1, (to.x - d.x) / h, (to.y - d.y) / h);
          else sim.stick(1, 0, 0);
          const held = sim.ball.state === "held" ? sim.ball.holder : -1;
          const who = held === me.i ? me : held === mate.i ? mate : null;
          if (who) sim.stick(0, (25 - who.x) / 20, (6 - who.y) / 20);
          if (act === "pass" && t === 50 && held === me.i) sim.pass(0, mate.i);
          if (who && Math.hypot(who.x - 25, who.y - 5.25) < 7 && t % 30 === 0) sim.shootDown(0);
          if (t % 30 === 20) sim.shootUp(0);
          sim.step();
          for (const e of sim.events.slice(seen)) if (e.k === "make") done = "make";
          else if (e.k === "steal" || e.k === "block") done = "lost";
        }
        if (done === "make") made++;
        else if (done === "lost") lost++;
        else none++;
      }
      console.log(`TWO | he leans to the ${lean} | you ${act} | made ${made} | lost ${lost} | miss or nothing ${none}`);
    }
}, 600_000);
