/** Whole careers through the shared core, no screens: bun scripts/gameday/career-life.ts nfl|nba POS build seed [save.json at pro]. Prints one line a season, how long steps take, the save's size, and what the story did. */
import { readFileSync, writeFileSync } from "node:fs";
import { act, newCareer, ovrOf, reply, simGame, type Kit } from "../../src/lib/career/core";
import { CHARACTER_BADGES } from "../../src/lib/career/character";
import { place } from "../../src/lib/career/math";
import { loadScenes } from "../../src/lib/career/story";
import type { CareerSport } from "../../src/lib/career/contract";
const [sport, pos, build, seed, out] = [process.argv[2] as CareerSport, process.argv[3]!, Number(process.argv[4] ?? 0), Number(process.argv[5] ?? 11), process.argv[6]];
const E = await import(`../../src/lib/career/${sport}/engine/index.ts`);
const W = await import(`../../src/lib/career/${sport}/world/index.ts`);
if (sport === "nba") (await import("../../src/lib/career/nba/world/league")).givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
else {
  await new Promise((r) => setTimeout(r, 300));
  (await import("../../src/lib/career/nfl/world/world")).setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
}
const own = new Set(E.engine.badges.map((b: { id: string }) => b.id));
const k = { engine: { ...E.engine, badges: [...E.engine.badges, ...CHARACTER_BADGES.filter((b) => !own.has(b.id))] }, world: W.world, scenes: await loadScenes(sport, W.world.scenes) } as Kit;
const t = k.engine.tables[pos]!;
let s = newCareer(k, sport, 0, { first: "Darius", last: "Holloway", num: "4", town: "Morristown, TN", origin: k.world.origins[build % k.world.origins.length]!.id, build: t.starters[build % t.starters.length]!.build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#14100e" }, beard: { style: "none", color: "#14100e" }, shape: {}, tattoos: {} }, gear: {} }, sport === "nfl" ? 2023 : 2025, seed, 0);
let [slow, slowAt, scenes, big, last] = [0, "", 0, 0, ""];
const kinds: Record<string, number> = {};
let grades: number[] = [];
let saved = false;
for (let i = 0; i < 9000; i++) {
  const now = k.world.now(s.world, s.player);
  const line = `${now.season} ${now.stage}`;
  if (line !== last) {
    const g = grades.length ? Math.round(grades.reduce((a, b) => a + b, 0) / grades.length) : 0;
    const h = k.world.history(s.world).at(-1);
    if (last) console.log(`   ${grades.length} games, grade ${g}, ${h ? JSON.stringify(h.stats ?? {}).slice(0, 150) : ""}`);
    console.log(`${line} age ${s.player.age} ovr ${ovrOf(k, s.player)} wear ${Math.round(s.player.wear)} badges ${Object.values(s.player.badges).map((b) => b.tier).filter(Boolean).join("")} fans ${s.story.followers} team ${now.team?.ab ?? "-"}`);
    grades = []; last = line;
  }
  if (out && now.stage === "pro" && s.player.age >= 36 && now.todos.some((x) => x.options?.some((o) => o.id === "retire" || o.id === "done"))) writeFileSync(out.replace(".json", "-end.json"), JSON.stringify(s));
  // STOP=draft ends it on draft night, for looking at who gets picked where.
  if (now.stage === "pro" && process.env["STOP"] === "draft") break;
  if (now.stage === "pro" && !saved && out) { writeFileSync(out, JSON.stringify(s)); saved = true; }
  while (s.story.queue[0]) { const q = s.story.queue[0]; scenes++; kinds[q.id] = (kinds[q.id] ?? 0) + 1; s = reply(k, s, q.id, q.choices?.[i % q.choices.length]?.id); }
  const todo = now.todos[0];
  if (!todo) break;
  if (out && todo.kind === "contract" && s.player.age >= 25 && (todo.options ?? []).filter((x) => /year/.test(x.note ?? "")).length > 1) writeFileSync(out.replace(".json", "-deal.json"), JSON.stringify(s));
  const t0 = performance.now();
  if (todo.kind === "game") { const o = simGame(k, s, todo.id); grades.push(o.result.grade); s = o.save; }
  else {
    const o = todo.options?.filter((x) => !x.locked) ?? [];
    const years = k.world.history(s.world).filter((l) => l.stage === "college").length;
    const pickd = o.find((x) => x.id === "retire" || x.id === "done") && s.player.age >= 36 ? o.find((x) => x.id === "retire" || x.id === "done") : o.find((x) => x.id === "declare") && years >= (sport === "nfl" ? 3 : 1) ? o.find((x) => x.id === "declare") : todo.id === "stayin" ? o.find((x) => x.id === "in") : o[0];
    s = act(k, s, todo.id, { ...(pickd ? { option: pickd.id } : {}), ...(todo.kind === "drill" || todo.kind === "combine" ? { score: 65 } : {}) }).save;
  }
  const d = performance.now() - t0;
  if (d > slow) [slow, slowAt] = [d, `${line} ${todo.id}`];
  const a = [...Object.keys(s.player.now)].sort((x, y) => (s.player.ceil[y]! - s.player.now[y]!) - (s.player.ceil[x]! - s.player.now[x]!));
  for (let n = 0; s.player.points >= 1 && n < 40; n++) s = { ...s, player: place(s.player, a[n % 6]!) };
  if (i % 40 === 0) big = Math.max(big, JSON.stringify(s).length);
}
const pick = s.facts.filter((f) => /draft|hof|retire|undrafted/.test(f.k)).map((f) => `${f.k}:${f.v ?? ""}`);
console.log("facts", pick.join(" "), "| awards", s.facts.filter((f) => /award|title|allstar|probowl/.test(f.k)).length, "| scenes", scenes, "different", Object.keys(kinds).length, "| most repeated", Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x.join("×")).join(" "), "| slowest", Math.round(slow), "ms", slowAt, "| biggest save", (big / 1e6).toFixed(1), "MB");
