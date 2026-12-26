// Who gets the ball off the rim, over many games: the attack's share, the person's side, points; and how often it went to a man with no hand near it while another had one there.
//   bun scripts/gameday/boards.ts <flow|career|stop> <first seed> <last>      OLD=1: anybody within reach of the draw, as it was
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { ARC } from "@/lib/rebuild/nba/play/arcade";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
(ARC as any).grab = process.env["OLD"] ? [99, 99] : process.env["GRAB"] ? process.env["GRAB"].split(",").map(Number) : ARC.grab;
if (process.env["OLD"]) (ARC as any).inside = 14; else if (process.env["IN"]) (ARC as any).inside = Number(process.env["IN"]);
const [mode = "flow", a = "1", b = "20"] = process.argv.slice(2), P5 = ["PG", "SG", "SF", "PF", "C"];
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const ros = (t: number) => pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((p: any, q: any) => q.mpg - p.mpg).slice(0, 10).sort((p: any, q: any) => P5.indexOf(p.p) - P5.indexOf(q.p)).map(toPlayer);
let [n, off, ours, odd, trips, his] = [0, 0, 0, 0, 0, 0]; const pts = [0, 0];
for (let seed = Number(a); seed <= Number(b); seed++) {
  const us: any[] = ros(seed % 30); if (mode === "career") us[4] = { ...us[4], id: "me", cx: { f: { ...fineOf(us[4]) }, feel: true } };
  const s: any = new HoopSim({ seed, off: [], teams: [us, ros((seed + 11) % 30)], mode: "game", quarter: 4, human: [true, false], ease: 0.3, arcade: mode === "stop" ? {} : { flow: true, plays: true, stunts: true, ...(mode === "career" ? { clock: 2 } : {}) }, ...(mode === "career" ? { career: { team: 0, id: "me", chem: 60, trust: 60, level: "pro" } } : {}) } as any);
  const t = new WholeThumb(s, 0, makeRng(seed + 1), "ordinary", "ordinary"); let seen = 0;
  while (s.phase !== "final") {
    const was = s.ents.map((e: any) => [e.x, e.y, e.z, e.side]), ball = { x: s.ball.x, y: s.ball.y, z: s.ball.z }; t.press(); s.step();
    for (; seen < s.events.length; seen++) { const e = s.events[seen]; if (e.k !== "reb") continue; n++; if (e.off) off++; if (s.ents[e.e].team === 0) ours++; if (s.ents[e.e].pl.id === "me") his++;
      const far = (i: number) => Math.hypot(Math.hypot(was[i][0] - ball.x, was[i][1] - ball.y), Math.max(0, ball.z - (s.ents[i].pl.ht / 12) * 1.3 - was[i][2])); const w = far(e.e), other = Math.min(...s.ents.filter((x: any) => x.team !== s.ents[e.e].team).map((x: any) => far(x.i))); if (w > other + 1.5) odd++; }
  }
  trips += s.trips; pts[0] += s.score[0]; pts[1] += s.score[1];
}
const N = Number(b) - Number(a) + 1, p = (v: number) => `${((100 * v) / n).toFixed(1)}%`;
console.log(`${mode}${process.env["OLD"] ? " before" : " now"}: ${(n / N).toFixed(1)} boards a game, attack ${p(off)}, the person's side ${p(ours)}${mode === "career" ? `, his own ${(his / N).toFixed(1)}` : ""} · to a man clearly further from it than somebody on the other side ${p(odd)} · ${(pts[0] / N).toFixed(1)}-${(pts[1] / N).toFixed(1)}`);
