/** How often the big plays come up, and which work.   bun scripts/gameday/plays.ts [games] [solo|cpu|two] ; OLD=1 without them */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const [N = "8", who = "solo"] = process.argv.slice(2);
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
const c: [Record<string, number>, Record<string, number>] = [{}, {}];
const G = Number(N);
for (let g = 0; g < G; g++) {
  const human: [boolean, boolean] = who === "solo" ? [true, false] : who === "two" ? [true, true] : [false, false];
  const sim = new HoopSim({ seed: 900 + g, off: [], teams: [ros((g * 5) % 30), ros((g * 5 + 7) % 30)] as any, mode: "game", quarter: 4, human, ease: who === "solo" ? 0.3 : 0, arcade: { flow: true, soft: 2, ...(process.env["OLD"] ? {} : { plays: true }), ...(process.env["STUNTS"] ? { stunts: true } : {}), ...(process.env["READ"] ? { read: true } : {}) } });
  const P = ([0, 1] as const).filter((t) => human[t]).map((t) => new WholeThumb(sim, t, makeRng(g * 7 + t + 1), "sharp", "sharp"));
  // (MOVES=0 or 3: how often the first person makes a dribble move, against how often a good player does.)
  if (process.env["MOVES"] && P[0]) P[0].moves = Number(process.env["MOVES"]);
  while (sim.phase !== "final") { for (const p of P) p.press(); sim.step(); }
  for (const e of sim.events as any[]) {
    const t = sim.ents[["down", "charge", "block"].includes(e.k) ? e.by : e.e]?.team; if (t === undefined) continue;
    const add = (k: string) => (c[t]![k] = (c[t]![k] ?? 0) + 1);
    if (e.k === "down") add(e.how); if (e.k === "charge") add("charge taken"); if (e.k === "block") add(`${e.chase ? "CHASE " : ""}${e.how ?? "block"}`); if (e.k === "make") { add("makes"); if (e.kind === "dunk") add("dunks"); if (e.over !== undefined) add("dunked on somebody"); if (e.oop) add(e.glass ? "off the glass, made" : "lob, made"); } if (e.k === "lob") add(`lob: ${e.how}`); if (e.k === "dive") add(e.ok ? "dive, got it" : "dive, missed"); if (e.k === "chase") add("chase-down coming"); if (e.k === "glass") add("off the glass, tried"); if (e.k === "up" && e.how === "chase") add(e.early ? "chase, too early" : "chase, on time");
  }
  for (const t of [0, 1] as const) c[t]["trips"] = (c[t]["trips"] ?? 0) + sim.trips / 2;
  c[0]["points"] = (c[0]["points"] ?? 0) + sim.score[0]; c[1]["points"] = (c[1]["points"] ?? 0) + sim.score[1];
}
c.forEach((x, t) => console.log(`${who === "cpu" || (t === 1 && who === "solo") ? "computer" : "person  "}  ` + Object.entries(x).sort().map(([k, v]) => `${k} ${(v / G).toFixed(1)}`).join(" · ")));
