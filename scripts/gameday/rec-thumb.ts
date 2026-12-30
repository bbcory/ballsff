// A receiver's scripted thumb that uses his takeover's own move, for counts only (takeover-rec.ts). Without one lit it is thumbs.ts, and it plays before and now the same way.
import type { Rng } from "@/lib/games/rng";
import type { CareerDown } from "@/lib/career/nfl/engine/down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
export function recThumb(d: CareerDown, skill: number, rng: Rng, which: string, sum: Record<string, number>) {
  const sim = d.sim as any, me = d.me as any, add = (k: string) => (sum[k] = (sum[k] ?? 0) + 1);
  const lit = !!d.s.take || !!(d.s as any).lit;
  let faked = -9;
  // Catch and Go: every ball is caught on the run.
  if (sim.o.take?.what === "go") { const grab = sim.grab.bind(sim); sim.grab = () => grab(2); }
  // Make Them Miss: whatever he would have done at a tackler, he spins.
  if (sim.o.take?.what === "spin") for (const k of ["juke", "truck", "hurdle"]) sim[k] = () => sim.spin();
  const step = d.step.bind(d);
  (d as any).step = () => {
    if (lit && which === "double" && sim.phase === "live" && !sim.blocking && sim.t - faked > 2.2) {
      const nb = sim.nextBreak(), man = sim.ents.find((x: any) => x.side === "d" && x.man === me.id);
      // A good one fakes a beat before his break, with his man near; the poor one now and then, whenever.
      if (nb && man && Math.hypot(man.x - me.x, man.y - me.y) < 4.5 && nb.eta > 0.5 && nb.eta < 0.95 && rng.next() < 0.04 + skill * 0.12) {
        const [sx, sy] = sim.stem;
        sim.moveMe(sx, sy);
        if (sim.cut()) (faked = sim.t), add("fakes");
      }
    }
    if (sim.t - faked < 0.22 && sim.t >= faked) sim.moveMe(...(sim.stem as [number, number]));
    step();
    for (const e of [...sim.events, ...(sim.pressed ?? [])] as string[]) void e;
  };
  const say = sim.say.bind(sim);
  sim.say = (...e: string[]) => { for (const x of e) (x.startsWith(`lean:${me.id}`) && add("bit")), (x.startsWith("take:double") && add("paid")), x === "take:spin" && add("fakes"), x === "take:spin:none" && add("bit"), x === "take:spin:won" && add("paid"), (/^take:(gap|loose|chains|grip|vise|house|flat)/.test(x) || (which === "haul" && x.startsWith("drag:")) || x === "take:go" || x === "take:sideline" || x === "take:backline" || x === "take:magnet" || x === "take:jump" || x === "take:above") && add("paid"); say(...e); };
  return thumbDown(d, skill, rng);
}
