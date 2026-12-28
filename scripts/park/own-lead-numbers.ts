// The joined phone's own man drawn ahead (src/lib/park/net/own-lead.ts), measured on two pretend phones.
//   bun scripts/park/own-lead-numbers.ts [games of the Lot=50] [downs games of two on two=20]
// "ahead" is how far he is drawn from where the game has him; "true to himself" is how far that drawing was from where the game
// put him once it had heard the thumb; "jump" is a move in one picture that his own speed does not explain.
import { OwnLead } from "@/lib/park/net/own-lead";
import { aheadAir, type AirCopy } from "@/lib/park/net/own-lead-games";
import { playTwo } from "./one-two";
import { playMates } from "./two-mates";

const [lots = "50", mates = "20"] = process.argv.slice(2);
const pct = (a: number[], q: number) => (a.length ? a.sort((x, y) => x - y)[Math.floor((a.length - 1) * q)]! : 0);
const ft = (yd: number) => (yd * 3).toFixed(1);
for (const [ms, lost] of [[30, 0.02], [80, 0.02], [150, 0.02], [250, 0.05]] as const) {
  for (const which of ["lot", "mates"] as const) {
    const ahead: number[] = [], after: number[] = [], jump: number[] = [], plain: number[] = [], lag: number[] = [];
    const pulls: number[] = [];
    let backs = 0, running = 0;
    let wasMuch = 0, pulling = false;
    let plays = 0, live = 0, lead = new OwnLead(), key = -99;
    let last: { x: number; y: number; t: number } | null = null, was: { x: number; y: number; t: number } | null = null;
    let due: { at: number; x: number; y: number }[] = [];
    const each = (phones: { sim: unknown }[], now: number) => {
      const sim = phones[1]!.sim as AirCopy | null, t = now / 1000;
      if (!sim || sim.part !== "copy" || sim.phase !== "live" || sim.end) return void ((last = was = null), (due = []));
      if (sim.key !== key) (key = sim.key), plays++, lead.reset(), (last = was = null), (due = []);
      const truth = { x: sim.me.x, y: sim.me.y };
      const put = aheadAir(lead, sim, t, 1 / 60);
      if (!put) return;
      const d = { x: sim.me.x, y: sim.me.y, vx: sim.me.vx, vy: sim.me.vy };
      put();
      live++;
      const off = Math.hypot(d.x - truth.x, d.y - truth.y);
      // (Pulled back: the game is about to decide something and he starts over to where it has him. How far that is, from there.)
      const much = (lead as unknown as { much: number }).much;
      if (much < wasMuch && !pulling) pulls.push(off / Math.max(0.05, much)), (pulling = true);
      if (much >= wasMuch) pulling = false;
      wasMuch = much;
      ahead.push(off);
      lag.push(lead.lag);
      // (Running, and drawn moving the other way: more than two inches in one picture.)
      const speed = Math.hypot(sim.me.vx, sim.me.vy);
      if (last && speed > 3) running++, (backs += ((d.x - last.x) * sim.me.vx + (d.y - last.y) * sim.me.vy) / speed < -0.056 ? 1 : 0);
      if (last) jump.push(Math.hypot(d.x - last.x - d.vx / 60, d.y - last.y - d.vy / 60));
      if (was) plain.push(Math.hypot(truth.x - was.x - sim.me.vx / 60, truth.y - was.y - sim.me.vy / 60));
      while (due.length && due[0]!.at <= t) {
        const p = due.shift()!;
        after.push(Math.hypot(p.x - truth.x, p.y - truth.y));
      }
      if (off > 0.05) due.push({ at: t + lead.lag, x: d.x, y: d.y });
      (last = { x: d.x, y: d.y, t }), (was = { ...truth, t });
    };
    const n = which === "lot" ? Number(lots) : Number(mates);
    for (let seed = 1; seed <= n; seed++) {
      lead = new OwnLead();
      key = -99;
      (which === "lot" ? playTwo : playMates)({ seed, ms, lost, each: each as never });
    }
    console.log(
      `${which.padEnd(5)} ${String(ms).padStart(3)} ms ${lost * 100}%: ${plays} plays | line timed ${(pct(lag, 0.5) * 1000).toFixed(0)} ms | ahead ${ft(pct(ahead, 0.5))} ft (95%: ${ft(pct(ahead, 0.95))}) | true to himself ${ft(pct(after, 0.5))} ft (95%: ${ft(pct(after, 0.95))}) | pulled back ${(pulls.length / Math.max(1, plays)).toFixed(1)} times a play, ${ft(pct(pulls, 0.5))} ft (95%: ${ft(pct(pulls, 0.95))}) | slid backwards in ${((100 * backs) / Math.max(1, running)).toFixed(1)}% of running pictures | jumps over 1 ft: ${jump.filter((j) => j > 1 / 3).length} of ${jump.length} pictures, biggest ${ft(Math.max(0, ...jump))} ft (the game's own picture without it: ${plain.filter((j) => j > 1 / 3).length}, biggest ${ft(Math.max(0, ...plain))} ft)`,
    );
  }
}
