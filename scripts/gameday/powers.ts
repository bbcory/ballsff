import { readFileSync } from "node:fs";
import { newSave, teamOverall } from "../../src/lib/rebuild/season";
import { REBUILD_PACK_VERSION } from "../../src/lib/rebuild/pack";
import type { RebuildPack } from "../../src/lib/rebuild/pack";
import { NBA_PACK_VERSION, type NbaPack } from "../../src/lib/rebuild/nba/pack";
import { nbaTeamPower } from "../../src/lib/gameday/nba-power";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/rebuild-data/${f}`, import.meta.url), "utf8"));
export function nflPowers(): number[] {
  const save = newSave(read(`nfl.v${REBUILD_PACK_VERSION}.json`) as RebuildPack, 0, 0, 1);
  return save.teams.map((_, i) => teamOverall(save, i).ovr);
}
export function nbaPowers(): number[] {
  const pack = read(`nba.v${NBA_PACK_VERSION}.json`) as NbaPack;
  return pack.teams.map((_, i) => nbaTeamPower(pack, i));
}
