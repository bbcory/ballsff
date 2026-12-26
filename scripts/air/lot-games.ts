/** Step 1 of slice E counted in the Lot's own games, by team: he is the receiver on every down of his team, the teammate who throws throws when he would (lot/game.ts), their
 *  head calls the cover and moves its free man as it does at its level, the corner on him is the Lot's own. What becomes of the balls thrown to him, for each thumb.
 *  bun scripts/air/lot-games.ts <team id | all> [balls a cell]      A count, nothing else: the engine and the Lot are asked exactly as the game asks them, with air at 1. */
import { makeRng } from "../../src/lib/games/rng";
import { setParkField } from "../../src/lib/park/field";
import { LotGame } from "../../src/lib/park/football/lot/game";
import { PARK_PLAYS } from "../../src/lib/park/football/plays";
import { FOOTBALL_TEAMS, footballTeam } from "../../src/lib/park/football/teams";
import { THUMBS } from "./goals";
setParkField("lot");
type Who = keyof typeof THUMBS | "off";
const WHO: Who[] = ["perfect", "good", "first", "off"], passes = PARK_PLAYS.filter((p) => p.play.kind === "pass" && p.id !== "pitch");
const N = Number(process.argv[3]) || 200, ids = process.argv[2] && process.argv[2] !== "all" ? [process.argv[2]] : FOOTBALL_TEAMS.map((t) => t.id);
const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1]! : 0);
for (const id of ids) for (const who of WHO) {
  const K: Record<string, number> = {}, byLook: Record<string, [number, number, number]> = {}, byNeed: Record<string, [number, number]> = {}, pn: Record<string, number> = {}, Y: number[] = [], apart: number[] = [];
  let balls = 0, downs = 0, games = 0, n = 0, chest = 0, picks = 0, wins = 0, foes = 0, own = 0;
  for (let seed = 1; seed <= 400 && balls < N; seed++, games++) {
    const g = new LotGame(id, seed * 7919 + 11);
    for (let guard = 0; guard < 500 && !g.over && balls < N; guard++) {
      if (g.choosing) g.tryFor(1);
      const ours = g.ours, d = g.start(ours ? { play: passes[n % passes.length]!.id, mine: false } : undefined), s = d.down.sim;
      if (!ours || d.job !== "skill") { for (let i = 0; i < 2500 && !s.result; i++) { if (s.phase === "pre") s.snap(); g.step(); } g.finish(); continue; }
      downs++; n++;
      s.o.air = 1;
      const me = s.byId.get(g.me.id)!, r = makeRng(n * 31 + 5), t = who === "off" ? { sd: 0, short: 0.3, off: 0 } : THUMBS[who], press = 0.26 + r.normal() * t.sd, short = t.short + r.normal() * t.off, side = r.normal() * t.off;
      s.snap();
      let up = false, needs = "", z = 0, far = 0, took = false, his = false;
      for (let i = 0; i < 2500 && !s.result; i++) {
        const w = s.free, b = w?.ball;
        if (b && w) {
          needs = b.needs ?? "";
          if (who !== "off") {
            const left = b.aim.t - w.t, dx = b.aim.x + side - me.x, dy = b.aim.y - short - me.y, q = Math.min(1, Math.hypot(dx, dy) / Math.max(0.1, left) / 8.5 + 0.03), dist = Math.hypot(dx, dy) || 1;
            if (dist > 0.12) s.moveMe((dx / dist) * q, (dy / dist) * q); else s.moveMe(0, 0);
            if (!up && left <= press && b.needs !== "feet") (up = true), b.needs === "dive" ? s.leapOut() : s.leapUp();
          }
        }
        const bz = b?.z ?? 0;
        g.step();
        const f = s.free?.men[1];
        if (!took && f && s.free!.held === f.id) (took = true), (z = bz / f.tall), (far = Math.hypot(me.x - f.x, me.y - f.y)), (his = s.byId.get(f.id)?.man === me.id);
      }
      const res = s.result, thrown = !!needs, kind = !res ? "none" : res.kind === "pass" ? "caught" : res.kind === "int" ? "picked" : res.kind === "inc" && res.by ? "knocked" : res.kind === "inc" ? "grass" : res.kind;
      if (thrown && res?.target === me.id) {
        balls++;
        K[kind] = (K[kind] ?? 0) + 1;
        const l = (byLook[d.look] ??= [0, 0, 0]); l[0]++; if (kind === "caught") l[1]++; if (kind === "picked") l[2]++;
        const e = (byNeed[needs] ??= [0, 0]); e[0]++; if (kind === "caught") e[1]++;
        if (kind === "caught") Y.push(res.yards);
        if (kind === "picked") { picks++; pn[needs] = (pn[needs] ?? 0) + 1; if (z <= 0.86) chest++; apart.push(far); if (his) own++; }
        if (s.free!.men[1]) foes++;
      }
      g.finish();
    }
    if (g.over && g.g.score[0] > g.g.score[1]) wins++;
  }
  const team = footballTeam(id), pct = (a: number, b: number) => (b ? Math.round((a * 100) / b) : 0);
  console.log([`L${team.level} ${id}`.padEnd(10), who.padEnd(7), `balls ${balls} in ${downs} of his downs, ${games} games`,
    `| caught ${String(K.caught ?? 0).padStart(3)} (${pct(K.caught ?? 0, balls)}%) picked ${String(K.picked ?? 0).padStart(2)} knocked ${String(K.knocked ?? 0).padStart(2)} grass ${String(K.grass ?? 0).padStart(3)} | gain mid ${med(Y)}`,
    `| by their cover, balls/caught/picked: ${Object.entries(byLook).map(([k, v]) => `${k} ${v[0]}/${v[1]}/${v[2]}`).join(" ")}`,
    `| caught of thrown by what it asks: ${Object.entries(byNeed).map(([k, v]) => `${k} ${v[1]}/${v[0]}`).join(" ")}`,
    `| picks by what it asked of our man ${JSON.stringify(pn)}, at chest height ${chest}/${picks}, by his own man ${own}/${picks}, our man mid ${med(apart).toFixed(1)} yd away | a man on him in ${foes} of ${balls}`].join(" "));
}
