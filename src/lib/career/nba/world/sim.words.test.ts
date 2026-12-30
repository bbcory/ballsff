import { describe, expect, it } from "vitest";
import { simGame } from "./sim";
import { NGameSim } from "@/lib/rebuild/nba/engine";
import { sidesOf } from "./sim";
import { testKit, begin, run, stageOf } from "./testkit";
import { askFor } from "../../core";

describe("the winning basket", () => {
  it("is only said when the basket that put them ahead for good was his, late", () => {
    const k = testKit();
    let s = begin(k, { seed: 41, pos: "SG", up: 6 });
    s = run(k, s, (x) => stageOf(k, x) === "college");
    s = run(k, s, (x) => k.world.now(x.world, x.player).todos[0]?.kind === "game");
    const todo = k.world.now(s.world, s.player).todos[0]!;
    const base = askFor(k, s, todo.id, "sim");
    let said = 0;
    for (let seed = 1; seed < 1500 && said < 3; seed++) {
      const ask = { ...base, seed };
      if (!simGame(ask).moments.some((m) => m.text.startsWith("the winning basket"))) continue;
      said++;
      const { h, w, at, mins, all } = sidesOf(ask);
      const eng = new NGameSim(h, w, seed, { mins, log: true });
      eng.runAll();
      let go: { p?: number; s: number; q: number } | undefined, was = 0;
      for (const e of eng.log!) {
        if (e.k !== "make" && e.k !== "ft") continue;
        const lead = at === 0 ? e.hs - e.as : e.as - e.hs;
        if (lead > 0 && was <= 0) go = e as typeof go;
        was = lead;
      }
      expect((go!.s === 0 ? h : w).pl[go!.p!]!.id).toBe(all.find((x) => x.id.startsWith("me-"))!.id);
      expect(go!.q).toBeGreaterThanOrEqual(4);
    }
  });
});
