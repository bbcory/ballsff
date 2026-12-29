import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "../../field";
import { L, play } from "../../../../../scripts/air/feel";
import { drives, pairLine } from "../../../../../scripts/air/two";
import type { TwoOnTwo } from "@/lib/rebuild/play/two-on-two";
import { BITES, bitesOn } from "./bites";
import { newDrive, twoOnTwo } from "./drive";

const was = BITES.on;
afterEach(() => ((BITES.on = was), setParkField(null)));
type Way = (t: number, side: number) => [number, number];
const straight: Way = () => [0, 1], cut: Way = (t, s) => (t < 0.8 ? [0, 1] : [-s, 0.25]), fake: Way = (t, s) => (t < 0.7 ? [0, 1] : t < 1 ? [-s * 0.9, 0.4] : [s * 0.25, 1]);
/** Fifty downs until the ball is gone: how often he fell for it, and how often the passer had him open. */
function downs(row: number, way: Way, again = false) {
  setParkField("lot");
  BITES.on = true;
  let fell = 0, open = 0, last: TwoOnTwo | null = null;
  for (let n = 0; n < 50; n++) {
    const s = twoOnTwo({ off: L[0]!, def: pairLine(row), play, rng: makeRng(n + 1) }, { ...newDrive(null, row, true), n: again ? 1 : n }, "B"), side = s.me.x < 26.6 ? -1 : 1;
    if (last) s.takes(last);
    last = s;
    let saw = false;
    s.snap();
    for (let i = 0; i < 260 && s.gone0; i++) s.run(...way(s.t, side)), (saw ||= s.t < 3.2 && s.seesMe), s.step();
    if (s.fooled) fell++;
    if (saw) open++;
  }
  return { fell: fell / 50, open: open / 50 };
}
describe("TWO ON TWO, the corner on him thinks", () => {
  it("is on (Cory: yes, Dec 29, 2026), and turned off a down is today's: nobody is fooled, and the corner's thinking touches nothing", () => {
    expect(was).toBe(true);
    setParkField("lot");
    const path = (on: boolean) => {
      BITES.on = on;
      const s = twoOnTwo({ off: L[0]!, def: pairLine(0), play, rng: makeRng(3) }, newDrive(null, 0, true), "B"), side = s.me.x < 26.6 ? -1 : 1, out: string[] = [];
      s.snap();
      for (let i = 0; i < 400 && !s.end; i++) s.run(...fake(s.t, side)), s.step(), out.push([s.me, s.mate, s.cb1, s.cb2].map((m) => `${m.x} ${m.y}`).join(" ") + (s.free.ball ? ` ${s.free.ball.x} ${s.free.ball.aim.t}` : ""));
      return { out, fooled: s.fooled };
    };
    const off = path(false);
    expect(off.fooled).toBe(false);
    expect(path(true).out).not.toEqual(off.out);
  });
  it("getting free toward the sideline pays: the ball is fired there, and the corner who was shaken doesn't get back to it", () => {
    let got = 0, thrown = 0;
    BITES.on = true;
    for (const s of drives("B", "good", 40).downs) if (s.wr === s.me && !s.thrownAway && s.fooled) thrown++, (got += Number(s.end?.kind === "caught" || s.end?.kind === "saved"));
    expect(thrown).toBeGreaterThan(20);
    expect(got / thrown).toBeGreaterThan(0.88);
  }, 30000);
  it("a new fake opens him: nearly always against the first pair, about one in three against the last", () => {
    const [first, third, fifth] = [0, 2, 4].map((r) => downs(r, fake)) as [ReturnType<typeof downs>, ReturnType<typeof downs>, ReturnType<typeof downs>];
    expect(first.open).toBeGreaterThan(0.8);
    expect(third.open).toBeGreaterThan(0.4);
    expect(third.open).toBeLessThan(first.open);
    expect(fifth.open).toBeGreaterThan(0.2);
    expect(fifth.open).toBeLessThan(0.6);
  });
  it("the same one again in the same drive works far less often; another drive, and it is forgotten", () => {
    expect(downs(1, fake, true).open).toBeLessThan(downs(1, fake).open / 2);
  });
  it("running straight on opens nobody, and one plain cut still beats the first pair", () => {
    for (const r of [0, 2, 4]) expect(downs(r, straight).open).toBe(0);
    expect(downs(0, cut).open).toBeGreaterThan(0.8);
  });
});
