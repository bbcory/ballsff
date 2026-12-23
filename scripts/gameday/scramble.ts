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
function game(sv: CareerSave, id: string, run: boolean, over: object = {}) {
  const s = new CareerSession({ ...askFor(k, sv, id, "full"), ...over });
  const r = makeRng(s.ask.seed + 99);
  let n = 0;
  for (let b = s.next(); b && n < 400; b = s.next(), n++) s.done(run && b.down.sim.o.play.kind === "pass" ? takeOff(b.down, r.next() < 0.5 ? 1 : -1) : autoDown(b.down, 0.7, r));
  const out = s.result();
  return { ...out.stats, sc: out.score, g: out.grade } as Record<string, number> & { sc: [number, number] };
}
const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);
const pro = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const { newSave, rosterOf } = await import("../../src/lib/rebuild/season");
const lg = newSave(pro, 6, 0, 3);
for (const [name, build, age] of [["scrambler", 4, 0], ["pocket", 0, 0], ["scrambler in the pros", 4, 25]] as const) {
  const b = T.starters.find((x) => (build ? /scram|dual/i.test(x.name) : true)) ?? T.starters[0]!;
  for (const run of [true, false]) {
    const rows = [];
    for (let seed = 1; seed <= 8; seed++) {
      let sv = newCareer(k, "nfl", 0, { first: "T", last: "P", num: "7", town: "Town", origin: "bluechip", build: b.build, look, gear: {} } as never, 2023, seed * 7, 0);
      const id = k.world.now(sv.world, sv.player).todos.find((t) => t.kind === "game")?.id ?? `g:2023:hs:1`;
      let over = {};
      if (age) {
        sv = { ...sv, player: { ...sv.player, age, now: T.start(b.build, age) } };
        const side = (t: number) => ({ name: lg.teams[t]!.nick, ab: lg.teams[t]!.ab, c: "#111111", c2: "#eeeeee", ovr: 80, roster: rosterOf(lg, t) });
        over = { level: "pro", us: side(seed), them: side(seed + 12) };
      }
      rows.push(game(sv, id, run, over));
    }
    const g = (x: string) => rows.map((r) => r[x] ?? 0);
    console.log(`${name.padEnd(22)} ${run ? "TAKES OFF" : "passes   "} | rush ${avg(g("car"))} for ${avg(g("ryd"))} (${(g("ryd").reduce((a, c) => a + c, 0) / Math.max(1, g("car").reduce((a, c) => a + c, 0))).toFixed(1)} each), ${avg(g("rtd"))} TD | pass ${avg(g("cmp"))}/${avg(g("att"))} for ${avg(g("pyd"))}, ${avg(g("ptd"))} TD ${avg(g("int"))} INT, sacked ${avg(g("sck"))} | score ${avg(rows.map((r) => r.sc[0]))}-${avg(rows.map((r) => r.sc[1]))} | grade ${avg(g("g"))}`);
  }
}
