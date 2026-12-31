import { expect, test } from "vitest";
import { kickCues, type Kicked } from "./kicks";

const all: Kicked[] = ([{ end: "good" }, { end: "miss" }, { end: "post-good" }, { end: "post-miss" }, {}] as const).flatMap((how) =>
  [0.5, 2, 4.5].flatMap((hang) => [true, false].map((home): Kicked => ({ hang, home, ...how }))),
);

test("one thing at a time, the foot first", () => {
  for (const kick of all) {
    const cues = kickCues(kick);
    expect(cues[0]).toMatchObject({ what: "foot", at: 0 });
    cues.slice(1).forEach((c, i) => expect(c.at).toBeGreaterThanOrEqual(cues[i]!.at + cues[i]!.long));
  }
});
test("the crowd is the home side's", () => {
  const last = (end: Kicked["end"], home: boolean) => kickCues({ hang: 3, end, home }).at(-1)!.what;
  expect([last("good", true), last("miss", true), last("good", false), last("miss", false)]).toEqual(["roar", "groan", "groan", "roar"]);
  expect(kickCues({ hang: 4, home: true }).map((c) => c.what)).toEqual(["foot", "flight"]);
});
test("a block thumps on top of the foot, and the crowd answers for the other side", () => {
  const cues = kickCues({ hang: 0, end: "blocked", home: true });
  expect(cues.map((c) => c.what)).toEqual(["foot", "block", "groan"]);
  expect(cues[1]!.at).toBeLessThan(0.3);
  expect(kickCues({ hang: 0, end: "blocked", home: false }).at(-1)!.what).toBe("roar");
});
