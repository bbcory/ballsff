import { readFileSync } from "node:fs";
const R = "/home/claude/ballsff/src/lib/rebuild/nba/";
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const S = await import(R + "season.ts"); const OF = await import(R + "offseason.ts");
const pack = JSON.parse(readFileSync("/home/claude/ballsff/public/rebuild-data/nba.v1.json", "utf8"));
const save = L.newSave(pack, { slot: 0, team: 8, seed: 11, start: "opening" });
save.assist = { rotation: true, roster: true, scout: true, resign: true, fa: true, draft: true, gleague: true };
let t0 = Date.now(); let g = 0; while (save.phase !== "off" && g++ < 500) S.simDay(save); console.log("season ms", Date.now() - t0);
for (let i = 0; i < 8 && save.phase === "off"; i++) { const step = save.off.step; t0 = Date.now(); OF.advanceOffseason(save, { auto: true }); console.log(step, "ms", Date.now() - t0); }
