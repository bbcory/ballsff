/** Chapter 7, "The Last One": every scene can come up and every answer is offered. */
import { describe, expect, it } from "vitest";
import { checkPack } from "../../tale/check";
import { AGAIN } from "./again";
import { from, given, make, own, told, turn } from "./fake-league";
import { NAME } from "./name";
import { SOMEBODY } from "./somebody";
import { LAST } from "./last";

const BEFORE = [
  told("van.stop", [["ice", "good-to-him"], ["walk"]]), told("goose.april", [["show", "goose"], ["lot"]]), told("traded.stool", [["carry", "stool"], ["name", "perry"]]), told("awning.down", [["hold", "awning"], ["no"]]), told("trey.partner", [["no"], ["want"]]),
  told("shoe.lid", [["scared", "true-one"], ["right"]]), told("rice.saw", [["a"], ["b"]]), told("ladder.face", [["sunny", "beside-sunny"], ["bell", "beside-bell"], ["dez", "beside-dez"], ["face"]]), told("wall.bigger", [["paint", "beside-him"], ["small"]]),
  told("socks.light", [["corner", "gave-corner"], ["move", "gave-move"], ["year"]]), told("stallbench.lacing", [["three", "gave-dell"], ["past"]]), told("bycar.asks", [["early", "dell-yes"], ["coach"]]), told("payroll.title", [["key", "tay-key"], ["hired"]]),
  told("hall.stands", [["stands", "cage-stands"], ["gone"]]), told("ceiling.nearby", [["thanks", "thursdays"], ["work"]]), told("press.finished", [["him"], ["why"]]),
];
const silent = [...SOMEBODY.moments, ...AGAIN.moments].filter((m) => /\.(books\.year|june\.comes|lawn\.sold)/.test(m.id));
const PACK = from("last", { ...LAST, moments: [...silent, ...LAST.moments], people: (s) => [...SOMEBODY.people(s), ...NAME.people(s)] }, BEFORE, 13);

describe("chapter 7", () => {
  it("has nothing wrong with it", () => {
    expect(own(checkPack(PACK, { careers: Number(process.env["CAREERS"] ?? 700), make, turn, given: given(BEFORE) }), silent)).toEqual([]);
  }, 400_000);
});
