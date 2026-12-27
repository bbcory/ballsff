import { describe, expect, it } from "vitest";
import { ball, THUMBS } from "../../../../scripts/air/goals";
import { run } from "../../../../scripts/air/on";
import { THROWS } from "./air-practice";

/** How many of 150 a good thumb catches, and where the corner is as the ball leaves the hand. */
const with_ = (level: number, thumb = THUMBS.good) => {
  let got = 0, picks = 0, ahead = 0;
  for (let n = 0; n < 150; n++) {
    let first = true;
    const s = ball(n, "covered", thumb, level, undefined, (s) => {
      if (first && s.free.ball) (first = false), (ahead += (s.cb!.y - s.wr.y) / 150);
    });
    if (s.end?.kind === "caught" || s.end?.kind === "saved") got++;
    if (s.end?.kind === "picked") picks++;
  }
  return { got, picks, ahead };
};
describe("the computer's corner", () => {
  const [easy, mid, best] = [with_(0.1), with_(0.5), with_(0.9)];
  it("isn't run past: he is on top of his man as the ball is thrown", () => {
    for (const c of [easy, mid, best]) expect(c.ahead).toBeGreaterThan(0.3);
  });
  it("takes more the better he is, and mostly by knocking it away", () => {
    expect(easy.got).toBeGreaterThan(mid.got);
    expect(mid.got).toBeGreaterThan(best.got);
    expect(easy.got).toBeGreaterThan(100);
    expect(best.got).toBeLessThan(105);
    expect(best.picks).toBeLessThan((150 - best.got) / 3);
  });
  it("a perfect press is worth it against the best one too", () => {
    expect(with_(0.9, THUMBS.perfect).got).toBeGreaterThan(best.got + 20);
  });
});

describe("the corner in a run of balls", () => {
  it("a perfect press is the best there is against every one of them", () => {
    for (const level of [0.1, 0.5, 0.9]) {
      const [perfect, good] = [THUMBS.perfect, THUMBS.good].map((t) => {
        let got = 0, ended: unknown = null;
        run(60, 1, 0, t, level, undefined, (s) => {
          if (!s.end || s.end === ended) return;
          ended = s.end;
          if (!THROWS[s.kind].past && /caught|saved/.test(s.end.kind)) got++;
        });
        return got;
      });
      expect(perfect, `level ${level}`).toBeGreaterThan(good!);
    }
  });
  it("costs a good thumb about what he should at each level: 90, 75, 60 of 100 caught", () => {
    const caught = (level: number) => {
      let n = 0, got = 0, ended: unknown = null;
      for (const seed of [1, 2, 3, 4]) run(60, seed, 0, THUMBS.good, level, undefined, (s) => {
        if (!s.end || s.end === ended) return;
        ended = s.end;
        if (!THROWS[s.kind].past) n++, (got += s.end.kind === "caught" || s.end.kind === "saved" ? 1 : 0);
      });
      return (100 * got) / n;
    };
    for (const [level, goal] of [[0.1, 90], [0.5, 75], [0.9, 60]] as const) expect(Math.abs(caught(level) - goal), `level ${level}`).toBeLessThan(12);
  });
  it("is at his man and goes up with him most of the time, and never slaps the same ball twice", () => {
    let balls = 0, fights = 0, behind = 0, n0 = 0;
    let first = true, near = 9, up = false, ended: unknown = null, swats = 0, most = 0;
    run(60, 2, 0, THUMBS.good, 0.5, undefined, (s) => {
      const c = s.cb!, m = s.me;
      if (s.flying && first) (first = false), (swats = 0), (behind += (c.y - m.y) * s.way < 0 ? 1 : 0);
      if (s.flying && !s.free.ball!.loose) (near = Math.hypot(c.x - m.x, c.y - m.y)), (up = c.up > 0.05);
      for (const e of s.free.events.slice(n0)) if (/:swat$/.test(e)) most = Math.max(most, ++swats);
      n0 = s.free.events.length;
      if (s.end && s.end !== ended) {
        [ended, first] = [s.end, true];
        if (!THROWS[s.kind].past) balls++, (fights += near < 1.5 && up ? 1 : 0);
      }
    });
    expect(fights / balls).toBeGreaterThan(0.7);
    expect(behind).toBeLessThan(6);
    expect(most).toBe(1);
  });
  it("lets go of him: within 0.3 s of landing the two are apart, and he isn't slowed by it", () => {
    const apart: number[] = [];
    let ended: unknown = null, c: (typeof s0)["cb"] = null, land = 0;
    const s0 = ball(0, "covered", THUMBS.good, 0.5);
    run(60, 1, 0, THUMBS.good, 0.5, undefined, (s) => {
      const m = s.me;
      if (s.end && s.end !== ended) (ended = s.end), (c = Math.hypot(s.cb!.x - m.x, s.cb!.y - m.y) < 1.5 ? s.cb : null), (land = 0);
      if (!c || m.leap || c.leap) return;
      // (Both on the grass after a dive: they lie where they lie.)
      if (m.down > 0 || c.down > 0) return void (c = null);
      land ||= s.free.t;
      if (Math.hypot(c.x - m.x, c.y - m.y) > 1.5) apart.push(s.free.t - land), (c = null);
      else if (s.free.t - land > 2) apart.push(9), (c = null);
    });
    apart.sort((a, b) => a - b);
    expect(apart.length).toBeGreaterThan(20);
    expect(apart[Math.floor(apart.length * 0.9)]!).toBeLessThan(0.3);
  });
});
