import { expect, it } from "vitest";
import { joyOf } from "./sideline-joy";

const sim = (defTd = false) => ({ byId: new Map([["a", { side: "o" }], ["b", { side: "d" }]]), result: { defTd } }) as never;
it("each bench is glad about its own", () => {
  expect(["td", "catch", "broken", "truck"].map((e) => joyOf(e, sim()))).toEqual([1, 1, 1, 1]);
  expect(["pick", "fumble", "sack"].map((e) => joyOf(e, sim()))).toEqual([-1, -1, -1]);
  expect([joyOf("td", sim(true)), joyOf("ko:koTruck:a:b", sim()), joyOf("ko:koHit:b:a", sim()), joyOf("juke", sim()), joyOf("ko:koHit:x:y", sim())]).toEqual([-1, 1, -1, null, null]);
});
