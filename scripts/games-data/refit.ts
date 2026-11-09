/**
 * Refits the strength model (and re-calibrates rarity) on packs that are
 * already built, without the raw downloads. Use after a model change.
 *
 *   bun scripts/games-data/refit.ts public/games-data nba wnba
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACK_VERSION, type GamesPack } from "../../src/lib/games/pack";
import { featuresOf } from "../../src/lib/games/strength";
import { calibrate, emptyModel, fitModel, markLive, TARGETS } from "./model";
import { compactPack } from "./compact";
import type { GameSport } from "../../src/lib/games/sports";

const [dir, ...sports] = process.argv.slice(2);
if (!dir || !sports.length) throw new Error("usage: refit.ts <pack-dir> <sport...>");
for (const sport of sports as GameSport[]) {
  const file = join(dir, `${sport}.v${PACK_VERSION}.json`);
  const pack = JSON.parse(readFileSync(file, "utf8")) as GamesPack;
  const features = [...featuresOf(sport)];
  pack.model = emptyModel(features.length, features);
  markLive(pack);
  fitModel(pack);
  calibrate(pack, TARGETS[sport], Number(process.env["CAL_RUNS"] ?? 3000));
  pack.built = new Date().toISOString().slice(0, 10);
  writeFileSync(file, JSON.stringify(compactPack(pack)));
  console.log(`${sport}: refit written to ${file}`);
}
