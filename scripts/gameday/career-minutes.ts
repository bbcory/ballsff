/**
 * Career basketball: how much of his own game does he play, and what does playing it do to his numbers?
 *   bun scripts/gameday/career-minutes.ts <hs|college|pro> <POS> <games> [thumb ordinary|sharp] [build] [years into the pros]
 * Walks one career to that level, then for each of the next games plays the SAME game twice, by the league's own sim and by a
 * thumb (Full; MOMENTS=1 for Moments), and books the simulated one so both always start from the same place.
 * OFF=1 without the arcade rules. SHIFTS=0 the old Full (the last 150 seconds of each run) under the arcade rules.
 */
import { readFileSync } from "node:fs";
import { act, askFor, newCareer, ovrOf, reply, simGame, type Kit } from "../../src/lib/career/core";
import { CHARACTER_BADGES } from "../../src/lib/career/character";
import { place } from "../../src/lib/career/math";
import { loadScenes } from "../../src/lib/career/story";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { CareerGame } from "../../src/lib/career/nba/engine/game";
import { givePack } from "../../src/lib/career/nba/world/league";
import { mePlayer } from "../../src/lib/career/nba/engine/made-up";
import * as E from "../../src/lib/career/nba/engine/index";
import * as W from "../../src/lib/career/nba/world/index";

const [level, pos, N, thumb, build, years] = [process.argv[2]!, process.argv[3] ?? "SF", Number(process.argv[4] ?? 12), (process.argv[5] ?? "ordinary") as "ordinary" | "sharp", Number(process.argv[6] ?? 0), Number(process.argv[7] ?? 1)];
const [arcade, shifts, mode] = [!process.env["OFF"], process.env["SHIFTS"] !== "0", process.env["MOMENTS"] ? "moments" : "full"] as const;
const earn = { earn: arcade && shifts };
givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
const own = new Set(E.engine.badges.map((b) => b.id));
const k = { engine: { ...E.engine, badges: [...E.engine.badges, ...CHARACTER_BADGES.filter((b) => !own.has(b.id))] }, world: W.world, scenes: await loadScenes("nba", W.world.scenes) } as unknown as Kit;
const t = k.engine.tables[pos]!;
let s = newCareer(k, "nba", 0, { first: "Darius", last: "Holloway", num: "4", town: "Morristown, TN", origin: k.world.origins[build % k.world.origins.length]!.id, build: t.starters[build % t.starters.length]!.build, look: mePlayer(1).look, gear: mePlayer(1).gear }, 2026, 11, 0);
const KEYS = ["min", "pts", "reb", "ast", "stl", "blk", "tov", "fgm", "fga", "tpm", "tpa", "fta", "pf"];
type Row = Record<string, number>;
const sum: { sim: Row; hand: Row } = { sim: {}, hand: {} };
const add = (r: Row, o: Row) => Object.entries(o).forEach(([a, b]) => (r[a] = (r[a] ?? 0) + b));
const ups = (g: { group: string; amount: number }[]) => g.reduce((a, b) => a + b.amount, 0);
const real: number[] = [];
const most = { pts: 0, reb: 0, ast: 0 };
let n = 0;
let share = 0;
let starts = 0;
/** Trips his team had with him out there and a thumb on him, and how many he finished (a shot, a turnover, the line). */
let trips = 0;
let his = 0;
let most0 = 0;
let began = -1;
for (let i = 0; i < 6000 && n < N; i++) {
  while (s.story.queue[0]) s = reply(k, s, s.story.queue[0].id, s.story.queue[0].choices?.[0]?.id);
  const now = k.world.now(s.world, s.player);
  const todo = now.todos[0];
  if (!todo) break;
  if (now.stage === level && began < 0) began = now.season;
  const there = now.stage === level && now.season >= began + (level === "pro" ? years : 0);
  if (todo.kind === "game") {
    if (there) {
      const ask = askFor(k, s, todo.id, mode, earn);
      const o = simGame(k, s, todo.id, earn);
      const game = new CareerGame(ask, { ...(arcade ? { arcade: true, sharp: true, flow: true, plays: true, stunts: true } : {}), ...(arcade && shifts ? { shifts: true } : {}) } as never);
      let steps = 0;
      const rng = makeRng(ask.seed + 5);
      while (game.carry()) {
        const w = new WholeThumb(game.hoop!, game.side, rng, thumb, thumb);
        let [guard, was] = [0, -1];
        do {
          w.press();
          steps++;
          const h = game.hoop!;
          if (h.trips !== was) (was = h.trips), h.offTeam === game.side && trips++;
        } while (!game.tick() && guard++ < 200_000);
        game.settle();
      }
      const r = game.result();
      if (process.env["EACH"]) {
        const b = askFor(k, s, todo.id, mode).role;
        const m = (s.world as { mins?: { v: number; sim?: number } }).mins;
        console.log(`  ${n + 1}: ${ask.role.starter ? "starts" : "bench "} share ${ask.role.share} (by rating ${ask.role.base}, without earning ${b.share} ${b.starter ? "starts" : "bench"}), earned ${m?.v ?? 0}, usual ${m?.sim ?? "-"}, trust ${ask.trust} | sim grade ${o.result.grade} in ${o.result.stats["min"]}, played ${r.stats["min"]} min`);
      }
      his += game.byHand.fga + game.byHand.tov + game.byHand.fta * 0.44;
      most0 += game.ball.most;
      n++;
      share += ask.role.share;
      starts += +ask.role.starter;
      real.push(steps / 3600);
      add(sum.sim, { ...o.result.stats, us: o.result.score[0], them: o.result.score[1], won: +o.result.won, grade: o.result.grade, grow: ups(o.result.growth), xp: Object.values(o.result.badgeXp).reduce((a, b) => a + b, 0), wear: o.result.wear } as Row);
      add(sum.hand, { ...r.stats, us: r.score[0], them: r.score[1], won: +r.won, grade: r.grade, grow: ups(r.growth), xp: Object.values(r.badgeXp).reduce((a, b) => a + b, 0), wear: r.wear, byhand: game.byHand.sec / 60 } as Row);
      for (const q of ["pts", "reb", "ast"] as const) most[q] = Math.max(most[q], r.stats[q]!);
      s = o.save;
    } else s = simGame(k, s, todo.id, earn).save;
  } else {
    const o = todo.options?.filter((x) => !x.locked) ?? [];
    const pick = o.find((x) => x.id === "declare") ?? o.find((x) => x.id !== "retire" && x.id !== "done");
    s = act(k, s, todo.id, { ...(pick ? { option: pick.id } : {}), ...(todo.kind === "drill" || todo.kind === "combine" ? { score: 65 } : {}) }).save;
  }
  const a = [...Object.keys(s.player.now)].sort((x, y) => s.player.ceil[y]! - s.player.now[y]! - (s.player.ceil[x]! - s.player.now[x]!));
  for (let m = 0; s.player.points >= 1 && m < 40; m++) s = { ...s, player: place(s.player, a[m % 6]!) };
}
const f = (x: number | undefined) => ((x ?? 0) / n).toFixed(1);
console.log(`${level} ${pos} build ${build}, overall ${ovrOf(k, s.player)}, ${n} games, started ${starts}, share ${(share / n).toFixed(2)}, thumb ${thumb}, ${mode}${arcade ? "" : ", today's rules"}${shifts ? "" : ", old stretches"}`);
for (const who of ["sim", "hand"] as const) {
  const r = sum[who];
  console.log(`  ${who === "sim" ? "simmed" : "played"}  ${KEYS.map((q) => `${q} ${f(r[q])}`).join(" ")} | ${f(r["us"])}-${f(r["them"])} won ${r["won"]} | grade ${f(r["grade"])} growth ${((r["grow"] ?? 0) / n).toFixed(2)} badges ${f(r["xp"])} wear ${f(r["wear"])}`);
}
real.sort((a, b) => a - b);
console.log(`  finishes ${Math.round((100 * his) / Math.max(1, trips))}% of his team's trips (his rating is worth at most ${Math.round((100 * most0) / n)}%)`);
console.log(`  by hand ${f(sum.hand["byhand"])} of ${f(sum.hand["min"])} minutes; real minutes of play ${real[0]?.toFixed(1)} / ${real[real.length >> 1]?.toFixed(1)} / ${real.at(-1)?.toFixed(1)} (least, middle, most); most in a game ${most.pts} pts ${most.reb} reb ${most.ast} ast`);
process.exit(0);
