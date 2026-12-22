import { readFileSync } from "node:fs";
const R = "/home/claude/ballsff/src/lib/rebuild/nba/";
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const S = await import(R + "season.ts"); const OF = await import(R + "offseason.ts"); const O = await import(R + "office.ts"); const C = await import(R + "cba.ts");
const pack = JSON.parse(readFileSync("/home/claude/ballsff/public/rebuild-data/nba.v1.json", "utf8"));
const years = Number(process.argv[3] ?? 4);
const save = L.newSave(pack, { slot: 0, team: 8, seed: Number(process.argv[2] ?? 11), start: "opening" });
save.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
const t0 = Date.now();
for (let y = 0; y < years; y++) {
  let g = 0; while (save.phase !== "off" && g++ < 500) S.simDay(save);
  const reg = save.players.filter((p: any) => p.t >= 0 && p.s.gp > 0);
  const tot = reg.reduce((a: any, p: any) => { a.pts += p.s.pts; a.fga += p.s.fga; a.fgm += p.s.fgm; a.tpa += p.s.tpa; a.tpm += p.s.tpm; a.ast += p.s.ast; return a; }, { pts: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, ast: 0 });
  const tg = save.teams.length * 82;
  const act = save.players.filter((p: any) => p.t >= 0);
  const lv = C.levels(save.cap);
  const pays = save.teams.map((_: any, t: number) => O.payroll(save, t));
  const ws = L.standings(save).map((r: any) => r.w).sort((a: number, b: number) => b - a);
  console.log(`${save.season}: champ ${save.teams[save.po.champ].ab} · MVP ${save.aw.mvp?.n} · PPG ${(tot.pts / tg).toFixed(1)} FG ${(tot.fgm / tot.fga * 100).toFixed(1)} 3PA ${(tot.tpa / tg).toFixed(1)} · wins ${ws[0]}-${ws[ws.length - 1]} · 90+ ${act.filter((p: any) => p.ovr >= 90).length} 85+ ${act.filter((p: any) => p.ovr >= 85).length} 80+ ${act.filter((p: any) => p.ovr >= 80).length} 75+ ${act.filter((p: any) => p.ovr >= 75).length} · 20ppg ${reg.filter((p: any) => p.s.gp >= 50 && p.s.pts / p.s.gp >= 20).length} · cap ${Math.round(save.cap / 1000)} pay avg ${Math.round(pays.reduce((a: number, b: number) => a + b, 0) / pays.length / 1000)} max ${Math.round(Math.max(...pays) / 1000)} min ${Math.round(Math.min(...pays) / 1000)} >tax ${pays.filter((p: number) => p > lv.tax).length} >a2 ${pays.filter((p: number) => p > lv.apron2).length} · trades ${save.news.filter((n: any) => n.k === "trade" && n.s === save.season).length} · avg age ${(act.reduce((a: number, p: any) => a + p.age, 0) / act.length).toFixed(1)}`);
  OF.simOffseason(save);
  const std = save.teams.map((_: any, t: number) => save.players.filter((p: any) => p.t === t && p.r !== "tw").length);
  const fa = save.players.filter((p: any) => p.t === -1);
  console.log(`   → ${save.season} opens: players ${save.players.length} · rosters ${Math.min(...std)}-${Math.max(...std)} · FA ${fa.length} (best ${fa.sort((a: any, b: any) => b.ovr - a.ovr).slice(0, 4).map((p: any) => `${p.n} ${p.ovr}`).join(", ")}) · rookies ${save.players.filter((p: any) => p.dr?.[0] === save.season - 1 && p.t >= 0).length} · prospects ${save.players.filter((p: any) => p.t === -2).length} · picks ${save.picks.length} · games ${save.games.length} · KB ${Math.round(JSON.stringify(save).length / 1024)}`);
}
console.log("total ms", Date.now() - t0);
const top = save.players.filter((p: any) => p.t >= 0).sort((a: any, b: any) => b.ovr - a.ovr).slice(0, 12);
console.log(top.map((p: any) => `${p.n} ${p.ovr} (${p.age}${p.gen ? "*" : ""})`).join(", "));
