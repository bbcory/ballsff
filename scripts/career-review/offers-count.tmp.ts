/**
 * A whole basketball career printed as one script: `bun scripts/career-review/script-out.ts <star|role|late> <seed> <out.txt>`.
 * Games are simmed. Runs of games nothing came of are one line. "star": lifted at the draft, signs again with his team. "role": asks for a trade twice. "late": hurt in year six.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { act, askFor, beforeGame, finishGame, newCareer, reply, type Kit } from "../../src/lib/career/core";
import { openTo } from "../../src/lib/career/form";
import { breakthrough, raiseMax, breakWorth } from "../../src/lib/career/math";
import { makeRng } from "../../src/lib/games/rng";
import { attrsOf, blankBuild, place } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { loadScenes } from "../../src/lib/career/story";
import { loadPacks } from "../../src/lib/career/tale/packs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const SPORT = "nfl" as const;
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));

/** The arcade look on, as the site admin has it: the later chapters load only then. */
const withArcade = async <T>(f: () => Promise<T>): Promise<T> => {
  const g = globalThis as any, m = new Map([["bb-arcade", "1"]]);
  g.window = { location: { hostname: "localhost", search: "" }, localStorage: { getItem: (x: string) => m.get(x) ?? null, setItem: (x: string, v: string) => m.set(x, v), removeItem: (x: string) => m.delete(x) } };
  try { return await f(); } finally { delete g.window; }
};
const engine: any = (await import(`../../src/lib/career/${SPORT}/engine/index.ts`)).engine, WM: any = await import(`../../src/lib/career/${SPORT}/world/index.ts`);
if (SPORT === "nfl") {
  await WM.ready().catch(() => {});
  (await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json"));
} else (await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
{ const m = new Map([["bb-arcade", "1"]]); (globalThis as any).window = { location: { hostname: "localhost", search: "" }, localStorage: { getItem: (x: string) => m.get(x) ?? null, setItem: (x: string, v: string) => m.set(x, v), removeItem: (x: string) => m.delete(x) } }; }
const k: Kit = { engine, world: WM.world, scenes: await loadScenes(SPORT, WM.world.scenes), tale: await loadPacks(SPORT) };
// Counts high school: for every position and seed, his thumb (lazy, ordinary, good, great) or everything simmed.
const POS = ["QB", "RB", "WR", "TE", "LB", "EDGE", "CB", "S"] as const;
const WAYS: [string, number | null][] = [["simmed", null], ["lazy", 0.15], ["ordinary", 0.5], ["good", 0.75], ["great", 0.97]];
const SEEDS = Number(process.env.SEEDS ?? 40);
const rows: Record<string, any[]> = {}, did: Record<string, Record<string, number>[]> = {};
const P = await import("../../src/lib/career/prospect");
P.OFFERS_NEW.on = !!process.env.NEW;
// Seasons by the box score: `d` is how far over an ordinary night every game lands (prospect.ts didOf), `win` how often they win.
const SCH = await import("../../src/lib/career/nfl/world/schools");
const TOP = new Set([...SCH.schoolsIn(2027)].sort((a, b) => b.p - a.p).slice(0, 10).map((x) => x.ab));
const boxFor = (pos: string, d: number): Record<string, number> => {
  if (d >= 2) return pos === "QB" ? { pyd: 500, ptd: 7, cmp: 28, att: 34, ryd: 40, snaps: 55 } : pos === "RB" || pos === "WR" || pos === "TE" ? { ryd: 180, recyd: 160, rec: 9, rtd: 3, rectd: 2, car: 18, tgt: 10, snaps: 55 } : { tkl: 14, sack: 3, tfl: 4, dint: 2, pd: 4, ff: 1, snaps: 55 };
  if (d < 0) return pos === "QB" ? { pyd: 120, ptd: 0, int: 2, cmp: 9, att: 24, snaps: 55 } : pos === "RB" ? { ryd: 40, car: 14, fum: 1, snaps: 55 } : pos === "WR" || pos === "TE" ? { recyd: 18, rec: 2, tgt: 7, drop: 2, snaps: 55 } : { tkl: 2, allow: 4, snaps: 55 };
  const par = P.didOf as any;
  const unit = pos === "QB" ? "pyd" : pos === "RB" ? "ryd" : pos === "WR" || pos === "TE" ? "recyd" : "tkl";
  let v = 0;
  while (par("nfl", pos, { [unit]: v }) < d && v < 900) v += unit === "tkl" ? 0.5 : 5;
  return { [unit]: v, snaps: 55 };
};
const SEASON: Record<string, [number, number, number]> = { great: [2, 0.9, 0.5], "very good": [1, 0.75, 0.5], ordinary: [0, 0.5, 0.5], poor: [-1, 0.25, 0.5], "lazy 500/7": [2, 0.9, 0.15] };
WAYS.length = 0;
WAYS.push(["all simmed", null], ["lazy thumb", 0.15], ["great", 0.5], ["very good", 0.5], ["ordinary", 0.5], ["poor", 0.5], ["lazy 500/7", 0.15]);
for (const pos of POS) for (const [way, at] of WAYS) for (let n = 1; n <= SEEDS; n++) {
  const t = k.engine.tables[pos as "QB"]!;
  const build = t.fill(blankBuild(t, undefined, pieOf(t, t.pies.sets.skill[(n * 5 + 1) % t.pies.sets.skill.length]!, t.pies.sets.body[n % t.pies.sets.body.length]!)));
  let s: any = newCareer(k, "nfl", 0, { first: "Andre", last: "Vale", num: "7", town: "Harlan", origin: "open", build, look: { skin: "#8d5524", head: "a", face: {}, shape: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, tattoos: {} } as any, gear: {} }, 2026, 9000 + n * 17, 0, true);
  const rng = makeRng(n * 977 + pos.length), hand = k.engine.growth.hand!.of[pos as "QB"]!;
  for (let i = 0; i < 60; i++) {
    for (let g = 0; g < 80 && s.story.queue.length; g++) { const q = s.story.queue[0]; s = reply(k, s, q.id, q.choices?.[0]?.id); }
    const x = k.world.now(s.world, s.player) as any;
    if (x.stage !== "hs") break;
    const td = x.todos[0];
    if (!td || td.id === "hs:sign" || td.id === "hs:walkon" || td.id === "hs:top3") break;
    if (td.kind === "game") {
      s = beforeGame(k, s, td.id);
      const ask = askFor(k, s, td.id, "sim", {} as never);
      let r: any = k.world.sim(ask);
      if (at !== null) {
        const h = Math.max(0, Math.min(1, at + rng.normal() * 0.1)), [lazy, good] = hand;
        r = { ...r, mode: "moments", hand: { v: lazy + (good - lazy) * h, n: 60 }, grade: Math.max(20, Math.min(99, r.grade + (h - 0.5) * 24)) };
      }
      const plan = SEASON[way];
      if (plan) {
        const won = rng.next() < plan[1], stats = boxFor(pos, plan[0]);
        r = { ...r, won, score: won ? [35, 17] : [14, 31], stats };
        if (r.box) r.box = { ...r.box, us: r.box.us.map((x: any) => (x.me ? { ...x, stats } : x)) };
      }
      (did[`${pos}:${way}`] ??= []).push({ ...r.stats, won: r.won ? 1 : 0 });
      s = finishGame(k, s, td.id, ask, r, { show: true }).save;
    } else s = act(k, s, td.id, { option: td.options?.find((o: any) => !o.locked)?.id, score: 70 } as never, { show: true }).save;
  }
  const hs = s.world.hs ?? s.world.world?.hs;
  if (!hs) continue;
  (rows[way] ??= []).push({ pos, stars: Math.round(Math.max(2, Math.min(5, hs.stars))), offers: hs.offers.length, elite: hs.offers.filter((ab: string) => TOP.has(ab)).length });
}
for (const [way, list] of Object.entries(rows)) {
  const share = (n: number) => `${n}*:${Math.round((100 * list.filter((x) => x.stars === n).length) / list.length)}%`;
  const o = list.map((x) => x.offers).sort((a, b) => a - b);
  const e = list.map((x) => x.elite).sort((a, b) => a - b);
  console.log(way.padEnd(11), "top-ten schools: mid", e[e.length >> 1], "any:", `${Math.round((100 * e.filter((n) => n > 0).length) / e.length)}%`, "|", list.length, share(2), share(3), share(4), share(5), "offers min/mid/max", o[0], o[o.length >> 1], o.at(-1));
}
process.exit(0);
