/** Chapter 4, "Your Name Up": every scene can come up and every answer is offered. */
import { describe, expect, it } from "vitest";
import { checkPack } from "../../tale/check";
import { from, given, make, own, told, turn } from "./fake-league";
import { NAME } from "./name";
import { SOMEBODY } from "./somebody";

const BEFORE = [
  told("tay.pharmacy", [["two"], ["not"]]), told("agent.can", [["no", "unsigned"], ["sign", "can"]]), told("chair.how", [["how"], ["spoke", "spoke-up"]]),
  told("payroll.title", [["key", "tay-key"], ["hired", "hired"]]), told("payroll.name", [["director", "director"], ["none"]]), told("director.kitchen", [["go"], ["no", "said-no"]]), told("sandals.bus", [["food", "fed-bell"], ["next"]]), told("wall.panel", [["grey"], ["star"]]), told("pages.today", [["a"], ["b"]]),
];
// (Where Dez and Sunny are is settled by chapter 3's silent summers.)
const silent = SOMEBODY.moments.filter((m) => m.id.startsWith("nba.books."));
const PACK = from("name", { ...NAME, moments: [...silent, ...NAME.moments], people: (s) => [...SOMEBODY.people(s), ...NAME.people(s)] }, BEFORE);

describe("chapter 4", () => {
  it("has nothing wrong with it", () => {
    expect(own(checkPack(PACK, { careers: Number(process.env["CAREERS"] ?? 700), make, turn, given: given(BEFORE) }), silent)).toEqual([]);
  }, 400_000);
});
