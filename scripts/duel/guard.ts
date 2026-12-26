/** The corner's side of receiver against corner, one down at a time.   bun scripts/duel/guard.ts <downs> [0.85,0.45,head,mash,none]   through light.sh */
import { readFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";
import { cpuQuarterback } from "../../src/lib/career/nfl/engine/down";
import { guardStep } from "../../src/lib/career/nfl/engine/auto";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { ALL_PLAYS } from "../../src/lib/rebuild/play/design";
import { cpuCarry, PlaySim } from "../../src/lib/rebuild/play/sim";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
const [n = "400", who = "0.85,0.45,mash,none"] = process.argv.slice(2);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const PLAYS = ALL_PLAYS.filter((p) => p.kind === "pass" && p.routes.WR1 && (!p.form || p.form === "spread"));
for (const w of who.split(",")) {
  const S: Record<string, number> = {}, add = (k: string, v = 1) => (S[k] = (S[k] ?? 0) + v), pc = (a: string, b: string) => `${((100 * (S[a] ?? 0)) / Math.max(1, S[b] ?? 0)).toFixed(0)}%`;
  for (let i = 0; i < Number(n); i++) {
    const rng = makeRng(mixSeed(i, w)), off = L[i % 32]!, def = L[(i * 7 + 5) % 32]!, me = def.CB[0]!.id;
    const sim = new PlaySim({ off, def, play: PLAYS[(i * 5) % PLAYS.length]!, look: (["man", "zone", "deep", "blitz"] as const)[i % 4]!, los: 25 + (i % 40), rng: makeRng(mixSeed(i, "down")), arcade: { o: 0, d: 0 }, rated: me, oneOnOne: { me, seen: [], guard: true } });
    sim.control(me); sim.own(me);
    if (w !== "none") sim.shade((["left", "right", "up"] as const)[rng.int(3)]!);
    sim.snap();
    let next = 0.1;
    for (let s = 0; s < 1500 && !sim.result; s++) {
      if (w === "mash") { if (sim.t >= next && sim.phase === "live") (next = sim.t + 0.1 + rng.next() * 0.12, sim.answer(rng.pick(["left", "right"] as const))); else if (sim.phase === "air") sim.onBall(rng.int(3) as 0 | 1 | 2); }
      // Goes with the head every time, reading nothing; the line and the ball like a good one.
      else if (w === "head" && sim.phase === "live" && sim.oo?.line) { const l = sim.oo.lean; if (l && !l.answered && sim.t > l.at + 0.3) sim.answer(l.way < 0 ? "left" : "right"); }
      else if (w === "head") guardStep(sim, me, 0.85, rng);
      else if (w !== "none") guardStep(sim, me, Number(w), rng);
      if (sim.phase === "live" && sim.oo) cpuQuarterback(sim, sim.byId.get(sim.oo.me)!, 70); else if (sim.phase === "run") cpuCarry(sim);
      sim.step();
    }
    const r = sim.result!, oo = sim.oo;
    if (!oo) continue;
    add("downs"); add("secs", sim.t);
    for (const e of sim.events) { const m = /^oo:d:(\w+)/.exec(e); if (m) add(m[1]!), add(["held", "beaten"].includes(m[1]!) ? "line" : "answers"); if (e.startsWith("oo:lean")) add("leans"); }
    if (r.target === oo.me && ["pass", "inc", "int"].includes(r.kind)) { add("his"); if (r.kind === "pass") add("caught"), add("yards", r.yards); if (r.kind === "int") add("picks"); if (r.td) add("td"); }
  }
  console.log(`${w.padEnd(5)} line: held him ${pc("held", "downs")}, beaten ${pc("beaten", "downs")} | looks he shows a down ${((S["leans"] ?? 0) / S["downs"]!).toFixed(1)}: read ${pc("read", "leans")}, bit ${pc("bit", "leans")}, late ${pc("late", "leans")}, wrong ${pc("wrong", "leans")}, jumpy ${pc("jumpy", "leans")} | thrown at him ${pc("his", "downs")}: caught ${pc("caught", "his")}, picked ${pc("picks", "his")}, ${((S["yards"] ?? 0) / Math.max(1, S["his"] ?? 0)).toFixed(1)} yards a throw, td ${pc("td", "his")} | gives up ${((S["yards"] ?? 0) / S["downs"]!).toFixed(1)} a down, ${(S["secs"]! / S["downs"]!).toFixed(1)} s`);
}
