/** In a run of balls: how often does the corner really fight for it (off the grass with him, within a yard and a half, at the contact), what does it cost, on the balls that can be fought for.
 *  And ball four of slice A, again and again.   bun scripts/air/fight.ts */
import { makeRng } from "../../src/lib/games/rng";
import * as PR from "../../src/lib/rebuild/play/air-practice";
import { LEAP } from "../../src/lib/rebuild/play/air";
import { setParkField } from "../../src/lib/park/field";
import { L, play } from "./feel";
import { run } from "./on";
import { THUMBS } from "./goals";
const mid = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? [0.1, 0.5, 0.9].map((p) => b[Math.floor(p * b.length)]!.toFixed(1)).join("/") : "-"; };
if (!process.argv.includes("four")) for (const [name, room] of [["stadium", undefined], ["small field", { left: 8, right: 45, far: 46 }]] as const) for (const level of [0.1, 0.5, 0.9]) {
  const row: string[] = [];
  for (const who of ["good", "first"] as const) {
    let n = 0, got = 0, up = 0; const lead: number[] = [], near: number[] = [], K: Record<string, number> = {}; 
    for (const seed of [1, 2, 3]) { let e: unknown = null, first = true, d = 9, air = false;
      run(70, seed, 0, THUMBS[who], level, room, (s) => {
        if (s.flying && !s.free.ball!.loose) { if (first) (first = false), PR.THROWS[s.kind].past || lead.push((s.cb!.y - s.me.y) * s.way); d = Math.hypot(s.cb!.x - s.me.x, s.cb!.y - s.me.y); air = s.cb!.up > 0.05; }
        if (s.end && s.end !== e) { e = s.end; first = true; if (PR.THROWS[s.kind].past) return; n++; near.push(d); if (d < 1.5 && air) up++; if (s.end.kind === "caught" || s.end.kind === "saved") got++; K[s.end.kind] = (K[s.end.kind] ?? 0) + 1; }
      }); }
    row.push(`${who}: fights ${Math.round((100 * up) / n)}%, caught ${Math.round((200 * got) / n)} of 200, ahead at the throw ${mid(lead)}, from him at the end ${mid(near)}`);
  }
  console.log(name, level, "|", row.join(" | "));
}
/** Ball four, by where it is thrown and by whose thumb: exact, a little early, a little late, a little off; and running on or standing still between the balls. */
if ("FOUR" in PR) for (const lot of [false, true]) {
  setParkField(lot ? "lot" : null);
  for (const [who, press, short, between] of [["right", 0, 0.3, 1], ["0.06 early", 0.06, 0.3, 1], ["0.06 late", -0.06, 0.3, 1], ["a yard short", 0, 1, 1], ["slow between", 0, 0.3, 0.4], ["stands between", 0, 0.3, 0]] as const) {
    const s = new PR.AirPractice({ off: L[0]!, def: L[1]!, play, los: PR.practiceLos(), rng: makeRng(500) }, "alone", PR.FOUR[0]![0], 1, 0.5, undefined, true), out: string[] = [];
    let k = 0, up = false, said = "", lead = 0, was = false; s.snap();
    while (k < 16 && s.t < 200) { const b = s.free.ball, m = s.me; if (s.flying && !was && s.cb) lead = (s.cb.y - m.y) * s.way; was = s.flying;
      if (s.flying && b && !b.loose) { const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - short * s.way - m.y, d = Math.hypot(dx, dy), q = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * q, d < 0.12 ? 0 : (dy / d) * q); if (s.kind !== "shoulder" && left <= LEAP.jump.peak + 0.01 + press && !up) (up = true), s.press(s.kind === "wide" ? "dive" : "jump"); } else s.thumb(0, between);
      s.step(); if (s.cb && s.flying && !s.free.ball!.loose) said = `${Math.hypot(s.cb.x - m.x, s.cb.y - m.y).toFixed(1)} yd ${s.cb.leap ? "up " + s.cb.up.toFixed(1) : "ON HIS FEET"}`;
      if (s.ready) { if (k % 4 === 3) out.push(`${s.end!.kind} (${lead.toFixed(1)} ahead, then ${said})`); k++; up = false; const [kind, mode] = PR.FOUR[k % 4]!, n = PR.FOUR[(k + 1) % 4]!; s.again(kind, { mode, level: 0.5, soon: n[1] === "covered" ? n[0] : null, luck: makeRng(500 + (k % 4)) }); } }
    console.log(`ball four, ${lot ? "the Lot" : "stadium"}, thumb ${who}:`, out.join(" ; "));
  }
  setParkField(null);
}
