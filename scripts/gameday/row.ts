// ONE ON ONE: how often each man is beaten, and how long a row is.   bun scripts/gameday/row.ts <average|good|masher> <games> [from] [to]
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup, riseOf } from "@/lib/park/game/one";
import { testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
const [kind = "good", N = "50", a = "1", b = "8"] = process.argv.slice(2);
for (let m = Number(a); m <= Number(b); m++) { let [won, us, them, min, dead, all, have, d, l, j, two, stuck, long] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; const len: number[] = [];
  for (let s0 = 1; s0 <= Number(N); s0++) { const g = new ParkGame(oneSetup(testSquad()[0]!, m, s0 * 13)), t = new ParkThumb(g, makeRng(s0 + 1), kind as "good"), s: any = g.sim; let at = 0, i = 0, w = 0; for (; i < 60 * 60 * 6 && !g.over; i++) { t.press(); g.step(); const x = g.checking || s.park.run || s.phase !== "live"; all++; if (x) dead++; w = x ? w + 1 : 0; long = Math.max(long, w); if (!x && g.has(0)) have++; for (; at < s.events.length; at++) { const e = s.events[at]; if (e.k === "make") { if (e.kind === "dunk") d++; else if (e.kind === "layup") l++; else j++; if (e.pts === 2) two++; } } } if (!g.over) stuck++; if (g.winner === 0) won++; us += s.score[0]; them += s.score[1]; min += i / 3600; len.push(i / 60); }
  const n = Number(N), mk = Math.max(1, d + l + j), pc = (x: number, y: number) => Math.round((100 * x) / Math.max(1, y)); len.sort((x, y) => x - y); console.log(`ROW ${kind} ${m} ${oneMan(m).player.n.padEnd(7)} +${riseOf(m)}: won ${pc(won, n)} ±${Math.round(196 * Math.sqrt((won / n) * (1 - won / n) / n))}  ${(us / n).toFixed(1)}-${(them / n).toFixed(1)}  ${(min / n).toFixed(1)} min (longest ${(len.at(-1)! / 60).toFixed(1)})  ball ${pc(have, all)}% dead ${pc(dead, all)}% longest wait ${(long / 60).toFixed(1)}s  dunk ${pc(d, mk)} lay ${pc(l, mk)} jump ${pc(j, mk)} two ${pc(two, mk)}  stuck ${stuck}`); }
