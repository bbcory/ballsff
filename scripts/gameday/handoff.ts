/** What the computer's running back gets when he is handed the ball: bun scripts/gameday/handoff.ts.
 * (Set up like scramble.ts.) */
/** How far a quarterback who takes off on every pass play gets, and how an ordinary passing game goes: bun scripts/gameday/scramble.ts. Run it after touching how the defense treats a quarterback outside the pocket. */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import type { CareerSave } from "../../src/lib/career/contract";
import { askFor, newCareer, type Kit } from "../../src/lib/career/core";
import { engine } from "../../src/lib/career/nfl/engine";
import { autoDown } from "../../src/lib/career/nfl/engine/auto";
import type { CareerDown } from "../../src/lib/career/nfl/engine/down";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { world } from "../../src/lib/career/nfl/world";
const k = { engine: engine!, world: world!, scenes: [] } as unknown as Kit;
const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111" }, beard: { style: "none", color: "#111" }, shape: {}, tattoos: {} };
const T = engine!.tables.QB!;
/** Rolls to a side, then heads for grass: straight at the biggest gap. */
function takeOff(d: CareerDown, side: 1 | -1) {
  const s = d.sim as any;
  for (let i = 0; i < 60 * 40 && !s.result; i++) {
    if (s.phase === "pre") s.snap();
    else if (s.phase === "live") s.moveQb(side, s.t < 0.9 ? -0.15 : 0.75);
    else if (s.phase === "run") {
      const q = s.carrier() ?? s.qb;
      let best = [0, 1]; let top = -1e9;
      for (let a = -70; a <= 70; a += 14) {
        const [x, y] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
        const px = q.x + x * 5; const py = q.y + y * 5;
        if (px < 2 || px > 51) continue;
        const near = Math.min(...s.ents.filter((e: any) => e.side === "d" && e.stun <= 0).map((e: any) => Math.hypot(e.x - px, e.y - py)));
        const v = Math.min(near, 6) + y * 3;
        if (v > top) [top, best] = [v, [x, y]];
      }
      s.steerDir(best[0], best[1]);
    }
    d.step();
  }
  return d.report();
}
const pro = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const { newSave, rosterOf } = await import("../../src/lib/rebuild/season");
const lg = newSave(pro, 6, 0, 3);
void takeOff;
/** A thumb that finds the gap, on top of the computer's own moves. */
function smart(s: any) {
  const q = s.carrier(); if (!q || s.ball.held !== q.id) return;
  let best = [0, 1]; let top = -1e9;
  for (let a = -70; a <= 70; a += 14) { const [x, y] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)]; const px = q.x + x * 4; const py = q.y + y * 4; if (px < 2 || px > 51) continue; const near = Math.min(...s.ents.filter((e: any) => e.side === "d" && e.stun <= 0 && !e.blk).map((e: any) => Math.hypot(e.x - px, e.y - py))); const v = Math.min(near, 6) + y * 3; if (v > top) [top, best] = [v, [x, y]]; }
  s.steerDir(best[0], best[1]);
}
for (const [name, age] of [["high school", 0], ["pros", 25]] as const) {
  const ys: number[] = []; let td = 0, games = 0; const pts = [0, 0];
  for (let seed = 1; seed <= 12; seed++) {
    let sv = newCareer(k, "nfl", 0, { first: "T", last: "P", num: "7", town: "Town", origin: "bluechip", build: T.starters[0]!.build, look, gear: {} } as never, 2023, seed * 7, 0);
    const id = k.world.now(sv.world, sv.player).todos.find((t) => t.kind === "game")?.id ?? `g:2023:hs:1`; let over = {};
    if (age) { sv = { ...sv, player: { ...sv.player, age, now: T.start(T.starters[0]!.build, age) } }; const side = (t: number) => ({ name: lg.teams[t]!.nick, ab: lg.teams[t]!.ab, c: "#111111", c2: "#eeeeee", ovr: 80, roster: rosterOf(lg, t) }); over = { level: "pro", us: side(seed), them: side(seed + 12) }; }
    const s = new CareerSession({ ...askFor(k, sv, id, "full"), ...over }); const r = makeRng(s.ask.seed + 99); let n = 0;
    for (let b = s.next(); b && n < 400; b = s.next(), n++) { const run = b.down.sim.o.play.kind !== "pass"; const hold = process.argv[2]; if (hold && run) { const st = b.down.step.bind(b.down); const q = b.down.sim; b.down.step = () => { if (q.phase === "run") (hold === "smart" ? smart(q as any) : q.steerDir(hold === "up" ? 0 : 0.7, 0.8)); st(); }; } const rep = autoDown(b.down, 0.7, r); const res = b.down.sim.result as any; if (run && res) { ys.push(res.yards ?? 0); if (res.kind === "td" || res.td) td++; } s.done(rep); }
    const o = s.result(); pts[0] += o.score[0]; pts[1] += o.score[1]; games++;
  }
  ys.sort((a, b) => a - b); const pc = (f: (y: number) => boolean) => Math.round((ys.filter(f).length / ys.length) * 100);
  console.log(`${name}: ${ys.length} handoffs in ${games} games, ${(ys.reduce((a, b) => a + b, 0) / ys.length).toFixed(1)} a carry, middle ${ys[ys.length >> 1]}, stuffed (0 or less) ${pc((y) => y <= 0)}%, 10+ ${pc((y) => y >= 10)}%, 20+ ${pc((y) => y >= 20)}%, long ${ys.at(-1)}, TD ${td} | score ${(pts[0] / games).toFixed(1)}-${(pts[1] / games).toFixed(1)}`);
}
