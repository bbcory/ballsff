// Past eras: bun t8.ts <year> <seasons>
import { readFileSync, writeFileSync } from "node:fs";
const R = new URL("../../src/lib/rebuild/nba/", import.meta.url).pathname; const P = new URL("../../public/", import.meta.url).pathname;
await import(R + "wire.ts");
const E = await import(R + "era.ts"); const L = await import(R + "league.ts"); const S = await import(R + "season.ts"); const OF = await import(R + "offseason.ts"); const O = await import(R + "office.ts");
const J = (f: string) => JSON.parse(readFileSync(P + f, "utf8"));
const y = Number(process.argv[2] ?? 2003); const t0 = Date.now();
const save = E.eraSave(J("games-data/nba.v1.json"), J("rebuild-data/nba-bios.v1.json"), J("rebuild-data/nba.v1.json"), { slot: 0, team: 3, seed: 42, year: y });
console.log(y, "built in", Date.now() - t0, "ms · KB", Math.round(JSON.stringify(save).length / 1024), "teams", save.teams.length, save.teams.map((t: any) => t.ab).join(" "));
const top = (n: number) => save.players.filter((p: any) => p.t >= 0).sort((a: any, b: any) => b.ovr - a.ovr).slice(0, n).map((p: any) => `${p.n} ${p.ovr}`).join(", ");
console.log("top:", top(20)); console.log("class:", save.players.filter((p: any) => p.t === -2).sort((a: any, b: any) => a.pr.rk - b.pr.rk).slice(0, 12).map((p: any) => `${p.n} ${p.ovr}/${p.pot}`).join(", "));
const pays = save.teams.map((_: any, t: number) => Math.round(O.payroll(save, t) / 1000)); console.log("payroll", Math.min(...pays), Math.max(...pays), "rosters", save.teams.map((_: any, t: number) => save.players.filter((p: any) => p.t === t).length).join(" "));
if (process.argv[4]) writeFileSync(`/tmp/nb/saves/${process.argv[4]}.json`, JSON.stringify(save));
save.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
for (let k = 0; k < Number(process.argv[3] ?? 2); k++) {
  let g = 0; while (save.phase !== "off" && g++ < 500) S.simDay(save);
  const reg = save.players.filter((p: any) => p.t >= 0 && p.s.gp > 0); const t = reg.reduce((a: any, p: any) => { for (const q of ["pts", "fga", "fgm", "tpa"]) a[q] += p.s[q]; return a; }, { pts: 0, fga: 0, fgm: 0, tpa: 0 }); const n = save.teams.length * 82;
  const rows = L.standings(save); const gp = rows.map((r: any) => r.w + r.l);
  console.log(save.season, "gp", Math.min(...gp), Math.max(...gp), "PPG", (t.pts / n).toFixed(1), "FG", (t.fgm / t.fga * 100).toFixed(1), "3PA", (t.tpa / n).toFixed(1), "| best", rows.slice().sort((a: any, b: any) => b.w - a.w).slice(0, 4).map((r: any) => `${save.teams[r.t].ab} ${r.w}`).join(" "), "| champ", save.teams[save.po.champ].ab, "MVP", save.aw.mvp?.n, "| scorers", reg.filter((p: any) => p.s.gp > 50).sort((a: any, b: any) => b.s.pts / b.s.gp - a.s.pts / a.s.gp).slice(0, 4).map((p: any) => `${p.n} ${(p.s.pts / p.s.gp).toFixed(1)}`).join(", "));
  OF.simOffseason(save);
  console.log("   rookies:", save.players.filter((p: any) => p.dr?.[0] === save.season - 1 && p.dr[1] === 1 && p.t >= 0).sort((a: any, b: any) => a.dr[2] - b.dr[2]).slice(0, 5).map((p: any) => `${p.n} ${p.ovr}/${p.pot}`).join(", "));
}
console.log("top:", top(12));
