// A back's takeovers over whole seasons: the same games with one and without, by a scripted thumb. 17 games of a very good back (every rating 97), a new season each time.
// The best season must stay under the real records: 2,105 yards and 28 touchdowns on the ground.   bun scripts/gameday/takeover-runs.ts <id> <now|none|own> <thumb 0-1> <seasons> [first season]
// `none` never taps it, `now` is the takeover as it was (badges or an edge), `own` with its own rule.
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { GLANCE, LANE } from "@/lib/rebuild/play/sight";
import { newSave } from "@/lib/rebuild/season";
import { backGame, knows } from "./takeover-down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [id, mode] = [process.argv[2] ?? "main.shift", process.argv[3] ?? "now"], [skill, N, from] = [Number(process.argv[4] ?? 0.55), Number(process.argv[5] ?? 2), Number(process.argv[6] ?? 0)];
const rated = Number(process.env["RATED"] ?? 97), cut = id.split(".")[1]!;
// LOOK=0.55: how far on the honest light sees (seconds). LOOK=was: the light as it was.
if (process.env["LOOK"] === "was") LANE.honest = false;
else if (process.env["LOOK"]) Object.assign(GLANCE, { secs: Number(process.env["LOOK"]) });
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const seasons: Record<string, number>[] = [], from_: [season: number, yard: number, clear: number][] = [], games: number[][] = [];
for (let y = from; y < from + N; y++) {
  const sum: Record<string, number> = { lit: 0, downs: 0, seen: 0, clean: 0, lanes: 0, early: 0 };
  for (let i = 0; i < 17; i++) {
    const g = y * 17 + i;
    const s = backGame(save, id, g, rated) as any, own = makeRng(g + 77);
    const rng = makeRng(g + 9);
    let tds = 0;
    for (let b = s.next() as any, n = 0; b && n < 300; b = s.next(), n++) {
      if (mode !== "none" && s.takeOver()) b = (s as any).beat;
      if (b.hot) sum["lit"]!++;
      if (mode === "now" && b.down.sim.o.take) b.down.sim.o.take = undefined;
      const sim = b.down.sim;
      knows(sim, s.me.id, skill, own, id);
      // (How often its one thing is seen: men put down by it, run over, jumped over standing up, brakes turned into a cut, downs with a lane.)
      const say = sim.say, run_ = sim.o.play.kind === "run";
      let seen = 0, lane = 0;
      sim.say = function (this: any, ...e: string[]) { if (this === sim) for (const x of e) { const [k, m, c, , how] = x.split(":"); if (c === s.me.id && k === "beat" && ((cut === "shift" && m === (id === "pure.shift" ? "hurdle" : "juke")) || (cut === "power" && m === "power"))) seen++, how === "2" && sum["clean"]!++; if (k === "cutback") seen++; } return say.apply(this, e); };
      if (cut === "eyes" && run_) { const see = sim.seeLane; sim.seeLane = function (this: any, c: any, dt: number) { see.call(this, c, dt); if (this === sim && c.id === s.me.id && sim.lane) lane ||= sim.ball.held === c.id ? 1 : 2; }; }
      const report = thumbDown(b.down, skill, rng) as any;
      sum["seen"]! += seen;
      if (lane) sum["lanes"]!++, lane === 2 && sum["early"]!++;
      sum["downs"]!++;
      s.done(report);
      // (Where each of his touchdowns on the ground began, and whether the down itself says he was in: tackled within half a yard it is rounded over the line.)
      const had = (s.result().stats as any).rtd ?? 0, res = b.down.sim.result;
      if (had > tds) from_.push([y, 100 - b.down.sim.o.los, res?.td ? 1 : 0]);
      tds = had;
    }
    const st = s.result().stats as any;
    games.push([y, st.rec ?? 0, st.recyd ?? 0, st.car ?? 0, st.ryd ?? 0]);
    for (const [k, v] of Object.entries(s.result().stats)) sum[k] = (sum[k] ?? 0) + (v as number);
  }
  seasons.push(sum);
}
console.log(JSON.stringify({ id, mode, skill, rated, seasons, from: from_, games }));
