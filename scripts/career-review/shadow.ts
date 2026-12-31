/** "Shadow their best receiver" by hand: what their best receiver and their passing get with it and without, the same downs. bun scripts/career-review/shadow.ts [downs a call 6000] */
import { readFileSync } from "node:fs";
import { forceArcade } from "@/lib/rebuild/arcade";
import { makeRng } from "@/lib/games/rng";
import { lineupFrom } from "@/lib/rebuild/depth";
import { pickOffPlay } from "@/lib/rebuild/play/ai";
import { theirOffense } from "@/lib/rebuild/play/thumbs";
import { PlaySim } from "@/lib/rebuild/play/sim";
import { depthOf, newSave, rosterOf, simWeek } from "@/lib/rebuild/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
forceArcade(true);
const N = Number(process.argv[2] ?? 6000), save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3) as any, L = save.teams.map((_: any, t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t)));
const best = (l: any) => [0, 1, 2].filter((i) => l.WR[i]).reduce((a, b) => (l.WR[b].ovr > l.WR[a].ovr ? b : a), 0), first = (ls: any[]) => ls.filter((l) => best(l) !== 0).length;
let late = 0; { const s = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3) as any; for (let i = 0; i < 6; i++) simWeek(s); late = first(s.teams.map((_: any, t: number) => lineupFrom(depthOf(s, t), rosterOf(s, t)))); }
console.log(`Teams whose best receiver is not the first on their list (the only ones the switch moves in a simmed game): now ${first(L)} of 32, six weeks on ${late} of 32`);
for (const look of ["zone", "deep", "cover2", "man", "twoman", "blitz", "zblitz"]) for (const shadow of [false, true]) {
  let att = 0, tg = 0, his = 0, hisY = 0, yds = 0, cmp = 0, ints = 0, sacks = 0, big = 0, moved = 0, n = 0;
  for (let k = 0; k < N; k++) {
    const r = makeRng(k * 7 + 3), off = L[k % 32], def = L[(k * 7 + 5) % 32], down = 1 + r.int(3), togo = [10, 7, 6][down - 1]!, los = 20 + r.int(55), play = pickOffPlay(down, togo, los, r); if (play.kind !== "pass") continue;
    const s = new PlaySim({ off, def, play, look: look as never, los, rng: makeRng(k + 11), ...(shadow ? { shadow: true as const } : {}) } as any) as any; const me = s.ents.find((e: any) => e.side === "d" && e.role === "S1"); if (me) s.control(me.id);
    if (s.follows && s.follows.role !== "CB1") moved++;
    for (let i = 0; i < 2400 && !s.result; i++) { if (s.phase === "pre" && i > 5) s.snap(); theirOffense(s); s.step(); }
    const x = s.result; if (!x) continue; n++; const him = off.WR[best(off)]?.id; if (x.kind === "sack") { sacks++; continue; } if (!["pass", "inc", "int"].includes(x.kind)) continue; att++; if (x.kind === "int") ints++; if (x.kind === "pass") (cmp++, (yds += x.yards), x.yards >= 20 && big++); if (x.target === him) { tg++; if (x.kind === "pass") (his++, (hisY += x.yards)); }
  }
  const p = (a: number, b: number) => ((100 * a) / Math.max(1, b)).toFixed(1);
  console.log(`${look.padEnd(7)} ${shadow ? "shadow" : "as ever"} | throws ${att}: ${p(cmp, att)}% caught, ${(yds / Math.max(1, att)).toFixed(2)} yards a throw, 20+ ${p(big, att)}%, picked ${p(ints, att)}%, sacks ${p(sacks, n)}% | best receiver: thrown to ${p(tg, att)}%, ${p(his, tg)}% caught, ${(hisY / Math.max(1, tg)).toFixed(2)} yards a throw to him | corner changed sides ${p(moved, n)}%`);
}
process.exit(0);
