// The league calendar: Cup, All-Star, buyouts, demands, coaches, the owner. bun t5.ts <seed> <years>
import { readFileSync } from "node:fs";
const R = new URL("../../src/lib/rebuild/nba/", import.meta.url).pathname;
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const S = await import(R + "season.ts"); const OF = await import(R + "offseason.ts");
const pack = JSON.parse(readFileSync(new URL("../../public/rebuild-data/nba.v1.json", import.meta.url).pathname, "utf8"));
const save = L.newSave(pack, { slot: 0, team: 1, seed: Number(process.argv[2] ?? 3), start: "opening" });
save.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
for (let y = 0; y < Number(process.argv[3] ?? 3); y++) {
  let g = 0, inbox = 0, seen = new Set();
  while (save.phase !== "off" && g++ < 500) { S.simDay(save); for (const i of save.inbox) if (!seen.has(i.id)) { seen.add(i.id); inbox++; } }
  const rows = L.standings(save); const gp = rows.map((r: any) => r.w + r.l);
  const n = (re: RegExp) => save.news.filter((x: any) => x.s === save.season && re.test(x.t));
  console.log(save.season, "team", save.teams[save.team].ab, "gp", Math.min(...gp), Math.max(...gp), "| cup", save.cup?.champ !== undefined ? save.teams[save.cup.champ].ab : "-", "| asg", JSON.stringify(save.asg?.score), save.asg?.three?.x, "|", save.asg?.dunk?.x);
  console.log("  demands", n(/asks the/).map((x: any) => x.t).join("; "), "| buyouts", n(/buyout/).length, "| trades", n(/^Trade/).length, "deadline log", save.dl?.log.length, "| inbox", inbox);
  console.log("  job", JSON.stringify(save.job), "| mood spread", [10, 25, 50, 75, 90].map((q) => { const m = save.players.filter((p: any) => p.t >= 0 && p.ovr >= 78).map((p: any) => p.mo).sort((a: number, b: number) => a - b); return m[Math.floor(m.length * q / 100)]; }).join("/"));
  OF.simOffseason(save);
  console.log("  coaching:", save.news.filter((x: any) => x.k === "coach" && /hire/.test(x.t) && x.s === save.season - 1).map((x: any) => x.t).join("; "));
}
