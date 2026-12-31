import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CITY_FILES, sparing } from "./town-warm";

describe("the City's files, fetched ahead", () => {
  it("are all really there", () => {
    expect(CITY_FILES.length).toBeGreaterThan(30);
    expect(CITY_FILES.filter((f) => !existsSync(join(process.cwd(), "public", f)))).toEqual([]);
    expect(new Set(CITY_FILES).size).toBe(CITY_FILES.length);
  });
  it("are left alone with data saver on or on a very slow line", () => {
    expect(sparing({ saveData: true })).toBe(true);
    expect(sparing({ effectiveType: "slow-2g" })).toBe(true);
    expect(sparing({ effectiveType: "4g" })).toBe(false);
    expect(sparing(undefined)).toBe(false);
  });
});
