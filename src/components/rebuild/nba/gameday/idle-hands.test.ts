import { describe, expect, it } from "vitest";
import { turn } from "./acts2";
import { IDLE, LANE, listFor } from "./idle-hands";

describe("hands with no ball near", () => {
  it("never has the same man of each team in the same pose, nor two of one five", () => {
    for (const lane of [false, true])
      for (let n = 0; n < 4000; n += 13) {
        const at = (team: number) => [0, 1, 2, 3, 4].map((p) => turn(listFor(LANE, team, lane), p, n, 260));
        const [a, b] = [at(0), at(1)];
        expect(new Set(a).size).toBe(5);
        expect(new Set(b).size).toBe(5);
        a.forEach((x, p) => expect(x).not.toBe(b[p]));
      }
  });
  it("keeps the old list when switched off", () => {
    IDLE.on = false;
    expect(listFor(["a", "b"], 1, true)).toEqual(["a", "b"]);
    IDLE.on = true;
  });
});
