/** Free football: what a press at each moment gives, for every throw.   bun scripts/air/feel.ts   (a few seconds) */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { AirPractice, THROWS, type AirMode, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { ALL_PLAYS } from "../../src/lib/rebuild/play/design";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
export const L = [6, 20].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
export const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!;
const SAY: Record<string, string> = { caught: "C", saved: "s", picked: "X", knocked: "k", dropped: "d", missed: "." };
/** One ball: he runs up the field, then to where he has to be (`short` yards short of it), and presses this long before the ball is due. */
export function one(mode: AirMode, kind: Throw, seed: number, press: number | null, short = 0.35, level = 0.5, each?: (s: AirPractice) => void, move?: "jump" | "dive" | "both") {
  const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: 25, rng: makeRng(seed) }, mode, kind, seed % 2 ? 1 : -1, level);
  s.snap();
  let up = false;
  for (let i = 0; i < 600 && !s.end; i++) {
    const b = s.free.ball, m = s.me, dirY = mode === "corner" ? -1 : 1;
    if (!b) mode === "corner" ? s.run(...go(m, s.wr.x, s.wr.y + 2.2)) : s.run(0, 1);
    else {
      const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - short - m.y, d = Math.hypot(dx, dy), k = Math.min(1, d / Math.max(0.1, left - (mode === "corner" ? 0.08 : 0)) / m.top + 0.03);
      void dirY;
      if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k);
      // (One press. "both": JUMP, and DIVE a fifth of a second into it.)
      if (press !== null && left <= press && !up) (up = true), s.press(move === "dive" || (!move && (kind === "low" || kind === "over" || kind === "wide")) ? "dive" : "jump");
      if (move === "both" && m.leap?.kind === "jump" && s.free.t - m.leap.at > 0.2) s.press("dive");
    }
    s.step();
    each?.(s);
  }
  return s;
}
const go = (m: { x: number; y: number }, x: number, y: number): [number, number] => { const d = Math.hypot(x - m.x, y - m.y) || 1; return [((x - m.x) / d) * Math.min(1, d), ((y - m.y) / d) * Math.min(1, d)]; };
if (import.meta.main) {
  const at = [0.8, 0.7, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.05, 0];
  for (const mode of ["alone", "covered", "corner"] as const) {
    console.log(`\n${mode}: pressed this long before the ball is due (none = no press). C caught, s saved a bobble, d dropped, . never touched, k knocked away, X picked`);
    for (const kind of Object.keys(THROWS) as Throw[]) console.log(kind.padEnd(9), [...at, null].map((p) => `${p ?? "none"}:${Array.from({ length: mode === "alone" ? 4 : 8 }, (_, n) => SAY[one(mode, kind, n + 1, p).end?.kind ?? "missed"]).join("")}`).join(" "));
  }
}
