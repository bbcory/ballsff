/** Blocked kicks over many career games, and what they do to the kickers' numbers: bun scripts/gameday/blocks-count.ts 200 */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { autoDown } from "@/lib/career/nfl/engine/auto";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { KICK_BLOCKS } from "@/lib/rebuild/kick-block";
import { footAsk } from "../film/ask";
const games = Number(process.argv[2] ?? 200), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
for (const on of [false, true]) {
  KICK_BLOCKS.on = on;
  const n: Record<string, number> = {}, add = (k: string, x = 1) => (n[k] = (n[k] ?? 0) + x);
  for (let g = 1; g <= games; g++) {
    const s = new CareerSession(footAsk(pack, "LB", g, "full"), { kicks: true, blocks: true }), rng = makeRng(g);
    s.arcade = [0, 0];
    for (let b = s.next(), i = 0; b && i < 400; b = s.next(), i++) s.done(autoDown(b.down, 0.6, rng));
    add("points", s.game.score[0] + s.game.score[1]);
    for (const p of s.game.plays) if (["fg", "fgx", "xp", "xpx", "punt"].includes(p.k)) add(p.k), p.blk && add(`blocked ${p.k}`);
  }
  const f = n["fg"]! + n["fgx"]!, x = n["xp"]! + (n["xpx"] ?? 0);
  console.log(`COUNT blocks ${on ? "on" : "off"}, ${games} games: field goals ${((100 * n["fg"]!) / f).toFixed(1)}% of ${f}, extra points ${((100 * n["xp"]!) / x).toFixed(1)}% of ${x}, punts ${n["punt"]}, blocked: ${n["blocked fgx"] ?? 0} field goals, ${n["blocked xpx"] ?? 0} extra points, ${n["blocked punt"] ?? 0} punts; points a game ${(n["points"]! / games).toFixed(1)}`);
}
