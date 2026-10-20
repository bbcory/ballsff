import { describe, expect, it } from "vitest";
import { resolveInjuryStatus } from "../src/lib/injury-status";

describe("resolveInjuryStatus", () => {
  it("clears a stale NA tag on an active rostered player", () => {
    expect(resolveInjuryStatus({ team: "GB", status: "Active", injury_status: "NA" })).toBe("");
  });
  it("keeps real injury tags", () => {
    expect(resolveInjuryStatus({ team: "GB", status: "Active", injury_status: "Questionable" })).toBe("Questionable");
  });
});
