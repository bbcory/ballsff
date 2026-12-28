import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { setParkField } from "../../park/field";
import { getOpenOn } from "../../park/football/one/open";
import { L, play } from "../../../../scripts/air/feel";
import { OPEN, openOne } from "./open-one";

afterEach(() => setParkField(null));
type Way = (t: number, side: number) => [number, number];
const WAYS = {
  straight: () => [0, 1],
  cut: (t, s) => (t < 0.8 ? [0, 1] : [-s, 0.25]),
  fake: (t, s) => (t < 0.7 ? [0, 1] : t < 0.95 ? [s * 0.9, 0.4] : [-s, 0.3]),
} satisfies Record<string, Way>;
/** Forty balls of it: how often the passer saw him open, how often he had it, when it was thrown, and how far the corner was as it came down. */
function balls(way: Way, level: number, feel: "B" | "C" = "C") {
  setParkField("lot");
  let open = 0, got = 0, early = 9, late = 0, far = 0;
  const N = 40;
  for (let n = 0; n < N; n++) {
    const side = n % 2 ? 1 : -1, s = openOne({ off: L[0]!, def: L[1]!, play, rng: makeRng(n + 1) }, (["chest", "deep", "shoulder", "short"] as const)[n % 4]!, side, level, feel), r = makeRng(n * 31 + 7), press = 0.27 + r.normal() * 0.1;
    let at = 0, gap = -1;
    s.snap();
    for (let i = 0; i < 60 * 14 && !(s.end && s.ready); i++) {
      const b = s.free.ball, m = s.me;
      if (s.flying && b && !b.loose) {
        at ||= s.t;
        const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - m.y, q = Math.hypot(dx, dy), k = q < 0.12 ? 0 : Math.min(1, q / Math.max(0.1, left) / m.top + 0.03) / q;
        if (gap < 0 && left < 0.35) gap = Math.hypot(s.cb!.x - m.x, s.cb!.y - m.y);
        if (!m.leap && s.t - at > 0.35) s.run(dx * k, dy * k);
        if (left <= press && b.aim.z > m.tall * 0.86 && !m.leap) s.press("jump");
      } else if (!s.end) {
        const [x, y] = way(s.t, side);
        s.run(x, y * s.way);
      } else s.run(0, 0);
      s.step();
    }
    if (s.sawOpen) open++;
    if (/caught|saved/.test(s.end?.kind ?? "")) got++;
    [early, late, far] = [Math.min(early, at), Math.max(late, at), far + gap / N];
  }
  return { open: open / N, got: got / N, early, late, far };
}

describe("ONE ON ONE, getting open counts", () => {
  it("is off until Cory has played it", () => expect(getOpenOn()).toBe(false));
  it("he runs first, and it always comes", () => {
    for (const w of Object.values(WAYS)) {
      const b = balls(w, 0.5);
      expect(b.early).toBeGreaterThan(OPEN.from);
      expect(b.late).toBeLessThan(OPEN.waits + OPEN.arm + 0.4);
    }
  });
  it("straight on nobody gets open; a real fake does it even against the best corner, and then it is his", () => {
    for (const feel of ["B", "C"] as const)
      for (const level of [0.2, 0.9]) {
        const [on, fake] = [balls(WAYS.straight, level, feel), balls(WAYS.fake, level, feel)];
        expect(on.open, `${feel} ${level}`).toBeLessThan(0.15);
        expect(fake.open, `${feel} ${level}`).toBeGreaterThan(0.8);
        expect(fake.far, `${feel} ${level}`).toBeGreaterThan(2);
        expect(fake.got, `${feel} ${level}`).toBeGreaterThan(on.got + 0.1);
      }
  });
  it("one plain cut beats a beginner, not the best one", () => {
    expect(balls(WAYS.cut, 0.2).open).toBeGreaterThan(0.8);
    expect(balls(WAYS.cut, 0.9).open).toBeLessThan(0.3);
  });
});
