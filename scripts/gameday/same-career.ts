// Is a career down in the new look exactly what it was as long as no takeover is lit? And with one that has no rule of its own? Plays full games at every position and prints a fingerprint each.
//   bun scripts/gameday/same-career.ts [games]      Same fingerprints in two versions = same game.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { blankBuild } from "@/lib/career/math";
import { scratch } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const N = Number(process.argv[2] ?? 6), save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, t) });
const all: [string, string | null][] = [["QB", null], ["RB", null], ["WR", null], ["TE", null], ["EDGE", null], ["LB", null], ["CB", null], ["S", null], ["WR", "main.hands"], ["WR", "main.jump"], ["WR", "pure.jump"], ["TE", "main.hands"]];
for (const [pos, take] of all) {
  const t = (tables() as any)[pos] as any, h = createHash("sha256");
  if (!t) { console.log("SAME", pos, "no such table"); continue; }
  const build = scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[0], t.pies.sets.body[0]));
  const now = Object.fromEntries(Object.keys(t.start(t.starters[0].build, 27)).map((k) => [k, 86]));
  let downs = 0, lit = 0;
  for (let g = 0; g < N; g++) {
    const player: any = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos, age: 27, body: build.body, ceil: now, now, part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111" } }, sig: null, badges: {}, loadouts: [[]], loadout: 0, pie: { ...(build as any).pie, open: true, ...(take ? { main: take } : {}) } };
    const s = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 500 + g, player, us: side(g % 32), them: side((g * 7 + 5) % 32), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70 } as any) as any, rng = makeRng(g + 9);
    s.arcade = [0, 0];
    // (One he never taps lights by itself late in the game: none at all, then.)
    if (!take) Object.defineProperty(s, "sig", { value: null });
    if (take && s.sig?.id !== take) throw new Error(`takeover is ${s.sig?.id}, not ${take}`);
    for (let b = s.next(), n = 0; b && n < 300; b = s.next(), n++) {
      if (take && s.takeOver()) b = s.beat;
      if (b.lit || b.down.s.take) lit++;
      const report = thumbDown(b.down, 0.8, rng), sim = b.down.sim;
      downs++;
      h.update(JSON.stringify([sim.result, sim.t, sim.ents.map((e: any) => [e.x, e.y, e.pose]), sim.ball, report]));
      s.done(report);
    }
    h.update(JSON.stringify(s.result().stats));
  }
  console.log("SAME", pos, take ?? "no takeover", h.digest("hex").slice(0, 16), `${downs} downs, ${lit} lit`);
}
