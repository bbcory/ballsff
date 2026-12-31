import { readFileSync } from "node:fs";
import { it } from "vitest";
import "./wire";
import { newSave } from "./league";
import { Live } from "./live";
import { forceArcade } from "../arcade";
import type { NbaPack } from "./pack";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const N = Number(process.env["GAMES"] ?? 1200);
type Way = "hands" | "slow" | "fast" | "few" | "many" | "matched" | "guard" | "all" | "good";
const ALL: Way[] = ["hands", "slow", "fast", "few", "many", "matched", "guard", "all", "good"];

it("294: what points 2 and 4 are worth", () => {
  forceArcade(true);
  const save = newSave(pack, { slot: 0, team: 0, seed: 77, start: "today" });
  const real = (save as unknown as { games: { id: number; h: number; a: number }[] }).games ?? [];
  const list = real.filter((g) => g.h !== g.a);
  console.log("schedule", list.length);
  for (const way of ALL) {
    let won = 0, margin = 0, n = 0, moved = 0;
    for (let k = 0; k < N; k++) {
      const g = list[k % list.length]!;
      const me = k % 2 ? g.h : g.a;
      const live = new Live({ ...save, team: me, seed: save.seed + Math.floor(k / list.length) }, g as never, "coach");
      const s = live.sim;
      const them = () => s.sides[live.opp];
      let q = -1;
      let guard = 0;
      while (!s.done && guard++ < 2000) {
        if (s.per !== q) {
          q = s.per;
          if (way === "slow" || way === "fast") live.act({ k: "pace", v: way === "slow" ? -2 : 2, fit: true });
          if (way === "few" || way === "many") live.act({ k: "three", v: way === "few" ? -2 : 2, fit: true });
        }
        if ((way === "matched" || way === "all" || way === "good") && s.n % 12 === 0) {
          const l = s.lean(live.me);
          const dial = (v: number) => (Math.abs(v) < 0.25 ? 0 : Math.sign(v) * (Math.abs(v) > 0.6 ? 2 : 1));
          live.act({ k: "pace", v: dial(l.pace), fit: true });
          live.act({ k: "three", v: dial(l.three), fit: true });
        }
        if ((way === "guard" || way === "all" || way === "good") && s.n % 6 === 0) {
          // (Their man: the one with the most points, or before anybody has any, the one they go to most.)
          const top = [...them().on].sort((a, b) => them().st[b]![2]! - them().st[a]![2]! || them().ep[b]!.use - them().ep[a]!.use)[0]!;
          const best = s.takers(live.me, top)[0]!;
          if (best.v > 0.025) (live.act({ k: "guard", to: { d: best.d, on: top } }), moved++);
          else live.act({ k: "guard", to: null });
        }
        // (Good: the assistant's advice as well, the best play late, and foul when behind.)
        if (way === "good") {
          for (const w of live.whispers()) if (w.act && w.act.k !== "guard" && w.act.k !== "sub") live.act(w.act);
          if (live.clutch()) {
            const c = live.calls()[0];
            if (c) live.act({ k: "call", p: c.p, z: c.z });
          }
        }
        live.step();
      }
      const d = s.sides[live.me].score - them().score;
      n++;
      margin += d;
      if (d > 0) won++;
    }
    console.log(`COACH | ${way} | ${n} games | ${((won / n) * 82).toFixed(1)} wins per 82 | ${(margin / n).toFixed(2)} a game`);
  }
}, 3_000_000);
