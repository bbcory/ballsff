// One-player story: bun t9.ts <player name> <years> [saveName]
import { readFileSync, writeFileSync } from "node:fs";
const R = new URL("../../src/lib/rebuild/nba/", import.meta.url).pathname; const P = new URL("../../public/", import.meta.url).pathname;
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const S = await import(R + "season.ts"); const OF = await import(R + "offseason.ts"); const T = await import(R + "story.ts");
const pack = JSON.parse(readFileSync(P + "rebuild-data/nba.v1.json", "utf8"));
const m = pack.players.find((p: any) => p.n === process.argv[2]);
const save = L.newSave(pack, { slot: 0, team: m.t, seed: 77, start: "opening" }); T.startStory(save, m.id);
save.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
let asks = 0;
for (let y = 0; y < Number(process.argv[3] ?? 3); y++) {
  let g = 0; while (save.phase !== "off" && g++ < 500) { S.simDay(save); const q = T.momentOf(save); if (q) { asks++; if (process.argv[4] && asks === 2) { writeFileSync(`/tmp/nb/saves/${process.argv[4]}.json`, JSON.stringify(save)); process.exit(0); } T.answerMoment(save, q.list[asks % 2].k); } const p = T.storyMan(save); if (p && p.t >= 0 && p.t !== save.team) T.followHim(save); }
  const p = T.storyMan(save); console.log(save.season, "goals", save.story.goals.map((x: any) => `${x.t}:${x.done ? "Y" : "n"}`).join(" | "), "asks", asks, "ovr", p?.ovr, "legacy", p ? T.legacyOf(p) : "-");
  OF.simOffseason(save); if (save.story.over) break;
}
console.log(save.story.log.map((l: any) => `${l.s} ${l.t}`).join("\n"));
