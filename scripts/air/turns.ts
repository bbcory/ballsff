/** The turn at the end of the field: how fast the picture goes round at most, how often, how long until the next ball.   bun scripts/air/turns.ts */
import { AirCam } from "../../src/components/rebuild/gameday/air-shot";
import { run } from "./on";
import { THUMBS } from "./goals";
for (const [name, room] of [["stadium", undefined], ["small field", { left: 8, right: 45, far: 46 }]] as const) {
  const eye = new AirCam(), D = 180 / Math.PI; let o: number | null = null, fast = 0, over = 0, way = 1, turns = 0, end: unknown = null, at = 0, k0 = -1; const balls = new Set<number>(), wait: number[] = []; let turned = false;
  run(60, 3, 20, THUMBS.good, 0.5, room, (s, k) => {
    const w = eye.shot(s, 1 / 60, o === null), was = o; o = o === null ? w.orbit! : o + (w.orbit! - o) * (1 - Math.exp(-(w.round ?? 2.2) / 60));
    if (was !== null) { const v = Math.abs(o - was) * 60 * D; fast = Math.max(fast, v); if (v > 90.5) over++, balls.add(k); }
    if (s.way !== way) (way = s.way), turns++, (turned = true);
    if (s.end && s.end !== end) (end = s.end), (at = s.t); if (s.flying && k !== k0) { k0 = k; if (turned) wait.push(s.t - at); turned = false; }
  });
  wait.sort((a, b) => a - b); console.log(name, turns, "turns in 60 balls | at most", fast.toFixed(0), "degrees a second, over 90 in", balls.size, "balls | from the catch to the next throw, with a turn:", wait[0]?.toFixed(1), "/", wait[wait.length >> 1]?.toFixed(1), "/", wait[wait.length - 1]?.toFixed(1), "s");
}
