/**
 * Is a down with the arcade option off exactly what it was? Plays a fixed batch every way a down can be played (computer
 * offense, a runner's moves, a person on defense, a career player at each job, an online snapshot) and prints one
 * fingerprint of everything that happened. Same fingerprint = same game.   bun scripts/gameday/same.ts
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { ALL_LOOKS, ALL_PLAYS } from "../../src/lib/rebuild/play/design";
import { snapshotOf } from "../../src/lib/rebuild/play/net";
import { botStep, cpuCarry, PlaySim } from "../../src/lib/rebuild/play/sim";
import { CareerDown } from "../../src/lib/career/nfl/engine/down";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const h = createHash("sha256");
let downs = 0;
const note = (s: PlaySim) => {
  downs++;
  h.update(JSON.stringify([s.result, s.t, s.inputs, s.ents.map((e) => [e.x, e.y, e.vx, e.vy, e.pose]), s.ball, s.events, s.o.rng.next()]));
};
let seed = 1;
for (const play of ALL_PLAYS) for (const look of ALL_LOOKS) {
  const k = seed++;
  const [off, def] = [L(k % 32), L((k * 7 + 5) % 32)];
  // Hands off, with every move of the runner's pressed now and then.
  const a = new PlaySim({ off, def, play, look, los: 20 + (k % 60), rng: makeRng(k) });
  a.snap();
  for (let i = 0; i < 900 && !a.result; i++) {
    a.phase === "run" && k % 2 ? cpuCarry(a) : botStep(a);
    if (a.phase === "run" && i % 40 === 0) [() => a.juke(1), () => a.spin(), () => a.truck(), () => a.juke(-1)][(i / 40 + k) % 4]!();
    if (a.phase === "air" && k % 3 === 0) a.grab();
    a.step();
    if (i === 60) h.update(JSON.stringify(snapshotOf(a, "o", [])));
  }
  note(a);
  // A person on defense, pressing everything he has.
  const b = new PlaySim({ off, def, play, look, los: 20 + (k % 60), rng: makeRng(k + 9000) });
  b.control(b.at("d", ["S1", "DL3", "LB1", "CB1"][k % 4]!).id);
  b.snap();
  for (let i = 0; i < 900 && !b.result; i++) {
    botStep(b);
    const c = b.carrier();
    const me = b.byId.get(b.userDef!)!;
    if (c && i % 5 === 0) b.moveDef((c.x - me.x) / 9, (c.y - me.y) / 9);
    if (i % 23 === 0) b.shed();
    if (c && Math.hypot(c.x - me.x, c.y - me.y) < 1.8) k % 2 ? b.lunge() : b.strip();
    if (b.ball.air && i % 9 === 0) b.playBall(k % 2);
    if (b.ball.air && k % 5 === 0) b.switchDef(1);
    b.step();
  }
  note(b);
}
for (const [pos, side, pick] of [["QB", "o", (l: any) => l.QB], ["RB", "o", (l: any) => l.RB[0]], ["WR", "o", (l: any) => l.WR[0]], ["TE", "o", (l: any) => l.TE[0]], ["EDGE", "d", (l: any) => l.EDGE[0]], ["LB", "d", (l: any) => l.LB[0]], ["CB", "d", (l: any) => l.CB[0]], ["S", "d", (l: any) => l.S[0]]] as const)
  for (let k = 0; k < 120; k++) {
    const [off, def] = [L(k % 32), L((k * 3 + 7) % 32)];
    const d = new CareerDown({ off, def, play: ALL_PLAYS[k % ALL_PLAYS.length]!, look: ALL_LOOKS[k % 4]!, los: 35, togo: 10, rng: makeRng(k + 77), me: pick(side === "o" ? off : def).id, pos, chem: 60 });
    const r = makeRng(k + 5);
    for (let i = 0; i < 2400 && !d.sim.result; i++) (autoStep(d, 0.6, r), d.step());
    note(d.sim);
    h.update(JSON.stringify(d.report()));
  }
console.log(downs, "downs", h.digest("hex"));
