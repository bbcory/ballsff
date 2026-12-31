import { it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { newCareer, simGame, act } from "../../core";
import type { CareerSave } from "../../contract";
import { collegeRole, startCollege, WEEKS } from "./college";
import { SCHOOLS } from "./schools";
import { starsOf } from "./hs";
import { testKit } from "./testkit";
import { overall } from "./ratings";
import { WAIT, WIN_JOB_NBA } from "./win-job";
type A = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const POS = ["PG", "SG", "SF", "PF", "C"] as const;

it("who starts by the end", { timeout: 1_500_000 }, () => {
  const k = testKit(); forceArcade(true);
  const top = SCHOOLS.map((s, i) => [s.pr, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 10).map((x) => x[1]);
  const t0 = Date.now();
  const done = 0;
  const bases: CareerSave[] = [];
  const baseOf = (i: number): CareerSave => {
    const n = i % 3, pos = POS[[0, 2, 4][n]!]!, seed = 500 + n;
    if (bases[n]) return bases[n]!;
    let base: CareerSave = { ...newCareer(k, "nba", 0, { first: "Test", last: "Player", num: "7", town: "Akron", origin: k.world.origins[0]!.id, build: k.engine.tables[pos]!.starters[0]!.build, look: { skin: "#8d5524", head: "oval", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} }, gear: {} }, 2025, seed, 0, true), storyMode: "off" };
    // high school, simmed, as far as signing
    for (let i = 0; i < 60; i++) {
      const hs = (base.world as A).hs, todo = k.world.now(base.world, base.player).todos[0] as A;
      if ((base.world as A).col || !todo) break;
      if (todo.id === "sign") break;
      base = todo.kind === "game" ? simGame(k, base, todo.id, { show: true, earn: true }).save : act(k, base, todo.id, todo.options?.length ? { option: todo.options[0].id } : { score: 65 }, { show: true }).save;
      void hs;
    }
    return (bases[n] = base);
  };
  for (let n = 2; n < 3 && Date.now() - t0 < 1_200_000; n++) {
    const pos = POS[[0, 2, 4][n % 3]!]!, base = structuredClone(baseOf(n));
    (base.world as A).seed += n * 977;
    for (const stars of [3]) for (const pts of [6]) {
      const on = true;
      (WAIT as { points: number }).points = pts;
      WIN_JOB_NBA.on = on;
      let s = structuredClone(base) as CareerSave;
      const w = s.world as A, school = top[n % 10]!, notes: string[] = [];
      w.hs.rs = stars === 5 ? 92 : 50;
      startCollege(w, s.player, school, 1, { note: (t: string) => notes.push(t), fact: () => {}, game: () => {}, season: () => {}, fans: 0 } as A);
      const first = collegeRole(w, s.player).starter;
      console.log("DBG", JSON.stringify({ short: (w as A).short, rs: w.hs.rs, promise: w.col!.promise, yr: w.col!.yr, s: w.col!.s, on: WIN_JOB_NBA.on, role: collegeRole(w, s.player) }));
      let last = first, lastWk = 1, lastYr = 1;
      for (let i = 0; i < 80; i++) {
        const c = (s.world as A).col;
        if (c) console.log("WK " + JSON.stringify({ wk: c.wk, ph: c.ph, on: WIN_JOB_NBA.on, short: (s.world as A).short, rs: (s.world as A).hs?.rs, opened: !!c.opened, yr: c.yr, s: c.s, promise: c.promise, r: collegeRole(s.world as A, s.player), pr: SCHOOLS[c.s]!.pr, above: SCHOOLS.filter((x) => x.pr > SCHOOLS[c.s]!.pr).length, wait: WAIT, stars: starsOf((s.world as A).hs?.rs ?? 50) }));
        if (!c || c.wk > WEEKS || c.ph !== "season") break;
        (last = collegeRole(s.world as A, s.player).starter), (lastWk = c.wk), (lastYr = c.yr);
        const todos = k.world.now(s.world, s.player).todos as A[], todo = todos.find((t) => t.kind === "game") ?? todos[0];
        if (!todo) break;
        console.log("DO " + JSON.stringify([c.s, c.wk, todo.id, todo.kind, todo.title, todo.options?.[0]?.id, todo.options?.[0]?.label]));
        try { s = todo.kind === "game" ? simGame(k, s, todo.id, { show: true, earn: true }).save : act(k, s, todo.id, todo.options?.length ? { option: todo.options[0].id } : { score: 65 }, { show: true }).save; } catch (e) { console.log("ERR", todo.id, String(e).slice(0, 120)); break; }
      }
      const c = (s.world as A).col, end = c ? collegeRole(s.world as A, s.player) : null;
      console.log("WIN " + JSON.stringify({ n, pos, stars, on, pts, ovr: overall(s.player), first, end: end?.starter, last, lastWk, lastYr, ph: c?.ph, yr: c?.yr, share: end?.share, place: end?.place, wk: c?.wk, gs: c?.gs, gp: c?.gp, boost: c?.boost ?? 0, opened: !!c?.opened }));
    }
  }
});
