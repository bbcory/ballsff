// Career basketball's "Just the moments", today (stretches of clock) and as single trips (engine/trips.ts): seconds with the ball, defending, without it, dead; his points,
// assists and rebounds, who wins, and how the game stood.   bun scripts/gameday/career-trips.ts <PG,SF,C> <ordinary|sharp> <first> <games> [today,trips]
import { readFileSync } from "node:fs";
import type { CareerPos } from "@/lib/career/contract";
import { act, askFor, newCareer, simGame, type Kit } from "@/lib/career/core";
import { blankBuild } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { HZ, toPlayer } from "@/lib/rebuild/nba/play/sim";
import { mePlayer } from "@/lib/career/nba/engine/made-up";
import { toGame } from "@/lib/career/nba/engine/player";
import { WholeThumb, type DefStyle, type OffStyle } from "@/lib/rebuild/nba/play/bot";
import { makeRng } from "@/lib/games/rng";
/* eslint-disable @typescript-eslint/no-explicit-any */
const k: Kit = { engine: (await import("@/lib/career/nba/engine")).engine!, world: (await import("@/lib/career/nba/world")).world!, scenes: [] };
(await import("@/lib/career/nba/world/league")).givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
const [list = "PG", thumb = "ordinary", first0 = "0", games0 = "8", ways = "today,trips"] = process.argv.slice(2);
// AT=97: a pro of about that overall, on a real team against real teams, what he scores in a season of these.
const AT = Number(process.env["AT"] ?? 0);
const data = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")), POS = ["PG", "SG", "SF", "PF", "C"];
const team = (t: number) => data.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((x: any, y: any) => y.mpg - x.mpg).slice(0, 10).sort((x: any, y: any) => POS.indexOf(x.p) - POS.indexOf(y.p)).map(toPlayer);
function star(pos: CareerPos, n: number): any {
  const at = POS.indexOf(pos), base = mePlayer(at, n % 3, 26), attrs = Object.keys(base.now), t = k.engine.tables[pos]!;
  let best = base.now, d = 99;
  for (let up = -30; up <= 40; up++) { const x = Object.fromEntries(attrs.map((q) => [q, Math.max(30, Math.min(99, base.now[q]! + up))])), e = Math.abs(t.overall(x) - AT); if (e < d) [best, d] = [x, e]; }
  const player = { ...base, open: true as const, now: best, ceil: best }, us = team((n * 7) % 30), them = team((n * 11 + 3) % 30);
  us[at] = toGame(player);
  const side = (i: number, roster: any) => ({ name: data.teams[i].ab, ab: data.teams[i].ab, c: "#111", c2: "#eee", ovr: 78, roster });
  return { sport: "nba", mode: "moments", level: "pro", seed: 900 + n, player, us: side((n * 7) % 30, us), them: side((n * 11 + 3) % 30, them), home: n % 2 === 0, role: { starter: true, share: 0.75 }, trust: 70, chem: 60 };
}

const S: Record<string, any> = {};
for (const pos of list.split(",") as CareerPos[]) for (let n = Number(first0); n < Number(first0) + Number(games0); n++) {
  const t = k.engine.tables[pos]!, i = Math.floor(n / 5), cut = t.pies!.sets.skill[i % t.pies!.sets.skill.length]!, body = t.pies!.sets.body[i % t.pies!.sets.body.length]!, roles = rolesOf(t);
  const build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, cut, body)), roles[i % roles.length]!);
  let s = newCareer(k, "nba", 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[i % 4]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 300 + i * 17, 1);
  // The (n mod 5)th game of his senior year.
  for (let g = 0; g < 40; g++) { const todo = k.world.now(s.world, s.player).todos.find((x) => x.kind === "game"); if (!todo || todo.id === `game:${n % 5}`) break; s = simGame(k, s, todo.id, { earn: true }).save; }
  void act;
  const ask = AT ? star(pos, n) : askFor(k, s, `game:${n % 5}`, "moments", { earn: true });
  for (const way of ways.split(",")) {
    const tune = { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true };
    const g: any = new CareerGame(ask, { ...tune, trips: way !== "today" }), rng = makeRng(n * 11 + 3), id = `${pos} ${way}`;
    const r = (S[id] ??= { games: 0, spells: 0, ball: 0, defend: 0, off: 0, dead: 0, wait: [], pts: 0, reb: 0, ast: 0, min: 0, won: 0, us: 0, them: 0, handPts: 0, handAst: 0, handReb: 0, grade: 0, none: 0, trips: { off: [0, 0], ask: [0, 0], def: [0, 0] }, close: 0 });
    while (g.carry()) {
      const h = g.hoop, bot = new WholeThumb(h, g.side, rng, thumb as OffStyle, (thumb === "sharp" ? "sharp" : "ordinary") as DefStyle); let q = 0, had = 0, before = -1; const kindNow = g.now.k;
      r.spells++;
      for (; q < 60 * 240; q++) {
        bot.press();
        const over = g.tick(), me = h.me();
        const kind = h.phase !== "live" ? "dead" : me && h.ball.state === "held" && h.ball.holder === me.i ? "ball" : me && me.side === 1 ? "defend" : "off";
        r[kind] += 1 / HZ; if (kind === "ball") { had++; if (before < 0) before = q / HZ; }
        if (over) break;
      }
      if (before >= 0) r.wait.push(before); else r.none++;
      if (way !== "today") { const c = r.trips[kindNow as "off"]; c[0]++; if (had) c[1]++; }
      g.settle();
    }
    const res = g.result(), b = g.byHand;
    r.games++; r.pts += res.stats.pts; r.reb += res.stats.reb; r.ast += res.stats.ast; r.min += res.stats.min; r.won += res.won ? 1 : 0; r.us += res.score[0]; r.them += res.score[1]; r.handPts += b.pts; r.handAst += b.ast; r.handReb += b.orb + b.drb; r.grade += res.grade;
  }
}
for (const [id, r] of Object.entries(S)) console.log("JSON " + JSON.stringify({ id, thumb, ...r }));
for (const [id, r] of Object.entries(S)) { const T = r.ball + r.defend + r.off + r.dead, f = (x: number, d = 1) => (x / r.games).toFixed(d); console.log(`${id} ${thumb}: ${r.games} games, ${f(r.spells)} spells, ${f(T, 0)} s: ball ${f(r.ball)} (${((100 * r.ball) / T).toFixed(0)}%), defending ${f(r.defend)}, without ${f(r.off)}, dead ${f(r.dead)} | first has it after ${(r.wait.reduce((a: number, x: number) => a + x, 0) / Math.max(1, r.wait.length)).toFixed(1)} s, not at all in ${r.none} spells | ${f(r.pts)} pts ${f(r.reb)} reb ${f(r.ast)} ast in ${f(r.min)} min (by hand ${f(r.handPts)}/${f(r.handReb)}/${f(r.handAst)}), grade ${f(r.grade, 0)}, won ${((100 * r.won) / r.games).toFixed(0)}% ${f(r.us, 0)}-${f(r.them, 0)}${!id.includes("today") ? ` | trips with the ball: his ${r.trips.off.join("/")}, asked ${r.trips.ask.join("/")}, defense ${r.trips.def.join("/")}` : ""}`); }
process.exit(0);
