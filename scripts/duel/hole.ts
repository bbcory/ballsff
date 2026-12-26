/** The back against the man in the hole, one run at a time.   bun scripts/duel/hole.ts <runs> [0.85,0.45,early,mash,none]   through light.sh */
import { readFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";
import { holeStep } from "../../src/lib/career/nfl/engine/auto";
import { SHAPE } from "../../src/lib/rebuild/play/arcade";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { ALL_PLAYS } from "../../src/lib/rebuild/play/design";
import { cpuCarry, PlaySim } from "../../src/lib/rebuild/play/sim";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
const [n = "300", who = "0.85,0.65,0.45,early,mash,none"] = process.argv.slice(2);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const RUNS = ALL_PLAYS.filter((p) => p.kind === "run" && p.run?.carrier === "RB");
for (const w of who.split(",")) {
  const S: Record<string, number> = {}, add = (k: string, v = 1) => (S[k] = (S[k] ?? 0) + v), pc = (k: string) => `${((100 * (S[k] ?? 0)) / Math.max(1, S["runs"]!)).toFixed(0)}%`, ys: number[] = [];
  const skill = Number(w) || (w === "early" ? 0.85 : 0);
  for (let i = 0; i < Number(n); i++) {
    const rng = makeRng(mixSeed(i, w)), off = L[i % 32]!, def = L[(i * 7 + 5) % 32]!, me = off.RB[0]!.id;
    const sim = new PlaySim({ off, def, play: RUNS[(i * 5) % RUNS.length]!, look: (["man", "zone", "box"] as const)[i % 3]!, los: 25 + (i % 40), rng: makeRng(mixSeed(i, "down")), arcade: { o: 0, d: 0 }, rated: me, hole: { me } });
    sim.takeOff(me, 1); sim.snap();
    let next = 0.1, seen = "", press = 9, wrong = false;
    for (let s = 0; s < 1500 && !sim.result; s++) {
      if (sim.holeOn) {
        if (w === "mash") { if (sim.t >= next) (next = sim.t + 0.1 + rng.next() * 0.12), sim.hit(rng.pick(["left", "right", "up"] as const)); }
        else if (w === "early") { const l = sim.gap!.show; if (l && sim.t > l.at + 0.15) sim.hit(l.way < 0 ? "right" : "left"); }
        else if (w !== "none") holeStep(sim, skill, rng);
      } else if (sim.carrier()?.id === me && sim.gap?.said) {
        // In the open: he runs where there is room (the stick), and answers the man in front of him as well as he can.
        const d = sim.duel; (sim as any).plan = { id: "x", move: null, when: 0 };
        if (w !== "none" && sim.t - sim.gap.said.at > 0.6) { const was = (sim as any).makeMove; (sim as any).makeMove = () => false; cpuCarry(sim); (sim as any).makeMove = was; }
        if (d && d.id !== seen) (seen = d.id), (press = Math.max(0.02, 0.11 + rng.normal() * (0.17 - skill * 0.13))), (wrong = rng.next() > 0.3 + skill * 0.6);
        if (d && w !== "none" && (w === "mash" ? sim.t >= next : d.eta <= press)) { next = sim.t + 0.15; const mv = w === "mash" || wrong ? rng.pick(["juke", "power", "hurdle"] as const) : SHAPE[(d.how === "wrap" ? "side" : d.how) as "side"].move; press = -1; mv === "juke" ? sim.juke(rng.next() < 0.5 ? -1 : 1) : mv === "power" ? sim.truck() : sim.hurdle(); }
      }
      sim.step();
    }
    const r = sim.result; if (!r || !sim.gap) { add("nogap"); continue; }
    add("runs"); add(sim.gap.said?.k ?? "never"); add("y", r.yards); add(`y:${sim.gap.said?.k}`, r.yards); add("secs", sim.t); if (r.td) add("td"); ys.push(r.yards);
    add("wait", (sim.gap.said?.at ?? 0) - Math.max(0, sim.gap.from));
    for (const e of sim.events) if (/^beat:/.test(e)) add("beat");
  }
  ys.sort((a, b) => a - b);
  const per = (k: string) => ((S[`y:${k}`] ?? 0) / Math.max(1, S[k] ?? 0)).toFixed(1);
  console.log(`${w.padEnd(5)} ${["through", "there", "soon", "straight", "late", "never"].map((k) => `${k} ${pc(k)} (${per(k)} yd)`).join(", ")} | men beaten after ${((S["beat"] ?? 0) / S["runs"]!).toFixed(1)} | ${(S["y"]! / S["runs"]!).toFixed(1)} a run, middle ${ys[ys.length >> 1]}, td ${pc("td")}, decided after ${(S["wait"]! / S["runs"]!).toFixed(1)} s, ${(S["secs"]! / S["runs"]!).toFixed(1)} s a run, no hole ${S["nogap"] ?? 0}`);
}
