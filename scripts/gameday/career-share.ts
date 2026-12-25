/**
 * A career football man who shares the job: his snaps, touches and numbers a game, in or out by the drive (today) or by the snap (rotation).
 *   bun scripts/gameday/career-share.ts [games]
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { autoDown } from "../../src/lib/career/nfl/engine/auto";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";

const N = Number(process.argv[2] ?? 12);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const T = tables();
const side = (t: number) => ({ name: save.teams[t]!.nick, ab: save.teams[t]!.ab, c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, t) });
for (const [pos, share] of [["RB", 0.5], ["RB", 0.25], ["WR", 0.6], ["EDGE", 0.5], ["LB", 0.5]] as const)
  for (const rotate of [false, true]) {
    const sum: Record<string, number> = {};
    let [snaps, grade, spells, sat] = [0, 0, 0, 0];
    for (let g = 0; g < N; g++) {
      const b = T[pos].starters[0]!.build;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const player: any = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos, age: 24, body: b.body, ceil: b.ceil, now: T[pos].start(b, 24), part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 10 };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const s = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 300 + g, player, us: side(g % 32), them: side((g * 7 + 5) % 32), home: true, role: { starter: false, share }, trust: 55, chem: 55 } as any, { rotate });
      s.arcade = [0, 0];
      const r = makeRng(g + 9);
      for (let k = s.next(), n = 0; k && n < 300; k = s.next(), n++) {
        snaps++;
        if (k.sat) (spells++, (sat += k.sat.snaps));
        s.done(autoDown(k.down, 0.6, r));
      }
      const res = s.result();
      grade += res.grade;
      for (const [k, v] of Object.entries(res.stats)) sum[k] = (sum[k] ?? 0) + (v as number);
    }
    console.log(`${pos} ${share * 100}% ${rotate ? "by the snap " : "by the drive"}: ${(snaps / N).toFixed(1)} snaps a game${rotate ? ` (${((100 * snaps) / (snaps + sat)).toFixed(0)}% of his side's, off ${(spells / N).toFixed(1)} times)` : ""}, grade ${(grade / N).toFixed(0)} | ${Object.entries(sum).filter(([k]) => k !== "snaps").map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(" ")}`);
  }
