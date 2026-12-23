/** Draft calibration (HANDOFF.md "Draft calibration"): bun src/lib/career/nfl/world/scripts/draft-check.ts POS [careers] [unused] [first seed]. One JSON line a career. */
import { readFileSync } from "node:fs";
import { engine } from "../../engine/index.ts";
import { footballWorld, setPack } from "../world.ts";
import { setGrowthScale } from "../sim.ts";
import { makeLeague } from "../pro.ts";
import { enterClass, runDraft } from "../draft.ts";
import { act, newCareer, reply, simGame, ovrOf } from "../../../core.ts";
import { place } from "../../../math.ts";
import { CHARACTER_BADGES } from "../../../character.ts";
import { loadScenes } from "../../../story/index.ts";
const [pos, nS, gsS, from] = process.argv.slice(2); const N = Number(nS ?? 20); setGrowthScale(Number(gsS ?? 4));
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const base = makeLeague(pack, 1, 2027);
setPack(null);
const k: any = { engine: { ...engine!, badges: [...engine!.badges, ...CHARACTER_BADGES] }, world: footballWorld, scenes: await loadScenes("nfl", footballWorld.scenes) };
const t = engine!.tables[pos as "WR"]!;
const origins = ["bluechip", "smalltown", "latebloomer", "coachkid"];
for (let i = 0; i < N; i++) {
  const seed = Number(from ?? 100) + i;
  let s = newCareer(k, "nfl", 0, { first: "T", last: "P", num: "7", town: "Morristown", origin: origins[i % 4]!, build: t.starters[i % t.starters.length]!.build, look: {} as any, gear: {} }, 2023, seed, 0);
  let res: any = null;
  for (let j = 0; j < 3000; j++) {
    while (s.story.queue.length) s = reply(k, s, s.story.queue[0]!.id, s.story.queue[0]!.choices?.[j % (s.story.queue[0]!.choices?.length || 1)]?.id);
    const now = k.world.now(s.world, s.player); const todo = now.todos[0]; if (!todo) break;
    if (todo.id === "pre:league") { const w: any = structuredClone(s.world); w.pro = { league: structuredClone(base), t: -1, seasons: 0, chose: [], filed: [], seen: [], phase: "season", decided: [], starts: {} }; enterClass(w, w.pro.league, s.player, w.injuries ?? 0); s = { ...s, world: w }; continue; }
    if (todo.id === "pre:draft") { const w: any = structuredClone(s.world); const L = w.pro.league; enterClass(w, L, s.player, w.injuries ?? 0); res = runDraft(w, L, s.player, w.seed); break; }
    const years = k.world.history(s.world).filter((l: any) => l.stage === "college").length;
    const o = todo.options?.filter((x: any) => !x.locked) ?? [];
    const pick = o.find((x: any) => x.id === "declare") && years >= 3 ? "declare" : todo.id === "c:next" ? "stay" : o[0]?.id;
    s = todo.kind === "game" ? simGame(k, s, todo.id).save : act(k, s, todo.id, { ...(pick ? { option: pick } : {}), ...(todo.kind === "drill" || todo.kind === "combine" ? { score: 65 } : {}) }).save;
    const a = [...Object.keys(s.player.now)].sort((x, y) => (s.player.ceil[y]! - s.player.now[y]!) - (s.player.ceil[x]! - s.player.now[x]!));
    for (let n = 0; s.player.points >= 1 && n < 40; n++) s = { ...s, player: place(s.player, a[n % 6]!) };
  }
  const hist = k.world.history(s.world).filter((h: any) => h.stage === "college");
  console.log(JSON.stringify({ pos, seed, origin: origins[i % 4], ovr: ovrOf(k, s.player), starts: hist.map((h: any) => h.gs).join("/"), school: (s.world as any).col?.ab, pick: res?.at ?? null, round: res?.round ?? null }));
}
