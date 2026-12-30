// Finds downs worth filming: bun scripts/film/find-rec.ts <games> [take id] [WR|TE]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { recAsk, recStep } from "./rec-ask";
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), out: any[] = [];
for (let g = 1; g <= Number(process.argv[2] ?? 12); g++) {
  const s = new CareerSession(recAsk(pack, process.argv[4] ?? "WR", g, process.argv[3] ?? "hot.route"), { rotate: true }) as any; s.arcade = [0, 0];
  for (let b = s.next(), k = 0; b && k < 45; b = s.next(), k++) {
    s.heat = 1; s.hotLeft = 0; if (s.takeOver()) b = s.beat;
    const d = b.down, sim = d.sim, w: any = { faked: -9, bit: false, paid: false }, rng = makeRng(g * 100 + k), say = sim.say.bind(sim); let room = 0;
    sim.say = (...e: string[]) => { for (const x of e) { if (x.startsWith("lean:me-1")) w.bit = true; if (/^take:/.test(x) && !x.endsWith(":no")) (w.paid = true), (w.at = sim.t); } say(...e); };
    for (let i = 0; i < 2400 && !sim.result; i++) { if (sim.phase === "pre" && i > 5) sim.snap(); recStep(d, rng, w); d.step(); if (w.paid && sim.ball.air?.to === "me-1") { const m = sim.ents.find((x: any) => x.man === "me-1"); if (m) room = Math.max(room, Math.hypot(m.x - d.me.x, m.y - d.me.y)); } }
    const r = sim.result;
    if (w.paid && r?.kind === "pass" && r.target === "me-1" && r.yards >= (process.argv[3] ? 1 : 12)) out.push([g, k, sim.o.play.id, sim.o.look, r.yards, r.td, room.toFixed(1), (w.at ?? 0).toFixed(1), sim.t.toFixed(1)]);
    s.done(d.report());
  }
}
console.log(out.sort((a, b) => b[4] - a[4]).slice(0, 12).map((x) => x.join(" ")).join("\n"));
