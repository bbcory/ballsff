import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import "./wire";
import { newSave } from "./league";
import { rosterOf, salaryIn } from "./save";
import { checkDeal, whatWouldItTake } from "./trade";
import { plainWhy } from "./plain";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
/** Every line the trade rules really write in a few hundred deals of all kinds. */
const lines = () => {
  const out = new Set<string>(), save = newSave(pack, { slot: 0, team: 0, seed: 5, start: "opening" } as never);
  for (let t = 0; t < save.teams.length; t++) {
    save.team = t;
    const b = (t + 7) % save.teams.length, mine = rosterOf(save, t).sort((x, y) => salaryIn(y, save.season) - salaryIn(x, save.season)), theirs = rosterOf(save, b).sort((x, y) => salaryIn(y, save.season) - salaryIn(x, save.season));
    save.fo[t]!.hard = (t % 3) as never;
    for (const [i, j, n] of [[0, 0, 1], [5, 0, 1], [0, 5, 1], [3, 0, 2], [6, 1, 3], [9, 0, 1]] as const) { const c = checkDeal(save, { a: t, b, give: mine.slice(i, i + n).map((p) => p.id), get: [theirs[j]!.id] } as never); for (const l of [...c.blocks, ...c.notes, ...c.sides.map((s) => s.rule)]) out.add(l); }
    for (const j of [0, 1, 4]) { const w = whatWouldItTake(save, b, [theirs[j]!.id]); if ("why" in w) out.add(w.why); }
  }
  return [...out];
};

describe("a trade that can't be made, in plain words", () => {
  it("leaves no apron and no lock in any line the rules write, and keeps every sum", () => {
    const all = lines(), hard = all.filter((l) => /apron|locked|money can't work|tied to what they send/.test(l));
    expect(hard.length).toBeGreaterThan(10);
    for (const l of hard) {
      const p = plainWhy(l);
      expect(p.w, l).toBeDefined();
      expect(p.t, l).not.toMatch(/apron|locked|undefined/);
      for (const sum of p.t.match(/-?\$[\d.]+[MK]?/g) ?? []) expect(l).toContain(sum);
    }
  });
  it("leaves any other line alone", () => {
    expect(plainWhy("Trades are closed right now.")).toEqual({ t: "Trades are closed right now." });
  });
});
