/** Late years: how long careers last and how they end.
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
const SPORT = process.argv[2] as "nfl" | "nba";
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));

/** The arcade look on, as the site admin has it: the later chapters load only then. */
const withArcade = async <T>(f: () => Promise<T>): Promise<T> => {
  const g = globalThis as any, m = new Map([["bb-arcade", "1"]]);
  g.window = { location: { hostname: "localhost", search: "" }, localStorage: { getItem: (x: string) => m.get(x) ?? null, setItem: (x: string, v: string) => m.set(x, v), removeItem: (x: string) => m.delete(x) } };
  try { return await f(); } finally { delete g.window; }
};
const HT: any = await import("../../src/lib/career/hard-truths");
if (process.argv[4] === "off") (HT.ROSTER.on = false), (HT.STREAKS.on = false);
const engine: any = (await import(`../../src/lib/career/${SPORT}/engine/index.ts`)).engine, WM: any = await import(`../../src/lib/career/${SPORT}/world/index.ts`);
if (SPORT === "nfl") {
  await WM.ready().catch(() => {});
  (await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json"));
} else (await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
{ const m = new Map([["bb-arcade", "1"]]); (globalThis as any).window = { location: { hostname: "localhost", search: "" }, localStorage: { getItem: (x: string) => m.get(x) ?? null, setItem: (x: string, v: string) => m.set(x, v), removeItem: (x: string) => m.delete(x) } }; }
const k: Kit = { engine, world: WM.world, scenes: (process.argv[5] ? [] : await loadScenes(SPORT, WM.world.scenes)) as never, ...(process.argv[5] ? {} : { tale: await loadPacks(SPORT) }) };
const { CAREER_POSITIONS } = await import("../../src/lib/career/contract");
for (const spec of process.argv[3]!.split(",")) {
  const [pos, nn] = spec.split(":") as [string, string]; const n = Number(nn);
  const tb = k.engine.tables[pos as "PG"]!;
  const build = tb.fill(blankBuild(tb, undefined, pieOf(tb, tb.pies.sets.skill[(n * 5 + 1) % tb.pies.sets.skill.length]!, tb.pies.sets.body[n % tb.pies.sets.body.length]!)));
  let s: any = newCareer(k, SPORT, 0, { first: "Andre", last: "Vale", num: "7", town: "Harlan", origin: k.world.origins[0]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, shape: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, tattoos: {} } as any, gear: {} }, 2026, 9000 + n * 17 + pos.length * 101 + pos.charCodeAt(0), 0, true);
  let cuts: number[] = [], backs: number[] = [], doubts: number[] = [], says = 0, free = false;
  const outs: number[] = [];
  const ovrs: number[] = []; let last = "", stuck = 0, lastAge = 0, first = 0, camp = 0, lastSaid = 0, end = "", why = "stopped";
  for (let i = 0; i < 12000; i++) {
    for (let g = 0; g < 80 && s.story.queue.length; g++) { const q = s.story.queue[0]; const on = (q.choices ?? []).filter((c: any) => !/last|done|goodbye|retir|that was|walk away/i.test(`${c.id} ${c.label ?? c.text ?? ""}`)); const c = on.length ? on : q.choices; s = reply(k, s, q.id, c?.[(n + i) % c.length]?.id); }
    const x = k.world.now(s.world, s.player) as any;
    if (x.stage === "retired") { why = "retired"; break; }
    { const f = s.facts as any[]; const c = f.filter((q) => q.k === "cut").length, d = f.filter((q) => q.k === "roster.doubt").length; if (c > cuts.length) { cuts.push(s.player.age); free = true; } if (d > doubts.length) doubts.push(s.player.age); if (free && f.slice(f.map((q) => q.k).lastIndexOf("cut")).some((q) => q.k === "team")) { backs.push(s.player.age); free = false; } says = Math.max(says, 0); }
    if (((s.world as any).stand?.outs ?? 0) > outs.length) outs.push(s.player.age);
    const td = x.todos.find((q: any) => q.id !== "skip");
    if (!td) { why = "nothing to do"; break; }
    if (td.id === "retire" || td.id === "p:retire") {
      const age = SPORT === "nba" ? s.player.age + 1 : s.player.age, note = String(td.note);
      end = `${td.title} / ${note}`; ovrs.push((await import("../../src/lib/career/core")).ovrOf(k, s.player));
      if (!first && /trainer/.test(note)) first = age;
      if (!camp && /has a camp in it/.test(note)) camp = age;
      if (!lastSaid && td.options.some((o: any) => o.label === "One last season")) lastSaid = age;
    }
    try {
      if (td.kind === "game") {
        if (x.stage === "pro") lastAge = s.player.age;
        s = beforeGame(k, s, td.id); const ask = askFor(k, s, td.id, "sim", {} as never) as any;
        s = finishGame(k, s, td.id, ask, k.world.sim(ask), { show: true }).save;
      } else { const open = (td.options ?? []).filter((o: any) => !o.locked); const go = td.id === "retire" || td.id === "p:retire" ? (open.find((o: any) => o.id === "play") ?? open[0]) : open[stuck > 3 ? stuck % Math.max(1, open.length) : 0]; s = act(k, s, td.id, { option: go?.id, score: 70 } as never, { show: true }).save; }
    } catch (e) { why = "error " + td.id + " " + String(e).slice(0, 120); break; }
    const key = td.id + x.stage; stuck = key === last ? stuck + 1 : 0; last = key; if (stuck > 60) { why = "stuck at " + td.id; break; }
  }
  const w = s.world as any, pro = w.hist.filter((h: any) => h.stage === "pro");
  console.log("n", SPORT, pos, n, "|", why, "| pro", pro.length, "| last played at", lastAge, "| trainer from", first || "-", "| camp", camp || "-", "| said last", lastSaid || "-", "| late teams", pro.slice(-4).map((h: any) => `${h.ab}:${h.gp}`).join(" "), "| hof", w.hof?.pts ?? "-", "| letgo", outs.join(",") || "-", "| stand", JSON.stringify(w.stand ?? {}), "| st/g", `${pro.reduce((a: number, h: any) => a + h.gs, 0)}/${pro.reduce((a: number, h: any) => a + h.gp, 0)}`, "| doubt", doubts.join(",") || "-", "| cut", cuts.join(",") || "-", "| back", backs.join(",") || "-", "| ovr", ovrs.join(","), "| end:", end.slice(0, 110));
}
process.exit(0);
