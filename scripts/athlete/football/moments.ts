/**
 * How often each big moment comes, and which celebration the stage would pick for it.   bun scripts/athlete/football/moments.ts [games] [good|average|masher] [before]
 * Whole online matches between modeled people (play/people.ts), picks as Stage.moods and Stage.beat make them.
 */
import { readFileSync } from "node:fs";
const kept = new Map([["bb-arcade", "1"]]);
Object.assign(globalThis, {
  window: { location: { hostname: "localhost", search: "?arcade=1" }, localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } },
  fetch: async (u: string) => new Response(readFileSync(`public${u}`)),
});
const { PACKS, want } = await import("../../../src/components/rebuild/athlete/packs");
const { PACKS: all } = await import("../../../src/components/rebuild/athlete/packs/index");
void PACKS;
await Promise.all(Object.keys(all).filter((p) => p.startsWith("nfl-")).map((p) => want(p as never)));
const { cheer, scoreMove } = await import("../../../src/components/rebuild/gameday/football-moves");
const { big3 } = await import("../../../src/components/rebuild/gameday/big-moments");
const two = await import("../../../src/components/rebuild/gameday/football-moves2");
const { autoDepth, lineupFrom } = await import("../../../src/lib/rebuild/depth");
const { playMatch } = await import("../../../src/lib/rebuild/play/people");
const { newSave, rosterOf } = await import("../../../src/lib/rebuild/season");
const { strHash } = await import("../../../src/lib/rebuild/util").catch(() => ({ strHash: (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0 }));

const N = Number(process.argv[2] ?? 5), KIND = (process.argv[3] ?? "average") as "average";
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const seen: Record<string, number> = {}, shown: Record<string, Record<string, number>> = {}, twice: Record<string, number> = {};
const stops: Record<string, number> = {};
const add = (o: Record<string, number>, k: string) => (o[k] = (o[k] ?? 0) + 1);
for (let g = 0; g < N; g++) {
  const nth = new Map<string, number>(), last = new Map<string, string>(), before: Record<string, string> = {};
  let party: string | undefined;
  playMatch(KIND, KIND, g, [L[(g * 3) % 32]!, L[(g * 7 + 5) % 32]!], { onDown: ({ sim, result: r, mine, m: match }: any) => {
    const loose = sim.events.includes("fumble") || /umble|Strip/.test(r.note ?? "");
    const togo = 10, off = (mine ? g & 1 : 1 - (g & 1)) as number;
    const fourth = !r.td && !["int", "fum"].includes(r.kind) && !match.over && match.poss !== off;
    const what = fourth ? "fourth-down stop" : r.td ? (r.defTd ? "touchdown (defense)" : "touchdown") : r.kind === "int" ? "pick" : r.kind === "fum" ? "fumble lost" : loose ? "fumble kept" : r.kind === "sack" ? "sack" : r.kind === "inc" && r.by ? "pass broken up" : r.by && r.yards <= 0 ? "stopped for nothing" : "";
    if (!what) return;
    add(seen, what);
    const id = r.td ? (r.target ?? sim.ball.held) : (r.by ?? sim.ball.held), e = sim.byId.get(id ?? "");
    if (!e || what === "fumble kept") return;
    const a = e.p.a ?? {}, m = { seed: strHash(e.id) % 100003, wt: e.p.wt || 210, agi: Math.max(a.agi ?? 65, a.elu ?? 60), pow: a.pow ?? 65 };
    const k = nth.get(e.id) ?? 0, when = Math.round(sim.o.los * 7) + togo * 131 + k * 977, was = last.get(e.id);
    nth.set(e.id, k + 3);
    const big = { "fourth-down stop": "fourth", pick: "pick", "fumble lost": "strip", sack: "sack", "pass broken up": "broken" }[what];
    const move = r.td ? (two.score2(m, when, was) ?? scoreMove(m, when, was, undefined)) : ((big && !process.argv.includes("before") ? big3(m, when, was, big as never, party) : null) ?? [0, 389, 778].map((x) => two.cheer2(m, when + x, was, "stop", sim.ball.held === e.id)).find((x) => process.argv.includes("before") || x !== party) ?? cheer(m, when, was, "stop"));
    last.set(e.id, move);
    if (!r.td) {
      if (move === party) add(twice, "any");
      party = move;
      add(stops, move);
    }
    add((shown[what] ??= {}), move);
    if (before[what] === move) add(twice, what);
    before[what] = move;
  } } as any);
}
console.log(`${N} games, ${KIND} players`);
for (const [k, n] of Object.entries(seen).sort((a, b) => b[1] - a[1])) console.log(`${k}: ${n} (${(n / N).toFixed(1)} a game)${twice[k] ? `, the same as the time before ${twice[k]} times` : ""}\n    ${Object.entries(shown[k] ?? {}).sort((a, b) => b[1] - a[1]).map(([m, c]) => `${m} ${c}`).join(", ")}`);
const total = Object.values(stops).reduce((a, b) => a + b, 0);
console.log(`everything on defense together: ${total} in ${N} games, ${Object.keys(stops).length} different ones, the commonest ${Math.round((100 * Math.max(...Object.values(stops))) / total)}% of them; the same twice running ${twice["any"] ?? 0} times`);
