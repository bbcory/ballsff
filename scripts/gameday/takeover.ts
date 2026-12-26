/**
 * Arcade career: what is a takeover worth while it is on? The same man and games, never on and always on.
 *   bun scripts/gameday/takeover.ts <fin|sht|ply|def|reb> [games] [sig id]
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { hotOf } from "../../src/lib/career/nba/engine/slices";
import { STRETCH_CLOCK } from "../../src/lib/rebuild/nba/play/arcade";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { fineOf } from "../../src/lib/rebuild/nba/play/career";
import { HoopSim, toPlayer, type PPlayer } from "../../src/lib/rebuild/nba/play/sim";
const [kind = "fin", N = "16", id0] = process.argv.slice(2);
const POS: Record<string, string> = { fin: "SF", sht: "SG", ply: "PG", def: "SG", reb: "C" }; const SIG: Record<string, string> = { fin: "sig.downhill", sht: "sig.zone", ply: "sig.maestro", def: "sig.lockin", reb: "sig.glass" };
const sig = id0 ?? SIG[kind]!;
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number): PPlayer[] => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
function run(on: boolean) {
  const S: Record<string, number> = {}; const add = (k: string, x = 1) => (S[k] = (S[k] ?? 0) + x);
  for (let g = 0; g < Number(N); g++) {
    const us = ros((g * 5) % 30); const at = O.indexOf(POS[kind]!); const him = us[at]!; const hot = hotOf(sig, 3);
    us[at] = { ...him, id: "me", cx: { f: { ...fineOf(him) }, feel: true, kind, sig, b: { [sig]: 3 }, ...(hot ? { hot } : {}) } } as PPlayer;
    const sim = new HoopSim({ seed: 70 + g, off: [], teams: [us, ros((g * 5 + 11) % 30)] as any, mode: "game", quarter: 12, human: [true, false], ease: 0.3, start: { q: 2, left: 8 * 60, score: [20, 20], fouls: [0, 0], off: 0, pf: [[], []], energy: [[], []] } as any, arcade: { flow: true, plays: true, stunts: true, clock: STRETCH_CLOCK }, career: { team: 0, id: "me", chem: 60, trust: 60, level: "pro", tap: { heat: 0, left: 0 } } });
    const th = new WholeThumb(sim, 0, makeRng(g + 1), (process.env.OFF ?? (kind === "fin" ? "rim" : kind === "sht" ? "threes" : "sharp")) as any, "ordinary"); let seen = 0;
    while (sim.phase !== "final" && sim.me()) {
      if (on) sim.sigUntil = Number.MAX_SAFE_INTEGER; else sim.sigUntil = -1, (sim.sigHeat = 0);
      th.press(); sim.step(); const me = sim.me(); if (!me) break;
      for (; seen < sim.events.length; seen++) { const e = sim.events[seen]! as any; const mine = e.e === me.i, by = e.by === me.i;
        if (e.k === "trip") add(sim.offTeam === 0 ? "trips" : "their trips"); if (e.k === "make" && mine) add("his points", e.pts), add(e.kind === "dunk" ? "his dunks" : "his other makes"); if (e.k === "make" && !mine && sim.ents[e.e]?.team === 0 && sim.ents[e.e]!.from === me.i) add("made off his pass"); if (e.k === "down" && by) add(e.how === "ankles" ? "broken" : e.how === "stumble" ? "stumbles" : "posters"); if (e.k === "steal" && by) add("steals"); if (e.k === "block" && by) add("blocks"); if (e.k === "reb" && mine) add("rebounds"); }
    }
    add("pts", sim.score[0] - 20); add("theirs", sim.score[1] - 20);
  }
  return S;
}
const A = run(false), B = run(true); const per = (S: any, k: string, d: string) => (S[k] ?? 0) / (S[d] || 1);
console.log(`${kind} (${sig}) · his team ${per(A, "pts", "trips").toFixed(2)} → ${per(B, "pts", "trips").toFixed(2)} a trip · against ${per(A, "theirs", "their trips").toFixed(2)} → ${per(B, "theirs", "their trips").toFixed(2)} · three trips each way are worth ${(3 * (per(B, "pts", "trips") - per(A, "pts", "trips") - per(B, "theirs", "their trips") + per(A, "theirs", "their trips"))).toFixed(1)} points`);
console.log("   in ten trips each way: " + ["his points", "his dunks", "his other makes", "made off his pass", "posters", "broken", "stumbles", "steals", "blocks", "rebounds"].map((k) => `${k} ${(10 * per(A, k, "trips")).toFixed(1)} → ${(10 * per(B, k, "trips")).toFixed(1)}`).join(" · "));
