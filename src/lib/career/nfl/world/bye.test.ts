/** What a week without a game is called in the playoffs: the round's own name, never "Week Wild Card round". */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { expect, it } from "vitest";
import { playoffSeeds } from "@/lib/rebuild/season";
import type { CareerSave } from "../../contract";
import { leagueMe, proTodos } from "./pro";
import type { NflWorld } from "./state";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const at = (week: number, top: boolean) => {
  const s = structuredClone(old["open: nfl skipped"]!), w = s.world as unknown as NflWorld, l = w.pro!.league, me = leagueMe(l, s.player)!;
  // (Nobody has played: the seeds are in some order all the same.)
  const seeds = Object.values(playoffSeeds(l));
  me.t = top ? seeds[0]![0]! : l.teams.findIndex((_, i) => !seeds.some((x) => x.includes(i)));
  me.st = "act";
  delete me.inj;
  w.pro!.phase = "season";
  l.week = week;
  l.schedule = l.schedule.filter((g) => g.week !== week);
  return proTodos(w, s.player)[0]!;
};
it("a week off in the season is a week", () => {
  expect(at(9, false)).toMatchObject({ title: "Week 9: no game", note: "A week off." });
});
it("the best team rests in the first round, and is told that it goes on", () => {
  const t = at(19, true);
  expect(t.title).toBe("Wild Card round: no game");
  expect(t.note).toContain("next round");
});
it("whoever is out is out, in every round", () => {
  expect(at(19, false)).toMatchObject({ title: "Wild Card round: no game", note: "Your season is over. The playoffs go on." });
  for (const [week, name] of [[20, "Divisional round"], [21, "Conference championship"], [22, "Championship game"]] as const) for (const top of [true, false]) {
    expect(at(week, top)).toMatchObject({ title: `${name}: no game`, note: "Your season is over. The playoffs go on." });
  }
});
