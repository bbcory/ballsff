/** read, two good people: when a question ends without an answer, what had the defender done? bun scripts/gameday/read-why.ts [games] */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { cueFor } from "../../src/lib/rebuild/nba/play/arcade";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
const D = ["burst", "inout", "spin"], H = ["cross", "between", "behind"]; const W: Record<string, number> = {}; const add = (k: string) => (W[k] = (W[k] ?? 0) + 1);
for (let g = 0; g < Number(process.argv[2] ?? 8); g++) {
  const sim = new HoopSim({ seed: g + 200, off: [], teams: [ros(g % 30), ros(g % 30)] as any, mode: "game", quarter: 4, human: [true, true], arcade: { read: true, soft: 2, flow: true, plays: true, stunts: true } });
  const P = [0, 1].map((t) => new WholeThumb(sim, t as 0 | 1, makeRng(g * 9 + t), "sharp", "sharp")) as any[]; if (process.env["STEER"]) P.forEach((p) => (p.steers = true)); if (process.env["SILENT"]) P.forEach((p) => (p.silent = true));
  let was: any = null, seen = 0;
  while (sim.phase !== "final") {
    P.forEach((p) => p.press()); const off = sim.offTeam; const dt = P[off === 0 ? 1 : 0]!; const b4 = was; sim.step();
    const t = sim.arc!.tell?.k === "move" && sim.arc!.tell.beat !== undefined ? sim.arc!.tell : null; const ev = sim.events.slice(seen) as any[]; seen = sim.events.length;
    if (b4 && b4.tell !== t) {
      const x = b4.tell; const kind = D.includes(x.move) ? "drive" : H.includes(x.move) ? "cross" : "stay";
      const full = x.t >= x.T - 1; b4.reach ||= ev.find((e) => e.k === "reach");
      const end = t && t.e === x.e ? "turned into another move" : !full ? `cut at ${Math.floor(x.t / 8) * 8}+ by ${ev.filter((e) => ["pass", "gather", "steal", "tip", "wall", "flip", "down"].includes(e.k)).map((e) => e.k).join("+") || "?"}` : `${x.said ?? "unanswered"}${b4.reach ? ` (STEAL ${b4.reach.timed ? "on gold" : "off"}${b4.reach.ok ? " got" : ""})` : ""}${!x.said && !b4.reach ? (!b4.cue ? ", he was never asked (too far, or not his man)" : !b4.lit ? ", never lit gold for him" : b4.lean ? `, leaning ${b4.lean}` : b4.due ? ", his press was still coming" : ", hadn't noticed") : ""}`;
      add(`${kind}: ${end}`);
    }
    if (t) {
      const me = sim.ents[sim.ctrl[1]]!; const c = cueFor(sim, me); const same = was?.tell === t ? was : { tell: t };
      const l = dt.lean; const now = dt.now; const rc = ev.find((e) => e.k === "reach");
      was = { ...same, tell: t, cue: same.cue || !!c.ask, lit: same.lit || c.lit === 2, reach: same.reach ?? rc, due: !!dt.due, lean: l ? (now >= l.from ? "already" : `in ${Math.round((l.from - now) / 6) * 6} steps`) : same.lean && null };
    } else was = null;
  }
}
const tot: Record<string, number> = {}; for (const [k, n] of Object.entries(W)) { const a = k.split(":")[0]!; tot[a] = (tot[a] ?? 0) + n; }
for (const [k, n] of Object.entries(W).sort((a, b) => b[1] - a[1]).slice(0, 34)) console.log(`${String(n).padStart(5)} ${((100 * n) / tot[k.split(":")[0]!]!).toFixed(0).padStart(3)}%  ${k}`);
