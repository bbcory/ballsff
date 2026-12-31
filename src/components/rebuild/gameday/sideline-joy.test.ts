import { expect, it } from "vitest";
import { caughtAt, downJoy, joyOf } from "./sideline-joy";

const sim = (defTd = false) => ({ byId: new Map([["a", { side: "o" }], ["b", { side: "d" }]]), result: { defTd } }) as never;
it("each bench is glad about its own", () => {
  expect(["td", "catch", "broken", "truck"].map((e) => joyOf(e, sim()))).toEqual([1, 1, 1, 1]);
  expect(["pick", "fumble", "sack"].map((e) => joyOf(e, sim()))).toEqual([-1, -1, -1]);
  expect([joyOf("td", sim(true)), joyOf("ko:koTruck:a:b", sim()), joyOf("ko:koHit:b:a", sim()), joyOf("juke", sim()), joyOf("ko:koHit:x:y", sim())]).toEqual([-1, 1, -1, null, null]);
});
it("a down counts by how big it was", () => {
  expect([1, 9, 15, 40].map(caughtAt)).toEqual([0, 0.2, 0.6, 1]);
  const d = (kind: "run" | "inc" | "sack", yards: number, down: number, toGo: number) => downJoy({ kind, yards, td: false }, down, toGo);
  expect([d("run", 4, 1, 10), d("run", 27, 1, 10), d("run", 17, 2, 10), d("inc", 0, 2, 5)]).toEqual([null, { k: 1, joy: 1 }, { k: 0.6, joy: 1 }, null]);
  // Third and fourth: made, not made, and a long gain that still came up short. The down not known: only the yards.
  expect([d("run", 3, 3, 2), d("inc", 0, 3, 5), d("run", 1, 4, 1), d("run", 17, 4, 20), d("run", 17, 0, 20)]).toEqual([{ k: 0.6, joy: 1 }, { k: 0.6, joy: -1 }, { k: 1, joy: 1 }, { k: 1, joy: -1 }, { k: 0.6, joy: 1 }]);
  // A sack, a turnover and a touchdown have had their own word.
  expect([d("sack", -7, 3, 5), downJoy({ kind: "int", yards: 20, td: false }, 3, 5), downJoy({ kind: "run", yards: 30, td: true }, 1, 10)]).toEqual([null, null, null]);
});
