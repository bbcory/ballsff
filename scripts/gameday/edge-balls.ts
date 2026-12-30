// Where the balls to a career's receiver come down, and how often he has them: bun scripts/gameday/edge-balls.ts <games> [take id lit]
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { recThumb } from "./rec-thumb";
import { recAsk } from "../film/rec-ask";
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), T: any[] = [], G = Number(process.argv[2] ?? 60), id = process.argv[3];
for (let g = 1; g <= G; g++) {
  const s = new CareerSession(recAsk(pack, "WR", g, id ?? "main.hands"), { rotate: true }) as any, rng = makeRng(g);
  s.arcade = [0, 0];
  for (let b = s.next(), k = 0; b && k < 70; b = s.next(), k++) {
    if (id) { s.heat = 1; s.hotLeft = 0; if (s.takeOver()) b = s.beat; }
    const d = b.down, sim = d.sim, arrive = sim.arrive.bind(sim);
    sim.arrive = () => {
      const a = sim.ball.air;
      if (a?.to === "me-1") {
        const near = sim.ents.filter((e: any) => e.side === "d" && e.stun <= 0).map((e: any) => Math.hypot(e.x - a.x1, e.y - a.y1)).sort((x: number, y: number) => x - y);
        T.push({ off: Math.hypot(d.me.x - a.x1, d.me.y - a.y1), n1: near[0], n2: near[1], x: Math.min(a.x1, 40 - a.x1), kind: sim.grabKind, sim, v: Math.hypot(d.me.vx, d.me.vy), y: a.y1 });
      }
      arrive();
      if (a?.to === "me-1" && T.length) T[T.length - 1].got = sim.ball.held === "me-1";
    };
    s.done(recThumb(d, 0.9, rng, "x", {}));
  }
}
const row = (n: string, f: (t: any) => boolean) => { const A = T.filter(f), G2 = A.filter((t) => t.got); console.log(n.padEnd(30), `${((100 * A.length) / T.length).toFixed(1)}% of ${T.length} | caught ${((100 * G2.length) / Math.max(1, A.length)).toFixed(0)} | after it ${(G2.reduce((a, t) => a + (t.sim.result.yards - t.y), 0) / Math.max(1, G2.length)).toFixed(1)} yards`); };
row("all", () => true); row("nobody within 1.9", (t) => t.n1 > 1.9); row("one within 1.9", (t) => t.n1 <= 1.9 && t.n2 > 3); row("one, a second within 3", (t) => t.n1 <= 1.9 && t.n2 <= 3);
row("off 1 to 2", (t) => t.off >= 1 && t.off < 2); row("off 2 to 3.4", (t) => t.off >= 2 && t.off < 3.4);
row("by the line, inside", (t) => t.x >= 0 && t.x < 4); row("4 to 7.5 from it", (t) => t.x >= 4 && t.x < 7.5); row("7.5 to 12", (t) => t.x >= 7.5 && t.x < 12); row("near it, a man there", (t) => t.x > -1.8 && t.x < 7.5 && t.n1 <= 1.9); row("just over it", (t) => t.x < 0 && t.x > -1.3); row("farther out", (t) => t.x <= -1.3); row("RUN pressed", (t) => t.kind === 2); row("GO UP pressed", (t) => t.kind === 1); row("GO UP, one there", (t) => t.kind === 1 && t.n1 <= 1.9 && t.n2 > 3); row("two within 4.5, GO UP", (t) => t.kind === 1 && t.n2 <= 4.5); row("GO UP, two there", (t) => t.kind === 1 && t.n1 <= 1.9 && t.n2 <= 3);
