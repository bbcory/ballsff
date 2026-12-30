import { expect, it } from "vitest";
import type { Ev } from "@/lib/rebuild/nba/play/sim";
import { upFor } from "./bench-ups";

const team = (i: number) => (i < 0 ? undefined : i < 5 ? 0 : 1) as 0 | 1 | undefined;
const up = (e: object) => upFor({ n: 1, ...e } as Ev, team);

it("each bench is up for its own", () => {
  expect(up({ k: "make", e: 2, kind: "dunk", pts: 2 })).toEqual({ team: 0, k: 1 });
  expect(up({ k: "make", e: 7, kind: "jumper", pts: 3 })).toEqual({ team: 1, k: 0.7 });
  expect(up({ k: "block", e: 2, by: 8 })).toEqual({ team: 1, k: 1 });
  expect(up({ k: "foul", on: 3, by: 8, shots: 1 })).toEqual({ team: 0, k: 0.85 });
});
it("nobody gets up for a lay-up, a free throw, a stumble or nobody at all", () => {
  expect(up({ k: "make", e: 2, kind: "layup", pts: 2 })).toBeNull();
  expect(up({ k: "make", e: 2, kind: "ft", pts: 1 })).toBeNull();
  expect(up({ k: "down", e: 2, by: 8, how: "stumble" })).toBeNull();
  expect(up({ k: "foul", on: 3, by: 8, shots: 2 })).toBeNull();
  expect(up({ k: "down", e: 2, by: -1, how: "flat" })).toBeNull();
});
