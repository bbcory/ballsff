/** `read`, person against person: every question a defender is asked, and what the game took his answer as. bun scripts/gameday/read-count.ts (under 15 seconds) */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb, type DefStyle, type OffStyle } from "../../src/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
const KIND: Record<string, [OffStyle, DefStyle]> = { good: ["sharp", "sharp"], agreed: ["slower", "ordinary"] };
const DRIVE = ["burst", "inout", "spin"]; const HAND = ["cross", "between", "behind"]; const N = 8;
for (const steers of [false, true]) {
  const C = [0, 1].map(() => ({} as Record<string, number>));
  for (let g = 0; g < N; g++) {
    const sim = new HoopSim({ seed: g + 77, off: [], teams: [ros(g), ros(g)] as any, mode: "game", quarter: 4, human: [true, true], arcade: { read: true, soft: 2 } });
    const seat = g & 1; // the team the good one plays
    const P = [0, 1].map((t) => { const [o, d] = KIND[t === seat ? "good" : "agreed"]!; const w = new WholeThumb(sim, t as 0 | 1, makeRng(g * 9 + t), o, d); w.steers = steers; return w; });
    let was: any = null; let seen = 0;
    while (sim.phase !== "final") {
      P.forEach((p) => p.press());
      const held = sim.ball.state === "held" ? sim.ents[sim.ball.holder] : null;
      if (held && sim.phase === "live" && held.side === 0) { const d = sim.ents[held.man]!; if (Math.hypot(d.x - held.x, d.y - held.y) < 5.5) { const c = C[held.team === seat ? 0 : 1]!; c["steps close"] = (c["steps close"] ?? 0) + 1; } }
      const before = was;
      sim.step();
      const t = sim.arc!.tell?.k === "move" ? sim.arc!.tell : null;
      const ev = sim.events.slice(seen); seen = sim.events.length;
      const add = (team: number, k: string) => { const c = C[team === seat ? 0 : 1]!; c[k] = (c[k] ?? 0) + 1; };
      for (const e of ev) if (e.k === "move") add(sim.ents[e.e]!.team, "starts a move");
      if (before && before.tell !== t) {
        const kind = DRIVE.includes(before.tell.move) ? "feet" : HAND.includes(before.tell.move) ? "hands" : "stay";
        const got = ev.some((e) => e.k === "steal" || e.k === "tip"); const wall = ev.some((e) => e.k === "wall");
        const turned = t && t.turned && t.e === before.tell.e;
        const end = turned ? "turned into another" : got || wall ? "right" : before.tell.said ?? (before.tell.t < before.tell.T - 1 ? "cut short (pass, shot, too far)" : "no answer");
        add(before.d, turned ? "asked, then turned" : `${kind}: ${end}`);
      }
      was = t ? { tell: t, d: sim.ents[sim.ents[t.e]!.man]?.team ?? -1 } : null;
    }
  }
  C.forEach((c, i) => console.log(`${i ? "agreed" : "good"} defends, ${steers ? "both steer" : "feet left to the game"}, a game: ` + Object.entries(c).filter(([k]) => !/^(starts|steps)/.test(k)).sort().map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(" · ") + ` || attacking: moves ${((c["starts a move"] ?? 0) / N).toFixed(0)}, one per ${((c["steps close"] ?? 0) / Math.max(1, c["starts a move"] ?? 0) / 60).toFixed(1)}s close to his man`));
}
