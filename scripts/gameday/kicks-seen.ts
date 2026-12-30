/** Kicks of a career game, and which of them he sees: bun scripts/gameday/kicks-seen.ts QB 10 full|moments [old] ("old": a game begun before the coach kicked). */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { autoDown } from "@/lib/career/nfl/engine/auto";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { footAsk } from "../film/ask";
const [pos = "QB", games = "10", mode = "full", old] = process.argv.slice(2), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const t: Record<string, number> = {}, add = (k: string, n = 1) => (t[k] = (t[k] ?? 0) + n), KIND: Record<string, string> = { punt: "punt", fg: "field goal", fgx: "field goal", xp: "extra point", xpx: "extra point", ko: "kickoff" };
let none = 0;
for (let n = 1; n <= +games; n++) {
  const s = new CareerSession(footAsk(pack, pos as never, n, mode as never), { kicks: !old }), rng = makeRng(n);
  s.arcade = [0, 0];
  let before = 0;
  const now = (ks: readonly { kind: string; ours: boolean }[]) => ks.forEach((k) => add(`now seen, ${k.ours ? "ours" : "theirs"}: ${KIND[k.kind]}`));
  for (let b = s.next(), i = 0; b && i < 400; b = s.next(), i++) {
    if (b.kick) before++, add(`before seen, ${b.kick.ours ? "ours" : "theirs"}: ${KIND[b.kick.kind]}`);
    now(b.kicks ?? []);
    add("now told: kickoff", b.since.filter((x) => /kicked off|onside kick/.test(x)).length);
    s.done(autoDown(b.down, 0.6, rng));
  }
  if (s.lastKick) before++, add(`before seen, ${s.lastKick.ours ? "ours" : "theirs"}: ${KIND[s.lastKick.kind]}`);
  now(s.lastKicks);
  if (!before) none++;
  for (const p of s.game.plays) if (KIND[p.k]) add(`in the game, ${p.o === s.side ? "ours" : "theirs"}: ${KIND[p.k]}`);
}
console.log(`COUNT ${pos} ${mode} ${old ?? "new"} ${games} games, before: ${none} games without one. ` + Object.entries(t).sort().map(([k, v]) => `${k} ${v}`).join(" | "));
