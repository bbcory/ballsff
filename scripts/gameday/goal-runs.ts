// How often one run from the 1, 2, 3 or 4 scores, his own and the other side's: the run downs of a career game, set up again there.   bun scripts/gameday/goal-runs.ts <games> <tries> <thumb> [one two]
import { readFileSync } from "node:fs";
import { blankBuild } from "@/lib/career/math";
import { scratch } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { makeRng } from "@/lib/games/rng";
import { PUSH } from "@/lib/rebuild/play/goal";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [G, K, skill] = [2, 3, 4].map((i, k) => Number(process.argv[i] ?? [2, 4, 0.95][k])) as [number, number, number];
if (process.argv[5]) [PUSH.one, PUSH.two] = [Number(process.argv[5]), Number(process.argv[6])];
const rated = Number(process.env["RATED"] ?? 97);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, t) });
for (const pos of ["RB", "LB"] as const) {
  const t = (tables() as any)[pos];
  if (!t) { console.log(pos, "no such builder", Object.keys(tables())); continue; }
  const build = scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[0], t.pies.sets.body[0]));
  const now = Object.fromEntries(Object.keys(t.start(t.starters[0].build, 27)).map((k) => [k, rated]));
  const n: Record<number, [runs: number, tds: number, lost: number]> = { 99: [0, 0, 0], 98: [0, 0, 0], 97: [0, 0, 0], 96: [0, 0, 0] };
  for (let g = 0; g < G; g++) {
    const player: any = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos, age: 27, body: build.body, ceil: now, now, part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111" } }, sig: null, badges: {}, loadouts: [[]], loadout: 0, pie: { ...(build as any).pie, open: true } };
    const s = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 100 + g, player, us: side(g % 32), them: side((g * 7 + 5) % 32), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70 } as any) as any;
    s.arcade = [0, 0];
    const rng = makeRng(g + 9);
    for (let b = s.next(), k = 0; b && k < 7; b = s.next()) {
      const { play, look } = b.down.sim.o, def = s.job === "def";
      if (play.kind === "run" && (def || b.down.sim.runner?.id === s.me.id || play.run) && ++k)
        for (let i = 0; i < K; i++)
          for (const yl of [99, 98, 97, 96]) {
            const d = s.make({ ...b.q, yl, togo: 100 - yl }, def ? s.them : s.mine.inn, def ? s.mine.inn : s.them, play, look, g * 1000 + k * 40 + i);
            thumbDown(d, skill, makeRng(g * 7919 + k * 401 + i * 13 + yl));
            const r = d.sim.result;
            if (r?.kind !== "run") continue;
            // (Falling over it counts too: the game goes by the yards.)
            n[yl]![0]++, (r.td || yl + r.yards >= 100) && n[yl]![1]++, r.yards < 0 && n[yl]![2]++;
          }
      s.done(thumbDown(b.down, skill, rng));
    }
  }
  console.log(pos === "RB" ? "his own" : "the other side", JSON.stringify(PUSH), Object.entries(n).reverse().map(([y, [a, b, c]]) => `from the ${100 - +y}: ${Math.round((100 * b) / Math.max(1, a))}% of ${a} (lost ground ${Math.round((100 * c) / Math.max(1, a))}%)`).join(" | "));
}
