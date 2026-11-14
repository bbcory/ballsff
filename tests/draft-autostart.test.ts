import { describe, expect, it } from "vitest";
import { draftBegunFor } from "../src/lib/draft-schedule";

const at = "2026-11-14T23:00:00Z";
describe("auto-start: has this draft time's draft begun?", () => {
  it("running drafts count, rookie drafts and no draft don't", () => {
    expect(draftBegunFor({ status: "live" }, at)).toBe(true);
    expect(draftBegunFor({ status: "paused" }, at)).toBe(true);
    expect(draftBegunFor({ status: "live", kind: "rookie" }, at)).toBe(false);
    expect(draftBegunFor(null, at)).toBe(false);
  });
  it("an old finished draft from before the time doesn't block the start", () => {
    expect(draftBegunFor({ status: "complete", started_at: "2026-11-01T00:00:00Z" }, at)).toBe(false);
    expect(draftBegunFor({ status: "complete", started_at: "2026-11-14T23:01:00Z" }, at)).toBe(true);
  });
});
