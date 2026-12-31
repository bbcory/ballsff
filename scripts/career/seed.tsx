// Puts a career or a franchise on this "phone" for the timing page (real.tsx), then says so in the title. ?what=career|franchise&sport=nfl|nba
import { act, newCareer } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { blankBuild, settle } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { cardOf, writeCareer } from "@/lib/career/store";
import type { CareerSport } from "@/lib/career/contract";
import "@/lib/rebuild/nba/wire";
import { newSave } from "@/lib/rebuild/nba/league";
import { simDay, userGameToday } from "@/lib/rebuild/nba/season";
import { loadNbaPack, writeNbaSave } from "@/lib/rebuild/nba/store";

const q = new URLSearchParams(location.search);
localStorage.setItem("bb-arcade", "1");
if (q.get("what") === "franchise") {
  const save = newSave(await loadNbaPack(), { slot: 0, team: 6, seed: 7, start: "opening" });
  for (let i = 0; i < 40 && !userGameToday(save); i++) simDay(save);
  await writeNbaSave(save);
  document.title = userGameToday(save) ? "seeded" : "no game";
} else {
  const sport = (q.get("sport") ?? "nfl") as CareerSport;
  const kit = (await loadKit(sport))!;
  const pos = sport === "nba" ? "SG" : "WR";
  const t = kit.engine.tables[pos]!;
  const pie = t.pies.sets.skill[0] ? pieOf(t, t.pies.sets.skill[0], t.pies.sets.body.at(-1)!) : undefined;
  const look = { skin: "#8d5a3b", head: "a", face: {}, hair: { style: "short", color: "#1d1512" }, beard: { style: "none", color: "#1d1512" }, shape: {}, tattoos: {} };
  const save = newCareer(kit, sport, 0, { first: "Jay", last: "Rivers", num: "7", town: "Akron", origin: kit.world.origins[0]!.id, build: settle(t, blankBuild(t, undefined, pie)), look: look as never, gear: { home: {} } }, 2026, 7, 1);
  // (Nobody waiting and nothing but the game, so its button is the next thing.)
  // (Whatever comes before the game is answered, so its button is the next thing and the seat is got ready.)
  let ready = save;
  for (let i = 0; i < 8; i++) {
    const t = kit.world.now(ready.world, ready.player).todos[0];
    if (!t || t.kind === "game") break;
    ready = act(kit, ready, t.id, (t.options?.[0] ? { option: t.options[0].id } : undefined) as never).save;
  }
  const next = kit.world.now(ready.world, ready.player).todos[0]?.kind;
  await writeCareer({ ...ready, story: { ...ready.story, queue: [] } }, cardOf(kit, ready, 71));
  document.title = next === "game" ? "seeded" : `next is ${next}`;
}
