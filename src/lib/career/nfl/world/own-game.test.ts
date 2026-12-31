import { describe, expect, it } from "vitest";
import type { Player } from "@/lib/rebuild/types";
import { asHeWas } from "./pro";

describe("hurt by the league's copy of his own game", () => {
  it("is as he was before it, and nothing happens to a sound man", () => {
    const me = { st: "ir", inj: { t: "Broken leg", w: 8, at: 3 } } as unknown as Player;
    asHeWas(me, "act");
    expect([me.inj, me.st]).toEqual([undefined, "act"]);
    const well = { st: "ps" } as unknown as Player;
    asHeWas(well, "act");
    expect(well.st).toBe("ps");
  });
});
