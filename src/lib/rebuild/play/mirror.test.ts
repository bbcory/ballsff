import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { ALL_PLAYS, DEF_LOOKS } from "./design";
import { applySnapshot, makeMirror, snapshotOf } from "./net";
import { PlaySim } from "./sim";
import { defenseThumb, theirOffense } from "./thumbs";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const L = [6, 20, 11, 4].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));

/** How long behind (ms) the far phone draws a running man, and how far off (yards), with a picture every `every` steps and no delay on the line. */
function behind(every: number) {
  let [n, late, off] = [0, 0, 0];
  for (let k = 0; k < 16; k++) {
    const o = () => ({ off: L[k % 4]!, def: L[(k + 1) % 4]!, play: ALL_PLAYS[(k * 5) % ALL_PLAYS.length]!, look: DEF_LOOKS[k % 4]!, los: 30, rng: makeRng(k), arcade: { o: 0, d: 0, grace: 0.05, far: "d" as const } });
    const host = new PlaySim(o());
    const far = makeMirror(o(), () => {});
    host.control(host.at("d", "LB1")!.id);
    host.snap();
    const r = makeRng(k);
    for (let i = 0; i < 700 && !host.result; i++) {
      theirOffense(host);
      defenseThumb(host, 0.6, r);
      host.step();
      if (i % every === 0) applySnapshot(far, JSON.parse(JSON.stringify(snapshotOf(host, "d", []))));
      far.step(1 / 60);
      if (i < 30) continue;
      host.ents.forEach((e, j) => {
        const m = far.ents[j]!;
        const v = Math.hypot(e.vx, e.vy);
        if (v < 5) return;
        n++;
        off += Math.hypot(e.x - m.x, e.y - m.y);
        late += ((e.x - m.x) * e.vx + (e.y - m.y) * e.vy) / v / v;
      });
    }
  }
  return { ms: (1000 * late) / n, yd: off / n };
}

describe("arcade online: the far phone's picture", () => {
  it("draws a running man where he is, not where he was", () => {
    // (As the app sends them: every eighth of a second, and up to twenty a second for a new cue.)
    for (const every of [3, 7]) {
      const b = behind(every);
      // (Within a step either way. He was 24 ms behind.)
      expect(Math.abs(b.ms), `every ${every}: ${b.ms.toFixed(1)} ms, ${b.yd.toFixed(2)} yd`).toBeLessThan(17);
      expect(b.yd).toBeLessThan(0.16);
    }
  });
});
