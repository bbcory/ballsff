/** Chapter 6, "The Chair Again": every scene can come up and every answer is offered. */
import { describe, expect, it } from "vitest";
import { checkPack } from "../../tale/check";
import { AGAIN } from "./again";
import { from, given, make, own, told, turn } from "./fake-league";
import { NAME } from "./name";
import { SOMEBODY } from "./somebody";

const BEFORE = [
  told("bycar.asks", [["early", "dell-yes"], ["coach", "dell-no"]]), told("letter.camp", [["write", "camp-letter"], ["someone"]]), told("chair.young-man", [["show", "dez-showed"], ["other"]]), told("chair.knee", [["need", "knee"], ["did", "knee"]]),
  told("agent.can", [["sign", "can"], ["no"]]), told("night.november", [["chair", "took-it"], ["ask", "took-it"]]), told("press.finished", [["him"], ["why"], ["time"]]), told("chair.how", [["retire"], ["want"], ["else"]]), told("night.number-after", [["a"], ["b"]]),
  told("hall.falls", [["gone", "cage-gone"], ["stands"]]),
];
const silent = SOMEBODY.moments.filter((m) => /\.books\.year/.test(m.id));
const PACK = from("again", { ...AGAIN, moments: [...silent, ...AGAIN.moments], people: (s) => [...SOMEBODY.people(s), ...NAME.people(s)] }, BEFORE, 7);

describe("chapter 6", () => {
  it("has nothing wrong with it", () => {
    expect(own(checkPack(PACK, { careers: Number(process.env["CAREERS"] ?? 700), make, turn, given: given(BEFORE) }), silent)).toEqual([]);
  }, 400_000);
});
