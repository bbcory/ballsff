// Park, the same three on both sides: what each thing his thumb does with the ball is worth, and how often there is anything to do.   bun scripts/gameday/thumb-where.ts <thumb> <games>
import { TRIAL } from "./ahead";
import { PEOPLE, Sees, Waits } from "./waits";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
const [thumb = "good", N = "200"] = process.argv.slice(2), KIND: any = { average: ["slower", "ordinary"], good: ["sharp", "sharp"], waits: ["sharp", "ordinary"], moves: ["moves", "sharp"], rim: ["rim", "sharp"], threes: ["threes", "sharp"] };
const T: Record<string, { n: number; p: number }> = {}; const add = (k: string, p: number, n = 1) => { const t = (T[k] ??= { n: 0, p: 0 }); t.n += n; t.p += p; };
let [ballSteps, trips, moves] = [0, 0, 0];
for (let seed = 1; seed <= Number(N); seed++) {
  const g = new ParkGame({ seed, squad: testSquad(), seats: [seed % 3], foe: "sunday", away: { squad: testSquad().map((p: any) => ({ ...p, id: `${p.id}x` })), seats: [] } } as any), s: any = g.sim, me: any = g.manOf(0);
  const t: any = new ParkThumb(g, makeRng(seed + 1), "good"); t.inner = new WholeThumb(s, 0, makeRng(seed + 1), KIND[thumb][0], KIND[thumb][1]); if (thumb === "waits") t.inner = new Waits(s, 0, t.inner, null); if (process.env["EYES"]) t.inner = new Sees(s, t.inner, makeRng(977 + seed), ...(PEOPLE[thumb] ?? PEOPLE["average"]!));
  let seen = 0, last: any = null, move: any = null, touch = false;
  for (let i = 0; i < 90000 && !g.over; i++) {
    t.press(); g.step(); if (g.has(0) && s.phase === "live" && g.cleared) ballSteps++;
    for (; seen < s.events.length; seen++) { const e = s.events[seen];
      if (e.k === "trip") { trips++; move = null; touch = false; }
      if (e.k === "move" && e.e === me.i) { moves++; /* (With the uneven reader: whether he went for it, not what the freeze would have been.) */ const caught = process.env["READS"] ? !!s.ents[me.man]?.__see?.out : e.beat >= 12; if (move && !move.done) add(`move ${move.kind}`, 0); move = { kind: caught ? "that beats him" : "that doesn't", n: e.n, done: false }; }
      if (e.k === "release" && e.e === me.i && e.kind !== "ft") last = { grade: e.kind === "dunk" ? "dunk" : e.grade, kind: e.kind, open: s.openness(me), three: e.three, chance: e.chance, move };
      if ((e.k === "make" || e.k === "miss" || e.k === "block") && last && (e.e === me.i || e.k !== "make")) { const p = e.k === "make" ? e.pts : 0; add(`release ${last.kind} ${last.grade}`, p); add(`look ${last.open > 0.2 ? "open" : last.open > -0.4 ? "half covered" : "covered"}`, p); add(last.move && s.n - last.move.n < 150 ? `shot after a move ${last.move.kind}` : "shot with no move before it", p); if (last.move) last.move.done = true; last = null; }
      if (e.k === "pass" && e.e === me.i) add("passes", 0); if (e.k === "make" && e.e !== me.i && s.ents[e.e].side === 0 && s.ents[e.e].from === me.i) add("made off his pass", e.pts);
    }
  }
}
console.log(`${TRIAL.trim()}: ${thumb}, ${N} games: he has the ball ${(ballSteps / 60 / Number(N)).toFixed(0)} s a game, makes ${(moves / Number(N)).toFixed(1)} moves`);
for (const [k, v] of Object.entries(T).sort((p, q) => p[0].localeCompare(q[0]))) console.log(`  ${k.padEnd(36)} ${(v.n / Number(N)).toFixed(1)} a game, ${(v.p / v.n).toFixed(2)} points each`);
