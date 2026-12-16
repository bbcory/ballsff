import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/perfect-lineup";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("perfect-lineup", () => {
  contract(mod);
  it("the beater outscores the worst lineup and best beats worst", () => {
    const d = built(mod, 1).data as { best: { total: number }; worst: { total: number }; beater: { total: number } };
    expect(d.beater.total).toBeGreaterThan(d.worst.total);
    expect(d.best.total).toBeGreaterThan(d.worst.total);
  });
});
