import { readFileSync } from "node:fs";
const R = "/home/claude/ballsff/src/lib/rebuild/nba/";
const L = await import(R + "league.ts");
const pack = JSON.parse(readFileSync("/home/claude/ballsff/public/rebuild-data/nba.v1.json", "utf8"));
let t0 = Date.now();
const save = L.newSave(pack, { slot: 0, team: 8, seed: 42 });
console.log("newSave ms", Date.now() - t0, "players", save.players.length, "prospects", save.players.filter((p: any) => p.t === -2).length, "fa", save.players.filter((p: any) => p.t === -1).length, "day", save.day, "picks", save.picks.length, "hurt", save.players.filter((p: any) => p.inj).length);
console.log("modes", save.fo.map((f: any, i: number) => save.teams[i].ab + ":" + f.mode[0]).join(" "));
const rows = L.standings(save);
console.log("standings now:", L.confOrder(save, 1).slice(0, 5).map((r: any) => `${save.teams[r.t].ab} ${r.w}-${r.l}`).join(", "), "|", L.confOrder(save, 0).slice(0, 5).map((r: any) => `${save.teams[r.t].ab} ${r.w}-${r.l}`).join(", "));
t0 = Date.now();
let hurt = 0;
const days = [...new Set(save.games.filter((g: any) => g.hs === undefined).map((g: any) => g.d))].sort((a: any, b: any) => a - b) as number[];
for (const d of days) {
  save.day = d;
  for (const p of save.players) { if (p.inj && p.inj.d < 999) { p.inj.d -= 1; if (p.inj.d <= 0) delete p.inj; } if (p.fat) p.fat = Math.max(0, p.fat - 9); }
  for (const g of save.games) if (g.d === d && g.hs === undefined) hurt += L.playGame(save, g).hurt.length;
}
console.log("rest of season ms", Date.now() - t0, "injuries", hurt, "news", save.news.length, "boxes", Object.keys(save.box).length);
for (const c of [0, 1]) console.log(L.confOrder(save, c).map((r: any) => `${r.seed}.${save.teams[r.t].ab} ${r.w}-${r.l}`).join(" "));
const reg = save.players.filter((p: any) => p.t >= 0 && p.s.gp > 0);
console.log("82 games:", reg.filter((p: any) => p.s.gp >= 82).length, "· 75+:", reg.filter((p: any) => p.s.gp >= 75).length, "· 65+ among top-150 ovr:", [...reg].sort((a: any, b: any) => b.ovr - a.ovr).slice(0, 150).filter((p: any) => p.s.gp >= 65).length);
const top = [...reg].filter((p: any) => p.s.gp >= 58).sort((a: any, b: any) => b.s.pts / b.s.gp - a.s.pts / a.s.gp).slice(0, 8);
console.log(top.map((p: any) => `${p.n} ${(p.s.pts / p.s.gp).toFixed(1)} (${p.s.gp}g)`).join(", "));
console.log(save.news.slice(0, 4).map((n: any) => n.t).join(" | "));
// schedule generator
for (const season of [2028, 2029]) {
  t0 = Date.now();
  const g = L.makeSchedule(save, season);
  const cnt = save.teams.map(() => 0), home = save.teams.map(() => 0), b2b = save.teams.map(() => 0), lastD = save.teams.map(() => -9);
  for (const x of g) { cnt[x.h]++; cnt[x.a]++; home[x.h]++; for (const t of [x.h, x.a]) { if (lastD[t] === x.d - 1) b2b[t]++; if (lastD[t] === x.d) console.log("DOUBLE", t, x.d); lastD[t] = x.d; } }
  const g80 = L.makeSchedule(save, season, 80, [[68, 77]]);
  const c80 = save.teams.map(() => 0); for (const x of g80) { c80[x.h]++; c80[x.a]++; }
  console.log(season, "games", g.length, "per team", Math.min(...cnt), Math.max(...cnt), "home", Math.min(...home), Math.max(...home), "b2b", Math.min(...b2b), Math.max(...b2b), "days", g[0].d, g[g.length - 1].d, "ms", Date.now() - t0, "| 80-game:", g80.length, Math.min(...c80), Math.max(...c80), g80.filter((x: any) => x.d >= 68 && x.d <= 77).length);
}
