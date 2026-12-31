import { expect, it } from "vitest";
import { rngFor } from "./util";
import { otherHs } from "./run";

it("no opponent shares his school's nickname, and the other draws stay as they were", () => {
  for (let seed = 1; seed <= 400; seed++) {
    const was = otherHs(rngFor(seed, "t"), "Harlan"), now = otherHs(rngFor(seed, "t"), "Harlan", "Harlan Hawks");
    expect(now.name.endsWith(" Hawks")).toBe(false);
    if (!was.name.endsWith(" Hawks")) expect(now).toEqual(was);
  }
});
