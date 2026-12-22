// Calibration: sim the whole schedule from the pack with coach-made rotations and print league numbers.
import { readFileSync } from "node:fs";
const R = "/home/claude/ballsff/src/lib/rebuild/nba/";
const { NGameSim, TUNE } = await import(R + "engine.ts");
const { buildSide, autoPlan } = await import(R + "rotation.ts");
const { mixSeed } = await import("/home/claude/ballsff/src/lib/games/rng.ts");
const pack = JSON.parse(readFileSync("/home/claude/ballsff/public/rebuild-data/nba.v1.json", "utf8"));
const seed = Number(process.argv[2] ?? 7);
for (const kv of process.argv.slice(3)) { const [k, v] = kv.split('='); (TUNE as any)[k] = v.includes(',') ? v.split(',').map(Number) : Number(v); }
const players = pack.players.map((p: any) => ({ ...p, age: 2027 - Math.floor(p.bd / 10000), want: p.mpg, pot: p.ovr, dev: 0, mo: 60, s: null }));
const byTeam: any[][] = pack.teams.map(() => []);
players.forEach((p: any, i: number) => { p._i = i; if (p.t >= 0 && !p.out) byTeam[p.t].push(p); });
// lineup-sum averages (minute weighted) for TUNE
{
  let orb = 0, drb = 0, foul = 0, blk = 0, stl = 0, rim = 0, pdf = 0, pas = 0, w = 0;
  for (const tm of byTeam) {
    const plan = autoPlan(tm);
    for (const p of tm) {
      const m = plan.min[p.id] ?? 0; if (!m) continue;
      const a = p.a;
      orb += Math.exp((a.orb - 60) / TUNE.orbDiv) * m; drb += Math.exp((a.drb - 60) / TUNE.drbDiv) * m; blk += Math.exp((a.blk - 55) / TUNE.blkDiv) * m;
      foul += (0.75 + (p.ht - 72) * 0.035 + Math.max(0, 70 - a.iq) * 0.008) * m; stl += a.stl * m; pdf += a.pdf * m; rim += (a.idf * 0.6 + a.blk * 0.4) * m;
      pas += Math.pow(Math.max(30, a.pas) / 70, TUNE.pasPow) * m; w += m;
    }
  }
  console.log(`lineup sums: orb ${(orb / w * 5).toFixed(2)} drb ${(drb / w * 5).toFixed(2)} foul ${(foul / w * 5).toFixed(2)} blk ${(blk / w * 5).toFixed(2)} · stl avg ${(stl / w).toFixed(1)} pdf ${(pdf / w).toFixed(1)} rimAvg ${(rim / w).toFixed(1)} pas ${(pas / w).toFixed(2)}`);
}
const tot = new Array(18).fill(0);
const pl = new Map<number, number[]>();
const wins = pack.teams.map(() => 0); const diff = pack.teams.map(() => 0);
let games = 0, poss = 0, ot = 0, margin = 0, homeW = 0;
const t0 = Date.now();
const sides = byTeam.map((tm, t) => buildSide(t, tm, (p: any) => p._i, null));
for (const g of pack.games) {
  const sim = new NGameSim(sides[g[2]], sides[g[3]], mixSeed(seed, g[0]));
  const r = sim.runAll();
  games++; poss += r.poss; if (r.ot) ot++; margin += Math.abs(r.hs - r.as); if (r.hs > r.as) { wins[g[2]]++; homeW++; } else wins[g[3]]++; diff[g[2]] += r.hs - r.as; diff[g[3]] -= r.hs - r.as;
  for (const ln of [...r.hl, ...r.al]) {
    for (let k = 1; k < 17; k++) tot[k] += ln[k];
    const cur = pl.get(ln[0]) ?? new Array(19).fill(0);
    for (let k = 1; k < 18; k++) cur[k] += ln[k]; cur[18]++;
    pl.set(ln[0], cur);
  }
}
const ms = Date.now() - t0;
const tg = games * 2;
const f = (k: number) => (tot[k] / tg).toFixed(1);
console.log(`${games} games in ${ms} ms · poss/team ${(poss / tg).toFixed(1)} · OT ${(ot / games * 100).toFixed(1)}% · avg margin ${(margin / games).toFixed(1)} · home win ${(homeW / games * 100).toFixed(1)}%`);
console.log(`PTS ${f(2)} FG ${f(3)}/${f(4)} ${(tot[3] / tot[4] * 100).toFixed(1)}% 3P ${f(5)}/${f(6)} ${(tot[5] / tot[6] * 100).toFixed(1)}% 2P% ${((tot[3] - tot[5]) / (tot[4] - tot[6]) * 100).toFixed(1)} FT ${f(7)}/${f(8)} ${(tot[7] / tot[8] * 100).toFixed(1)}% ORB ${f(9)} DRB ${f(10)} AST ${f(11)} STL ${f(12)} BLK ${f(13)} TOV ${f(14)} PF ${f(15)}`);
console.log("targets: poss ~99.5 · PTS 114.5 FG 41.8/89.0 47.0% 3P 13.5/37.5 36.0% 2P% 55 FT 17.2/22.0 78.2% ORB 10.8 DRB 33.3 AST 26.5 STL 8.3 BLK 4.9 TOV 14.3 PF 19.5");
const ws = [...wins].sort((a, b) => b - a);
const mean = 41, sd = Math.sqrt(ws.reduce((s, w) => s + (w - mean) ** 2, 0) / 30);
console.log(`wins: ${ws.join(" ")} · sd ${sd.toFixed(1)} (real ≈ 12–13)`);
{ const nd = diff.map((d: number) => d / 82); const sdn = Math.sqrt(nd.reduce((s: number, v: number) => s + v * v, 0) / 30); console.log(`net per game sd ${sdn.toFixed(2)} (real ≈ 5.5–6) · best ${Math.max(...nd).toFixed(1)} worst ${Math.min(...nd).toFixed(1)}`); }
console.log("teams:", pack.teams.map((t: any, i: number) => `${t.ab} ${wins[i]}`).sort((a: string, b: string) => Number(b.split(" ")[1]) - Number(a.split(" ")[1])).join(", "));
const rows = [...pl.entries()].map(([i, s]) => ({ p: players[i], s, gp: s[18] }));
const ppg = rows.filter((r) => r.gp >= 50).sort((a, b) => b.s[2] / b.gp - a.s[2] / a.gp);
console.log("20+ ppg:", ppg.filter((r) => r.s[2] / r.gp >= 20).length, "25+:", ppg.filter((r) => r.s[2] / r.gp >= 25).length, "30+:", ppg.filter((r) => r.s[2] / r.gp >= 30).length, "(real ≈ 30–35 / 12–15 / 2–5)");
console.log("top scorers:", ppg.slice(0, 12).map((r) => `${r.p.n.split(" ").slice(-1)[0]} ${(r.s[2] / r.gp).toFixed(1)}/${(r.s[1] / r.gp).toFixed(0)}m (real ${(r.p.cs ? (pack.players[r.p._i].s.pts / Math.max(1, pack.players[r.p._i].s.gp)).toFixed(1) : "")})`).join(", "));
const rpg = rows.filter((r) => r.gp >= 50).sort((a, b) => (b.s[9] + b.s[10]) / b.gp - (a.s[9] + a.s[10]) / a.gp);
console.log("reb:", rpg.slice(0, 6).map((r) => `${r.p.n.split(" ").slice(-1)[0]} ${((r.s[9] + r.s[10]) / r.gp).toFixed(1)}`).join(", "), "· 10+:", rpg.filter((r) => (r.s[9] + r.s[10]) / r.gp >= 10).length, "(real ≈ 12–16)");
const apg = rows.filter((r) => r.gp >= 50).sort((a, b) => b.s[11] / b.gp - a.s[11] / a.gp);
console.log("ast:", apg.slice(0, 6).map((r) => `${r.p.n.split(" ").slice(-1)[0]} ${(r.s[11] / r.gp).toFixed(1)}`).join(", "), "· 8+:", apg.filter((r) => r.s[11] / r.gp >= 8).length, "(real ≈ 6–10)");
const bpg = [...rpg].sort((a, b) => b.s[13] / b.gp - a.s[13] / a.gp); const spg = [...rpg].sort((a, b) => b.s[12] / b.gp - a.s[12] / a.gp);
console.log("blk:", bpg.slice(0, 4).map((r) => `${r.p.n.split(" ").slice(-1)[0]} ${(r.s[13] / r.gp).toFixed(1)}`).join(", "), "stl:", spg.slice(0, 4).map((r) => `${r.p.n.split(" ").slice(-1)[0]} ${(r.s[12] / r.gp).toFixed(1)}`).join(", "), "mpg:", [...rpg].sort((a, b) => b.s[1] / b.gp - a.s[1] / a.gp).slice(0, 5).map((r) => `${r.p.n.split(" ").slice(-1)[0]} ${(r.s[1] / r.gp).toFixed(1)}`).join(", "));
// sim vs real for scoring among regulars
let err = 0, cnt = 0;
for (const r of rows) { const real = pack.players[r.p._i].s; if (real.gp < 15 || real.min / real.gp < 24) continue; err += Math.abs(r.s[2] / r.gp - real.pts / real.gp); cnt++; }
{ const top = rows.filter((r) => pack.players[r.p._i].s.gp >= 15).sort((a, b) => pack.players[b.p._i].s.pts / pack.players[b.p._i].s.gp - pack.players[a.p._i].s.pts / pack.players[a.p._i].s.gp).slice(0, 25); const bias = top.reduce((s, r) => s + (r.s[2] / r.gp - pack.players[r.p._i].s.pts / pack.players[r.p._i].s.gp), 0) / top.length; const mb = top.reduce((s, r) => s + (r.s[1] / r.gp - pack.players[r.p._i].s.min / pack.players[r.p._i].s.gp), 0) / top.length; console.log(`top-25 real scorers: sim − real ppg ${bias.toFixed(2)}, mpg ${mb.toFixed(2)}`); }
console.log(`avg |sim ppg − real ppg| for ${cnt} regulars: ${(err / cnt).toFixed(2)}`);
