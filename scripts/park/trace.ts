// Park: one game written out, a line for everything that happens. bun scripts/park/trace.ts <team> <who> <seed> [seconds]
import { makeRng } from "../../src/lib/games/rng";
import { ParkGame } from "../../src/lib/park/game/game";
import { testSquad } from "../../src/lib/park/game/teams";
import { ParkThumb, type Skill } from "../../src/lib/park/game/thumbs";
const [TEAM = "sunday", WHO = "good", SEED = "1", SEC = "60"] = process.argv.slice(2);
const game = new ParkGame({ seed: Number(SEED), squad: testSquad(), seats: WHO === "none" ? [] : [0], foe: TEAM });
const thumb = WHO === "none" ? null : new ParkThumb(game, makeRng(7), WHO as Skill);
const sim = game.sim;
let seen = 0;
let clear = true;
const nm = (i: number) => (sim.ents[i] ? `${sim.ents[i]!.team ? "T" : "U"}:${sim.ents[i]!.pl.n}` : "-");
const at = (i: number) => (sim.ents[i] ? `(${sim.ents[i]!.x.toFixed(0)},${sim.ents[i]!.y.toFixed(0)})` : "");
while (!game.over && sim.n < Number(SEC) * 60) {
  thumb?.press();
  game.step();
  if (game.cleared !== clear) (clear = game.cleared), console.log(`${(sim.n / 60).toFixed(1)}  ${clear ? "CLEARED" : "take it back"} ${nm(sim.handler()?.i ?? -1)} ${at(sim.handler()?.i ?? -1)}`);
  for (; seen < sim.events.length; seen++) {
    const e = sim.events[seen]! as any;
    if (["bounce", "catch", "gather", "up", "reach", "cover", "play"].includes(e.k) && !process.env["ALL"]) continue;
    console.log(`${(sim.n / 60).toFixed(1)}  ${e.k} ${e.e !== undefined ? nm(e.e) + at(e.e) : ""} ${e.to !== undefined ? "to " + nm(e.to) + at(e.to) : ""} ${e.by !== undefined ? "by " + nm(e.by) : ""} ${e.k === "make" ? e.kind + " " + e.pts + " => " + sim.score.join("-") : e.k === "release" ? e.kind + " " + e.chance.toFixed(2) + (e.three ? " three" : "") : e.k === "move" ? e.move + " " + e.beat : e.k === "down" ? e.how : ""}`);
  }
}
console.log(sim.score.join("-"), "in", (sim.n / 60).toFixed(0), "s; winner", game.winner);
