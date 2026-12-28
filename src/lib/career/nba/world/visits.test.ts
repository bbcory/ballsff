import { describe, expect, it } from "vitest";
import { act } from "../../core";
import { begin, step, testKit } from "./testkit";

describe("college visits", () => {
  it("never asks for more visits than there are schools", { timeout: 60000 }, () => {
    const k = testKit();
    let s = begin(k, { seed: 3 });
    for (let i = 0; i < 40 && (s.world as any).hs?.step !== "visits"; i++) s = step(k, s);
    const hs = (s.world as any).hs;
    expect(hs.step).toBe("visits");
    s = { ...s, world: { ...(s.world as any), hs: { ...hs, offers: [{ ...hs.offers[0], visited: 0 }] } } };
    const t = k.world.now(s.world, s.player).todos[0]!;
    expect(t.many?.n ?? 1).toBe(1);
    const school = t.options!.find((o) => o.id !== "done")!;
    s = act(k, s, t.id, { option: school.id }).save;
    expect((s.world as any).hs.step).not.toBe("visits");
  });
});
