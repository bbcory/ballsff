// One crossover against a man who goes for it, step by step: is he in the way while he leans, and when is the lane open?   LEAN=15 ... bun scripts/gameday/lean-look.ts
import { LEANS, TRIAL } from "./ahead";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
const at = "ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" "), man = (t: string, k: number): any => ({ id: `${t}${k}`, n: `${t}${k}`, j: String(k), p: ["PG", "SG", "SF", "PF", "C"][k % 5], ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries(at.map((x) => [x, 78])), td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } });
for (let seed = 1; seed <= 12; seed++) {
  const s: any = new HoopSim({ seed, off: [], teams: [Array.from({ length: 10 }, (_, k) => man("h", k)), Array.from({ length: 10 }, (_, k) => man("a", k))], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, stunts: true } } as any);
  for (let i = 0; i < 90; i++) s.step(); const me = s.ents[s.ctrl[0]], d = s.ents[me.man]; if (me.side !== 0) continue;
  s.ents.forEach((e: any, i: number) => { if (e === me) [e.x, e.y] = [25, 29.25]; else if (e === d) [e.x, e.y] = [25, 26]; else [e.x, e.y] = [i % 2 ? 2 : 48, 12 + i * 3]; e.vx = e.vy = 0; e.stun = e.jump = 0; e.act = "idle"; }); Object.assign(s.ball, { state: "held", holder: me.i }); s.ctrl[0] = me.i; me.cd = me.mv = 0;
  s.stick(0, 0.9, -0.3); s.dribble(0, "cross", 1); let line = ""; for (let i = 0; i <= 45; i++) { if (i > 8) { const l = Math.hypot(25 - me.x, 5.25 - me.y); s.stick(0, (25 - me.x) / l, (5.25 - me.y) / l); } if (i % 6 === 0) line += ` ${i}:${(d.x - me.x).toFixed(1)},${(me.y - d.y).toFixed(1)}/${d.stun}${d.__due ? "L" : ""}`; s.step(); }
  if (d.__see?.out) console.log(`${TRIAL.slice(-8)} seed ${seed}${line}`);
}
void LEANS;
