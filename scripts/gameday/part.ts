// 3 on 3: his part in a game.  bun scripts/gameday/part.ts <average|good|masher> <games> [A|B]
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
const [kind = "average", N = "80", feel = "A"] = process.argv.slice(2);
let cm = 0, ct = 0;
const G: any[] = [], why: Record<string, number> = {};
for (let S = 1; S <= Number(N); S++) {
  const g = new ParkGame({ seed: S * 7, squad: testSquad(), seats: [S % 3], ahead: feel === "B", foe: PARK_TEAMS[S % 8]!.id } as any), t = new ParkThumb(g, makeRng(S + 1), kind as "good"), s: any = g.sim;
  const r = { won: 0, min: 0, times: 0, hold: 0, longest: 0, waits: [] as number[], pts: 0, team: 0, ast: 0, shots: 0, trips: 0, without: 0 };
  let had = false, run = 0, at = 0, i = 0, part: Record<string, number> = {}, best: Record<string, number> = {}, trip = false, mine = false;
  for (; i < 60 * 60 * 12 && !g.over; i++) {
    t.press(); g.step();
    const has = g.has(0) && !g.checking && s.phase === "live";
    const h = s.handler(), ball = h ?? s.ents[s.ball.to] ?? null;
    if (has) { r.hold++; if (!had) { r.times++; if (run > 30) r.waits.push(run / 60); if (run > r.longest) (r.longest = run), (best = part); run = 0; part = {}; } }
    else { run++; const k = g.checking ? "checks" : s.loose() || s.ball.state === "shot" || s.ball.state === "net" ? "shots, loose" : ball?.team === 1 ? "they have it" : "a teammate has it"; part[k] = (part[k] ?? 0) + 1; }
    had = has;
    const us = !g.checking && s.phase === "live" && s.offTeam === 0;
    if (us && !trip) (trip = true), (mine = false), r.trips++;
    if (us && has) mine = true;
    if (!us && trip) { trip = false; if (!mine) r.without++; }
    for (; at < s.events.length; at++) { const e = s.events[at]; const me = g.manOf(0); if (e.k === "make" && s.ents[e.e].team === 0) { r.team += e.pts; if (me && e.e === me.i) r.pts += e.pts; } if (e.k === "check" && s.ents[e.e].team === 0) { ct++; if (me && e.e === me.i) cm++; } if (e.k === "release" && me && e.e === me.i) r.shots++; }
  }
  if (run > r.longest) (r.longest = run), (best = part);
  for (const [k, v] of Object.entries(best)) why[k] = (why[k] ?? 0) + v / 60;
  r.won = g.winner === 0 ? 1 : 0; r.min = i / 3600; r.longest /= 60; G.push(r);
}
const n = G.length, av = (f: (r: any) => number) => G.reduce((a, r) => a + f(r), 0) / n, L = G.map((r) => r.longest).sort((a, b) => a - b), lost = G.filter((r) => !r.won), all = G.flatMap((r) => r.waits).sort((a, b) => a - b);
console.log(`PART ${feel} ${kind}: won ${Math.round(100 * av((r) => r.won))} of 100, ${av((r) => r.min).toFixed(1)} min | has it ${av((r) => r.times).toFixed(1)} times, ${av((r) => r.hold / 60).toFixed(0)} s in all (${Math.round(100 * av((r) => r.hold / 3600 / r.min))}%) | wait middle ${all[all.length >> 1]!.toFixed(1)} s, one in ten over ${all[Math.floor(all.length * 0.9)]!.toFixed(0)} | longest ${av((r) => r.longest).toFixed(1)} s (one game in ten over ${L[Math.floor(n * 0.9)]!.toFixed(0)}) | points ${av((r) => r.pts).toFixed(1)} of ${av((r) => r.team).toFixed(1)} (${Math.round((100 * av((r) => r.pts)) / av((r) => r.team))}%), shots ${av((r) => r.shots).toFixed(1)} | own trips without him ${Math.round((100 * av((r) => r.without)) / av((r) => r.trips))}% | ${lost.length} lost: ${lost.filter((r) => r.pts <= 2).length} with 0 to 2 points, ${lost.filter((r) => r.times <= 5).length} with the ball 5 times or less`);
console.log(`      checks of his team that went to him ${Math.round((100 * cm) / ct)}%`);
console.log(`WHY ${feel} ${kind}: the longest wait is ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / n).toFixed(1)} s`).join(", ")}`);
