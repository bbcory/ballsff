/** Chapter 5, "The Turn": every scene can come up and every answer is offered, whichever turn it is. */
import { describe, expect, it } from "vitest";
import { checkPack } from "../../tale/check";
import { from, given, make, own, told, turn } from "./fake-league";
import { NAME } from "./name";
import { SOMEBODY } from "./somebody";
import { TURN } from "./turn";

const BEFORE = [
  told("coach.house", [["me"], ["ok"]]), told("nickel.tenth", [["help", "corner"], ["made"]]), told("rectangle.tape", [["who"], ["just", "just-a-court"]]),
  told("payroll.title", [["key", "tay-key"], ["hired", "hired"]]), told("unpaid.march", [["ok", "unpaid"], ["keep"]]), told("plane.quiet-room", [["finish", "room"], ["sorry"]]), told("awning.up", [["good"], ["down"]]), told("awning.down", [["hold", "awning"], ["half"]]),
];
const silent = [...SOMEBODY.moments, ...NAME.moments].filter((m) => /\.(books\.year|dell\.comes|lawn\.sold)/.test(m.id));
const PACK = from("turn", { ...TURN, moments: [...silent, ...TURN.moments], people: (s) => [...SOMEBODY.people(s), ...NAME.people(s)] }, BEFORE);

describe("chapter 5", () => {
  it("has nothing wrong with it", () => {
    expect(own(checkPack(PACK, { careers: Number(process.env["CAREERS"] ?? 700), make, turn, given: given(BEFORE) }), silent)).toEqual([]);
  }, 400_000);
});
