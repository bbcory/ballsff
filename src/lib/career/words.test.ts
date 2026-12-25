import { expect, it } from "vitest";
import { TABLES } from "./nba/engine/tables";
import { tables } from "./nfl/engine/tables";

it("no ability promises more than its smallest number gives", () => {
  // At Bronze most are worth a few percent. The number stands beside the words, so the words leave the size to it.
  const big = /\b(much|far|always|never|nobody|every time|dead on|can't|unstoppable|on the money|on the numbers)\b/i;
  for (const t of [...Object.values(TABLES), ...Object.values(tables())])
    for (const s of [...t.pies.skill, ...t.pies.body])
      for (const a of [s.main, s.second, s.alt?.main, s.alt?.second, s.alt?.pure]) if (a) expect(big.test(a.note), `${t.pos} ${a.name}: ${a.note}`).toBe(false);
});
