/** The four balls of slice A as the practice throws them: what the contact says of each, for a thumb that is right.   bun scripts/air/four.ts */
import { makeRng } from "../../src/lib/games/rng";
import { AirPractice, FOUR } from "../../src/lib/rebuild/play/air-practice";
import { L, play } from "./feel";
const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: 25, rng: makeRng(500) }, "alone", FOUR[0]![0], 1, 0.5, undefined, true);
let k = 0, up = false, c = s.me.contact, first = 0;
s.snap();
while (k < 8) {
  const b = s.free.ball, m = s.me;
  if (s.flying && b && !b.loose) {
    const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 * s.way - m.y, d = Math.hypot(dx, dy), q = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
    if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * q, d < 0.12 ? 0 : (dy / d) * q);
    if (s.kind !== "shoulder" && left <= 0.27 && !up) (up = true), s.press(s.kind === "wide" ? "dive" : "jump");
  } else s.thumb(0, 1);
  s.step();
  if (m.contact && m.contact.n !== c?.n) first = s.free.t;
  if (m.contact) c = m.contact;
  if (s.ready) {
    console.log(`${s.kind} ${s.mode}`.padEnd(16), s.end!.kind.padEnd(8), c ? `${c.stance} ${c.height} ${c.side} ${c.hands} | ahead ${c.at3.ahead.toFixed(2)} right ${c.at3.right.toFixed(2)} high ${c.at3.high.toFixed(2)} | known ${(c.t - first).toFixed(2)} s before, ${c.press === null ? "no press" : (c.t - c.press).toFixed(2) + " s after the press"} | ${c.after} | room ${c.room.yards.toFixed(1)} ${c.room.side}` : "");
    k++, (up = false), (c = null);
    const [kind, mode] = FOUR[k % 4]!, n = FOUR[(k + 1) % 4]!;
    s.again(kind, { mode, level: 0.5, soon: n[1] === "covered" ? n[0] : null, luck: makeRng(500 + (k % 4)) });
  }
}
