import { expect, it } from "vitest";
import type { Slice } from "./contract";
import { BADGES } from "./nba/engine/badges";
import { TABLES } from "./nba/engine/tables";
import { BADGES as FBADGES } from "./nfl/engine/badges";
import { tables } from "./nfl/engine/tables";

it("no ability promises more than its smallest number gives", () => {
  // At Bronze most are worth a few percent. The number stands beside the words, so the words leave the size to it.
  const big = /\b(much|far|always|never|nobody|every time|dead on|can't|unstoppable|on the money|on the numbers)\b/i;
  for (const t of [...Object.values(TABLES), ...Object.values(tables())])
    for (const s of [...t.pies.skill, ...t.pies.body])
      for (const a of [s.main, s.second, s.alt?.main, s.alt?.second, s.alt?.pure]) if (a) expect(big.test(a.note), `${t.pos} ${a.name}: ${a.note}`).toBe(false);
});

const ALL = [...Object.values(TABLES), ...Object.values(tables())];
const num = (v: string) => Math.abs(parseFloat(v.replace("\u2212", "-").replace("+", "")) || 0);

it("no two takeovers of a position do the same things, nor two always-on ones", () => {
  const same: string[] = [];
  for (const t of ALL)
    for (const of of [(s: Slice) => [s.main, s.alt?.main, s.alt?.pure], (s: Slice) => [s.second, s.alt?.second]]) {
      const seen = new Map<string, string>();
      for (const s of t.pies.skill)
        for (const a of of(s)) {
          if (!a) continue;
          const key = t.effects(a.id, 5).map((x) => x.label).sort().join("|");
          if (seen.has(key)) same.push(`${t.pos}: ${seen.get(key)} = ${a.name} (${key})`);
          seen.set(key, a.name);
        }
    }
  expect(same).toEqual([]);
});

it("every ability gives something more at every rarity, and never less of anything", () => {
  const bad: string[] = [];
  for (const t of ALL)
    for (const s of [...t.pies.skill, ...t.pies.body])
      for (const a of [s.main, s.second, s.alt?.main, s.alt?.second, s.alt?.pure])
        for (let r = 2; a && r <= 5; r++) {
          const [was, now] = [t.effects(a.id, r - 1), t.effects(a.id, r)];
          const less = was.filter((x) => num(now.find((y) => y.label === x.label)?.v ?? "") < num(x.v));
          const more = now.some((y) => num(y.v) > num(was.find((x) => x.label === y.label)?.v ?? "0"));
          if (less.length || !more) bad.push(`${t.pos} ${a.name} at ${r}: ${less.length ? `less ${less.map((x) => x.label)}` : "nothing more"}`);
        }
  expect(bad).toEqual([]);
});

it("badge words don't promise what a badge doesn't do", () => {
  const big = /\b(always|never|nobody|every time|can't)\b/i;
  expect([...BADGES, ...FBADGES].filter((d) => d.kind === "skill" && big.test(d.note)).map((d) => `${d.name}: ${d.note}`)).toEqual([]);
});
