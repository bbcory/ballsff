import { expect, test } from "vitest";
import { kickCues, type Kicked } from "./kicks";

const all: Kicked[] = (["good", "miss", "post-good", "post-miss", undefined] as const).flatMap((end) =>
  [0.5, 2, 4.5].flatMap((hang) => [true, false].map((home) => ({ hang, end, home }))),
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
