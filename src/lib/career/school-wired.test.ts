import { describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { boardOf } from "./nfl/world/hs";
import { SCHOOL_LIFE, lifeOn, newSchools } from "./school-life";

describe("school life is for new careers in the new look", () => {
  it("is off with the look off, and off for a career made before", () => {
    forceArcade(false);
    expect(newSchools()).toBe(false);
    expect(lifeOn({ schools: true })).toBe(false);
    forceArcade(true);
    expect(newSchools()).toBe(SCHOOL_LIFE.on);
    expect(lifeOn({})).toBe(false);
    expect(typeof boardOf).toBe("function");
  });
});
