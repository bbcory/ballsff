import { describe, expect, it } from "vitest";

import { irPlacedOn, readTimeline, timelineFromNews } from "../src/lib/injury-timeline";

const at = "2026-11-10T15:00:00Z";

describe("timelines from news", () => {
  it("week ranges", () => {
    expect(readTimeline("Claiborne is expected to miss 4-6 weeks with a high ankle sprain.", at)).toMatchObject({ earliest: "2026-12-08", latest: "2026-12-22" });
    expect(readTimeline("He'll be sidelined two to three weeks.", at)).toMatchObject({ earliest: "2026-11-24", latest: "2026-12-01" });
  });
  it("a single number and months", () => {
    expect(readTimeline("McLaurin will miss at least four weeks.", at)).toMatchObject({ earliest: "2026-12-08", latest: null });
    expect(readTimeline("He's expected to be out roughly two months.", at)?.earliest).toBe("2027-01-09");
  });
  it("a named week, season over, and back soon", () => {
    expect(readTimeline("Jackson is targeting a return in Week 15.", at)).toMatchObject({ week: 15 });
    expect(readTimeline("Torn ACL: season-ending surgery set for Tuesday.", at)?.seasonOver).toBe(true);
    expect(readTimeline("The team opened his 21-day practice window Wednesday.", at)?.soon).toBe(true);
  });
  it("negations and vague lines say nothing", () => {
    expect(readTimeline("He won't miss any time.", at)).toBeNull();
    expect(readTimeline("He's dealing with a knee injury.", at)).toBeNull();
  });
  it("takes the newest item that states one", () => {
    const now = Date.parse("2026-11-29T12:00:00Z");
    const t = timelineFromNews([
      { headline: "Out 2-4 weeks", published: "2026-11-01T12:00:00Z" },
      { headline: "Practice update", summary: "He did not practice. Coach says he is expected to miss 3-5 weeks.", published: "2026-11-20T12:00:00Z" },
    ], 45, now);
    expect(t?.earliest).toBe("2026-12-11");
    expect(t?.quote).toMatch(/3-5 weeks/);
  });
  it("finds when he went on IR", () => {
    expect(irPlacedOn([{ headline: "Commanders place Terry McLaurin on injured reserve", published: "2026-11-05T18:00:00Z" }])).toBe("2026-11-05");
  });
});
