import { describe, expect, it } from "vitest";
import { cleanDraftTime, countdownText, fromLocalInput, popupPhase, reminderDue, toLocalInput } from "../src/lib/draft-schedule";

const NOW = Date.parse("2026-11-14T15:00:00Z");
const M = 60_000, H = 60 * M;

describe("draft schedule", () => {
  it("keeps sensible times only", () => {
    expect(cleanDraftTime("2026-11-15T14:00:00Z", NOW)).toBe("2026-11-15T14:00:00.000Z");
    expect(cleanDraftTime("nope", NOW)).toBeNull();
    expect(cleanDraftTime("2028-01-01T00:00:00Z", NOW)).toBeNull();
    expect(cleanDraftTime("2026-11-10T00:00:00Z", NOW)).toBeNull();
    expect(cleanDraftTime(null, NOW)).toBeNull();
  });
  it("reminders land in their windows", () => {
    expect(reminderDue(NOW + 23.5 * H, NOW)).toBe("day");
    expect(reminderDue(NOW + 20 * H, NOW)).toBeNull();
    expect(reminderDue(NOW + 55 * M, NOW)).toBe("hour");
    expect(reminderDue(NOW + 30 * M, NOW)).toBeNull();
    expect(reminderDue(NOW + 9 * M, NOW)).toBe("soon");
    expect(reminderDue(NOW - 5 * M, NOW)).toBe("start");
    expect(reminderDue(NOW - 2 * H, NOW)).toBeNull();
  });
  it("countdown text", () => {
    expect(countdownText(2 * 86400_000 + 4 * H)).toBe("2d 4h");
    expect(countdownText(3 * H + 12 * M)).toBe("3h 12m");
    expect(countdownText(8 * M + 5000)).toBe("8m 05s");
    expect(countdownText(-1)).toBe("Now");
  });
  it("datetime inputs round-trip", () => {
    const iso = fromLocalInput("2026-11-15T09:00")!;
    expect(toLocalInput(iso)).toBe("2026-11-15T09:00");
    expect(fromLocalInput("")).toBeNull();
  });
  it("pop-up phases", () => {
    expect(popupPhase(NOW + 5 * H, NOW, null)).toBe("scheduled");
    expect(popupPhase(NOW + 10 * M, NOW, null)).toBe("starting");
    expect(popupPhase(NOW + 10 * M, NOW, "live")).toBe("live");
    expect(popupPhase(NOW + 5 * H, NOW, "complete")).toBeNull();
    expect(popupPhase(null, NOW, null)).toBeNull();
  });
});
