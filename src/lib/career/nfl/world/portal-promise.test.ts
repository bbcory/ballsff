import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = (f: string) => readFileSync(`src/lib/career/nfl/world/${f}`, "utf8");

describe("the portal's promise", () => {
  it("is behind its own switch, and held the way a recruiting one is", () => {
    expect(src("college.ts")).toContain("PORTAL_PROMISE.on && arcadeOn()");
    expect(src("world.ts")).toContain("portalPromiseOn() && transferRoom(");
    expect(src("world.ts")).toContain('col.promise = { what: "Promised a real shot to start", by: 6 }');
  });
});
