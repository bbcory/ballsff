// Expansion and votes over several seasons. bun t7.ts <seed> <years> [run: 0|1]
import { readFileSync, writeFileSync } from "node:fs";
const R = new URL("../../src/lib/rebuild/nba/", import.meta.url).pathname;
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const S = await import(R + "season.ts"); const OF = await import(R + "offseason.ts"); const V = await import(R + "votes.ts"); const O = await import(R + "office.ts");
const pack = JSON.parse(readFileSync(new URL("../../public/rebuild-data/nba.v1.json", import.meta.url).pathname, "utf8"));
const save = L.newSave(pack, { slot: 0, team: 0, seed: Number(process.argv[2] ?? 3), start: "opening" });
save.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
save.lg.exp = { y: save.season, teams: [], step: 1, prot: [], names: ["Emeralds", "Scorpions"], taken: [], pool: [], ...(process.argv[4] ? { run: Number(process.argv[4]) } : {}) };
for (let y = 0; y < Number(process.argv[3] ?? 4); y++) {
  let g = 0; while (save.phase !== "off" && g++ < 500) S.simDay(save);
  const rows = L.standings(save); const gp = rows.map((r: any) => r.w + r.l);
  console.log(save.season, "teams", save.teams.length, "gp", Math.min(...gp), Math.max(...gp), "conf", [0, 1].map((c) => save.teams.filter((t: any) => t.conf === c).length).join("/"), "cup", save.cup?.champ !== undefined ? save.teams[save.cup.champ].ab : "-", "rules", save.lg.lottery, save.lg.cupOn, save.lg.playIn, "| new teams", save.teams.slice(30).map((t: any, i: number) => `${t.ab} ${rows[30 + i].w}-${rows[30 + i].l}`).join(" "), "| wins", Math.max(...rows.map((r: any) => r.w)), Math.min(...rows.map((r: any) => r.w)), "| champ", save.teams[save.po.champ].ab);
  if (y === 0 && process.argv[5]) { while (save.off.step !== "options") OF.advanceOffseason(save, { auto: true }); writeFileSync("/tmp/nb/saves/exp.json", JSON.stringify(save)); save.lg.exp.run = 0; V.openExpansion(save); V.expToMe(save); writeFileSync("/tmp/nb/saves/exprun.json", JSON.stringify(save)); }
  OF.simOffseason(save);
  const std = save.teams.map((_: any, t: number) => save.players.filter((p: any) => p.t === t && p.r !== "tw").length);
  console.log("  rosters", Math.min(...std), Math.max(...std), "taken", save.lg.exp?.taken.length, "from user", save.lg.exp?.taken.filter((x: any) => x[0] === 0).length, "last vote", JSON.stringify(save.lg.last ?? null), "team", save.teams[save.team].ab);
}
