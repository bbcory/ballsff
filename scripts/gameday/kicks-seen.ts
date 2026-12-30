/** How many kicks of a career game he sees or is told of: bun scripts/gameday/kicks-seen.ts QB 6 */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { autoDown } from "@/lib/career/nfl/engine/auto";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { footAsk } from "../film/ask";
const [pos = "QB", games = "6"] = process.argv.slice(2), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const t: Record<string, number> = {}, add = (k: string, n = 1) => (t[k] = (t[k] ?? 0) + n);
for (let n = 1; n <= +games; n++) {
  const s = new CareerSession(footAsk(pack, pos as never, n, "full"), { kicks: true }), rng = makeRng(n);
  s.arcade = [0, 0];
  for (let b = s.next(), i = 0; b && i < 400; b = s.next(), i++) {
    if (b.kick) add("seen before (straight after his down)");
    for (const k of b.kicks ?? []) add(`seen now: ${k.ours ? "ours" : "theirs"} ${k.kind}`);
    add("kickoffs told", b.since.filter((x) => /kick(ed off)?/.test(x)).length);
    s.done(autoDown(b.down, 0.6, rng));
  }
  for (const p of s.game.plays) if (["punt", "fg", "fgx", "xp", "xpx", "ko"].includes(p.k)) add(`in the game: ${p.k}`);
}
console.log(pos, games, "games, per game:", Object.fromEntries(Object.entries(t).sort().map(([k, v]) => [k, +(v / +games).toFixed(1)])));
