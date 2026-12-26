// ONE ON ONE: how often each man is beaten, and how long a row is.   bun scripts/gameday/row.ts <average|good|masher> <games> [from] [to]
import { makeRng } from "@/lib/games/rng";
import { CT } from "@/lib/rebuild/nba/play/court";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup, riseOf } from "@/lib/park/game/one";
import { testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
// KNOW=1: a thumb that has found out what he always does and uses it (which side he goes to, or leaves; whether he shoots or drives).
const KNOW = process.env["KNOW"] === "1";
function know(g: ParkGame, k: string) {
  const s = g.sim, h = s.handler(), me = g.manOf(0);
  if (!h || !me || g.checking || s.phase !== "live" || !g.cleared) return;
  const r = Math.hypot(CT.rimX - h.x, CT.rimY - h.y) || 1, ux = (CT.rimX - h.x) / r, uy = (CT.rimY - h.y) / r, a = -uy >= 0 ? 1 : -1;
  if (h !== me && h.act === "idle") {
    const side = k === "left" ? -1 : k === "right" ? 1 : 0, gap = k === "shoots" || k === "quick" || k === "waits" || (k === "pulls" && r < 18) ? 2.2 : k === "rim" ? (r > 16 ? 8 : 0) : side ? 3.2 : 0;
    if (!gap) return;
    const x = h.x + ux * gap + -uy * a * side * 2.6 - me.x, y = h.y + uy * gap + ux * a * side * 2.6 - me.y, l = Math.hypot(x, y);
    s.stick(0, l > 0.7 ? x / l : 0, l > 0.7 ? y / l : 0);
  } else if (h === me && me.act === "idle" && r > 8 && (k === "shadesLeft" || k === "shadesRight")) {
    const o = k === "shadesLeft" ? 1 : -1;
    s.stick(0, ux * 0.8 - uy * a * o * 0.6, uy * 0.8 + ux * a * o * 0.6);
  }
}
const [kind = "good", N = "50", a = "1", b = "8"] = process.argv.slice(2);
for (let m = Number(a); m <= Number(b); m++) { let [won, us, them, min, dead, all, have, d, l, j, two, stuck, long] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; const len: number[] = [];
  for (let s0 = 1; s0 <= Number(N); s0++) { const g = new ParkGame(oneSetup(testSquad()[0]!, m, s0 * 13)), t = new ParkThumb(g, makeRng(s0 + 1), kind as "good"), s: any = g.sim; let at = 0, i = 0, w = 0; for (; i < 60 * 60 * 8 && !g.over; i++) { t.press(); if (KNOW) know(g, oneMan(m).habit); g.step(); const x = g.checking || s.park.run || s.phase !== "live"; all++; if (x) dead++; w = x ? w + 1 : 0; long = Math.max(long, w); if (!x && g.has(0)) have++; for (; at < s.events.length; at++) { const e = s.events[at]; if (e.k === "make") { if (e.kind === "dunk") d++; else if (e.kind === "layup") l++; else j++; if (e.pts === 2) two++; } } } if (!g.over) stuck++; if (g.winner === 0) won++; us += s.score[0]; them += s.score[1]; min += i / 3600; len.push(i / 60); }
  const n = Number(N), mk = Math.max(1, d + l + j), pc = (x: number, y: number) => Math.round((100 * x) / Math.max(1, y)); len.sort((x, y) => x - y); console.log(`ROW ${KNOW ? "knows " : ""}${kind} ${String(m).padStart(2)} ${oneMan(m).player.n.padEnd(7)} +${riseOf(m)} ${oneMan(m).habit}: won ${pc(won, n)} ±${Math.round(196 * Math.sqrt((won / n) * (1 - won / n) / n))}  ${(us / n).toFixed(1)}-${(them / n).toFixed(1)}  ${(min / n).toFixed(1)} min (longest ${(len.at(-1)! / 60).toFixed(1)})  ball ${pc(have, all)}% dead ${pc(dead, all)}% longest wait ${(long / 60).toFixed(1)}s  dunk ${pc(d, mk)} lay ${pc(l, mk)} jump ${pc(j, mk)} two ${pc(two, mk)}  stuck ${stuck}`); }
