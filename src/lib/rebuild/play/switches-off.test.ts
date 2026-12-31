// The five career changes that wait on the owner's answer: each is built and each is off.
import { expect, it } from "vitest";
import { MINDED } from "@/lib/career/nfl/engine/me";
import { GOAL } from "./goal";
import { DEEP, LANE } from "./sight";
import { CATCH_CAP } from "./takes/rec";

it("of the five changes only the honest lane is on", () => {
  expect([CATCH_CAP.on, GOAL.honest, LANE.honest, DEEP.honest, MINDED.honest]).toEqual([false, false, true, false, false]);
});
