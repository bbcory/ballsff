import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { setParkField } from "../../park/field";
import { getOpenOn } from "../../park/football/one/open";
import { L, play } from "../../../../scripts/air/feel";
import { OPEN, openOne, type OpenOne } from "./open-one";

afterEach(() => setParkField(null));
type Way = (t: number, side: number) => [number, number];
const WAYS = {
  straight: () => [0, 1],
  deep: (t, s) => (t < 0.7 ? [0, 1] : t < 1 ? [-s * 0.9, 0.4] : [s * 0.25, 1]),
  cut: (t, s) => (t < 0.8 ? [0, 1] : [-s, 0.25]),
  fake: (t, s) => (t < 0.7 ? [0, 1] : t < 0.95 ? [s * 0.9, 0.4] : [-s, 0.3]),
} satisfies Record<string, Way>;
/** Sixty balls of it, a good thumb, a step toward the ball: how often the passer saw him open, how often he had it, when it was thrown, and how far the corner was as it came down. */
function balls(way: Way, level: number, feel: "B" | "C" = "C", /** One after the other, and he remembers them. */ row = false, gentle = false) {
  setParkField("lot");
  let open = 0, got = 0, early = 9, late = 0, far = 0;
  const N = 60;
  let last: OpenOne | null = null;
  for (let n = 0; n < N; n++) {
    const side = n % 2 ? 1 : -1, s = openOne({ off: L[0]!, def: L[1]!, play, rng: makeRng(n + 1) }, (["chest", "deep", "shoulder", "short"] as const)[n % 4]!, side, level, feel, gentle), r = makeRng(n * 31 + 7), press = 0.27 + r.normal() * 0.05;
    let at = 0, gap = -1;
    if (row && last) s.takes(last);
    last = s;
    s.snap();
    for (let i = 0; i < 60 * 14 && !(s.end && s.ready); i++) {
      const b = s.free.ball, m = s.me;
      if (s.flying && b && !b.loose) {
        at ||= s.t;
        const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 * s.way - m.y, q = Math.hypot(dx, dy), k = q < 0.12 ? 0 : Math.min(1, q / Math.max(0.1, left) / m.top + 0.03) / q;
        if (gap < 0 && left < 0.35) gap = Math.hypot(s.cb!.x - m.x, s.cb!.y - m.y);
        if (!m.leap && s.t - at > 0.2) s.run(dx * k, dy * k);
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
  it("straight on nobody gets open; a real fake wins most of them against an easy corner and about half against the best one, and then it is his", () => {
    for (const feel of ["B", "C"] as const) {
      const [easy, best] = [balls(WAYS.deep, 0.2, feel), balls(WAYS.deep, 0.9, feel)];
      expect(balls(WAYS.straight, 0.2, feel).open, feel).toBeLessThan(0.15);
      expect(easy.open, feel).toBeGreaterThan(0.7);
      expect(easy.got, feel).toBeGreaterThan(0.9);
      expect(best.open, feel).toBeGreaterThan(0.35);
      expect(best.open, feel).toBeLessThan(0.75);
      expect(best.got, feel).toBeGreaterThan(balls(WAYS.straight, 0.9, feel).got + 0.05);
    }
  });
  it("he learns: the same fake over and over opens him seldom, and one plain cut over and over does not beat a good one", () => {
    expect(balls(WAYS.deep, 0.5, "C", true).open).toBeLessThan(balls(WAYS.deep, 0.5).open / 2);
    expect(balls(WAYS.cut, 0.2).open).toBeGreaterThan(0.8);
    expect(balls(WAYS.cut, 0.7, "C", true).open).toBeLessThan(0.2);
    for (const feel of ["B", "C"] as const) expect(balls(WAYS.fake, 0.6, feel, true).open, feel).toBeLessThan(0.5);
  });
  it("a tight one is a fight, and the better he is the oftener it is his", () => {
    const [easy, mid, best] = [0.2, 0.6, 0.9].map((l) => balls(WAYS.straight, l).got) as [number, number, number];
    expect(easy).toBeGreaterThan(0.8);
    expect(mid).toBeLessThan(easy);
    expect(best).toBeLessThan(mid);
    expect(best).toBeGreaterThan(0.25);
  });
  it("somebody's very first balls: every fake works", () => expect(balls(WAYS.deep, 0.2, "C", true, true).open).toBeGreaterThan(0.95));
});
