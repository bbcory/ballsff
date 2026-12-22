// Make saves at different points for screen checks: bun mksave.ts <name> <team> <stop: start|mid|playin|po|off|year2>
import { readFileSync, writeFileSync } from "node:fs";
const R = "/home/claude/ballsff/src/lib/rebuild/nba/";
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const S = await import(R + "season.ts");
const pack = JSON.parse(readFileSync("/home/claude/ballsff/public/rebuild-data/nba.v1.json", "utf8"));
const [name, teamAb, stop, startArg] = process.argv.slice(2);
const team = pack.teams.findIndex((t: any) => t.ab === (teamAb ?? "OKC"));
const save = L.newSave(pack, { slot: 0, team, seed: 20261222, start: (startArg as any) ?? "today" });
const until = (f: () => boolean) => { let g = 0; while (!f() && save.phase !== "off" && g++ < 500) S.simDay(save); };
if (stop === "game") until(() => !!S.userGameToday(save));
if (stop === "mid") { until(() => save.day >= 150); until(() => !!S.userGameToday(save)); }
if (stop === "dl") { until(() => save.day >= 110 && save.offers.length > 0 || save.day >= 126); }
if (stop === "day") until(() => save.day >= Number(process.env.DAY ?? 126));
if (stop === "playin") until(() => save.phase === "playin");
if (stop === "po") { until(() => save.phase === "po" && save.po.series.some((s: any) => s.rd === 2)); }
if (stop === "off") until(() => false);
if (process.argv[6]) { const O = await import(R + "offseason.ts"); const steps = Number(process.argv[6]); for (let i = 0; i < steps; i++) O.advanceOffseason(save, { auto: !(i === steps - 1 && save.off?.step === "lottery") }); }
writeFileSync(`/tmp/nb/saves/${name}.json`, JSON.stringify(save));
console.log(name, "day", save.day, "phase", save.phase, save.off?.step ?? "", "season", save.season, "size KB", Math.round(JSON.stringify(save).length / 1024));
