/**
 * Jump In's drawing and effects never throw, whatever the play does (Dec 21, 2026:
 * camera punch, color wash, camera flashes in the stands, speed streaks behind a
 * runner were added). Every play in the book is run to its whistle with the bot
 * at the controls, drawing every step onto a stand-in canvas.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { drawFrame, Fx, kitFor, type View } from "@/components/rebuild/gameday/draw";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { rebuildPackUrl, type RebuildPack } from "@/lib/rebuild/pack";
import { ALL_PLAYS, DEF_LOOKS } from "@/lib/rebuild/play/design";
import { botStep, PlaySim } from "@/lib/rebuild/play/sim";
import { newSave, rosterOf } from "@/lib/rebuild/season";

const pack = JSON.parse(readFileSync(`public${rebuildPackUrl()}`, "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));

/** A canvas context that accepts anything: every method is a no-op, gradients included. */
function fakeContext(): CanvasRenderingContext2D {
  const grad = { addColorStop: () => undefined };
  return new Proxy({} as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : k === "createRadialGradient" || k === "createLinearGradient" || k === "createPattern" ? () => grad : k === "measureText" ? () => ({ width: 40 }) : () => undefined),
    set: (t, k, v) => ((t[k as string] = v), true),
  }) as unknown as CanvasRenderingContext2D;
}

describe("Jump In effects", () => {
  it("draws every play in the book to the whistle without throwing", () => {
    const c = fakeContext();
    const kit = kitFor(save.teams[6], save.teams[20], save.teams[6]);
    const seen = new Set<string>();
    let streaks = 0;
    let flashes = 0;
    ALL_PLAYS.forEach((play, i) => {
      for (const los of [25, 96]) {
        const sim = new PlaySim({ off: L(6), def: L(20), play, look: DEF_LOOKS[i % 4]!, los, rng: makeRng(100 + i + los) });
        const fx = new Fx();
        const v: View = { w: 390, h: 700, s: 6.9, camY: 0, anchor: 0.7, ox: 12 };
        sim.snap();
        let wash = 0;
        for (let step = 0; step < 60 * 14 && !sim.result; step++) {
          botStep(sim);
          sim.step(1 / 60);
          for (const e of sim.events.splice(0)) {
            seen.add(e.split(":")[0]!);
            if (e === "td") wash = 1;
            fx.on(e, sim, kit);
          }
          fx.step(1 / 60, sim);
          streaks = Math.max(streaks, fx.streaks.length);
          flashes = Math.max(flashes, fx.bits.filter((b) => b.kind === "flash").length);
          if (step % 3 === 0) drawFrame(c, v, sim, kit, { clock: step / 60, shake: 3, punch: 0.8, wash: wash ? { color: kit.oc, a: wash } : undefined, toGo: 10, fx, side: i % 2 ? "d" : "o", flip: i % 2 === 1 });
        }
        expect(sim.result, `${play.id} from the ${los}`).toBeTruthy();
      }
    });
    // The new effects actually fire somewhere in the book.
    expect(streaks).toBeGreaterThan(0);
    expect(flashes).toBeGreaterThan(0);
    expect(seen.has("td")).toBe(true);
  }, 60_000);
});
