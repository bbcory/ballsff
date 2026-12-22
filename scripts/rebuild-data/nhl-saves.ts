/** Rebuild NHL: writes test saves at the moments the screens change, for scripts/rebuild-data/nhl-shots.py. usage: bun nhl-saves.ts <out dir> [team] */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createFranchise } from "../../src/lib/rebuild/nhl/flow";
import { isKeyNight, stepDay } from "../../src/lib/rebuild/nhl/assistant";
import { assistStage, autoOffseason, nextStage } from "../../src/lib/rebuild/nhl/offseason";
import { teamGames } from "../../src/lib/rebuild/nhl/view";

const out = process.argv[2] ?? "/tmp/nh";
mkdirSync(out, { recursive: true });
const pack = JSON.parse(readFileSync(new URL("../../public/rebuild-data/nhl.v1.json", import.meta.url), "utf8"));
const s = createFranchise(pack, { slot: 300, team: Number(process.argv[3] ?? 5), seed: 77 });
s.created = s.updated = Date.now();
const put = (n: string) => {
  writeFileSync(`${out}/${n}.json`, JSON.stringify(s));
  console.log(n, s.season, s.phase, s.day, s.off?.stage ?? "");
};
put("now");
const next = () => teamGames(s, s.team).find((g) => g.hs == null && g.d === s.day);
while (!(isKeyNight(s, next()) && s.day > 100)) stepDay(s);
put("key");
while (s.day < s.deadline) stepDay(s);
put("deadline");
while (s.phase === "season") stepDay(s);
put("playoffs");
for (let i = 0; i < 9; i++) stepDay(s);
put("series");
while (s.phase !== "offseason") stepDay(s);
if (s.owner) delete s.owner.fired;
put("review");
for (const st of ["lottery", "resign", "draft", "market", "camp"]) {
  assistStage(s);
  const why = nextStage(s);
  if (why.length) console.log("blocked", why);
  put(st);
}
autoOffseason(s);
put("year2");
for (let y = 0; y < 2; y++) {
  while (s.phase !== "offseason") stepDay(s);
  if (s.owner) delete s.owner.fired;
  autoOffseason(s);
}
while (s.day < 60) stepDay(s);
put("year4");
