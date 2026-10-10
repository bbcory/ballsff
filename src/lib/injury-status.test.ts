import { describe, expect, it } from "vitest";
import { resolveInjuryStatus } from "./injury-status";

describe("resolveInjuryStatus", () => {
  it("marks an injured free agent as Out", () => {
    expect(resolveInjuryStatus({ team: null, status: "Active", injury_status: "", injury_body_part: "Knee - ACL" })).toBe("Out");
  });
  it("uses Injured Reserve roster status when the tag is blank", () => {
    expect(resolveInjuryStatus({ team: "MIA", status: "Injured Reserve", injury_status: null })).toBe("IR");
  });
  it("keeps a healthy free agent healthy", () => {
    expect(resolveInjuryStatus({ team: null, status: "Active", injury_status: null })).toBe("");
  });
  it("keeps an explicit tag", () => {
    expect(resolveInjuryStatus({ team: "KC", status: "Active", injury_status: "Questionable" })).toBe("Questionable");
  });
});
