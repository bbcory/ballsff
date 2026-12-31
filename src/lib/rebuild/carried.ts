/** Football's season recap, new look: your three best seasons, each with one plain line. */
import { defScore, offScore, statLineText } from "./awards";
import { ordinal } from "./insight";
import { leaders, type RebuildSave } from "./season";
import type { Player, Pos, StatKey } from "./types";

const DEF: Pos[] = ["EDGE", "IDL", "LB", "CB", "S"];
/** What his spot is judged on, in words. */
const JUDGED: Partial<Record<Pos, [StatKey, string]>> = {
  QB: ["py", "passing yards"], RB: ["ry", "rushing yards"], WR: ["wy", "receiving yards"], TE: ["wy", "receiving yards"],
  EDGE: ["sks", "sacks"], IDL: ["sks", "sacks"], LB: ["tk", "tackles"], S: ["tk", "tackles"], CB: ["dint", "interceptions"],
};

export function carried(save: RebuildSave): { p: Player; line: string }[] {
  const season = save.history[save.history.length - 1]?.s;
  if (season === undefined) return [];
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const mine: { p: Player; score: number; l: RebuildSave["stats"][string] }[] = [];
  for (const [id, l] of Object.entries(save.stats)) {
    const p = byId.get(id);
    // Who he played that season for, not who has him now.
    const then = save.career[id]?.find((c) => c.s === season);
    if (!p || (then ? then.t : p.t) !== save.team) continue;
    // (A defender's points come slower than a passer's: brought up to the same size.)
    const score = DEF.includes(p.p) ? defScore(l) * 2.5 : offScore(l);
    if (score > 0) mine.push({ p, score, l });
  }
  return mine
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ p, l }) => {
      const judged = JUDGED[p.p];
      // Among men at his kind of spot the whole league over.
      const at = judged ? leaders(save, judged[0], 10).findIndex((x) => x.p.id === p.id) : -1;
      const where = at < 0 ? "" : ` ${at === 0 ? "Led the league" : `${ordinal(at + 1)} in the league`} in ${judged![1]}.`;
      return { p, line: `${statLineText(p, l).replace(/\b1 FF\b/, "1 forced fumble").replace(/\bFF\b/, "forced fumbles")}.${where}` };
    });
}
