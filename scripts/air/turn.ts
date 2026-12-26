/** On his feet and the ball settled for him: does his thumb still count. Turned off a quarter second before it, off at the last moment, let go, kept.   bun scripts/air/turn.ts */
import { AirPractice, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { makeRng } from "../../src/lib/games/rng";
import { L, play } from "./feel";
for (const [name, at, how] of [["kept", 0.25, "keep"], ["let go", 0.25, "off"], ["turned 40 degrees", 0.25, 40], ["turned 90 degrees", 0.25, 90], ["turned round", 0.25, 180], ["turned round, 0.08 s before", 0.08, 180]] as const) {
  const c: Record<string, number> = {}, step: number[] = []; let anew = 0, told = 0;
  for (let i = 0; i < 100; i++) {
    const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: 25, rng: makeRng(i + 1) }, "alone", (["chest", "shoulder"] as Throw[])[i % 2]!, i % 2 ? 1 : -1), m = s.me;
    s.snap();
    let stick: [number, number] = [0, 1], turned = false; const ns = new Set<number>(); let x = m.x, y = m.y, v = 0;
    for (let k = 0; k < 500 && !s.end; k++) {
      const b = s.free.ball;
      if (m.contact) ns.add(m.contact.n);
      if (b && !turned) { const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 - m.y, d = Math.hypot(dx, dy), q = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); stick = d < 0.12 ? stick : [(dx / d) * q, (dy / d) * q]; }
      if (!turned && m.contact && m.contact.t - s.free.t <= at && how !== "keep") { turned = true; const h = typeof how === "number" ? Math.atan2(m.vx, m.vy) + (how * Math.PI) / 180 : 0; stick = how === "off" ? [0, 0] : [Math.sin(h), Math.cos(h)]; }
      s.run(...stick);
      s.step();
      const w = Math.hypot(m.x - x, m.y - y); if (k > 5) step.push(Math.abs(w - v)); [x, y, v] = [m.x, m.y, w];
    }
    if (ns.size > 1) anew++;
    if (m.contact?.ends === "short") told++;
    c[s.end?.kind ?? "-"] = (c[s.end?.kind ?? "-"] ?? 0) + 1;
  }
  console.log(name.padEnd(28), JSON.stringify(c), `settled anew ${anew} of 100, told as short ${told}; his step changes at most ${Math.max(...step).toFixed(3)} yd from one picture to the next`);
}
