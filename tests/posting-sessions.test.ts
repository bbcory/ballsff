import { describe, expect, it } from "vitest";
import { fileClock, packFolder, packSchedule, safeName, sessionAt, sessionForPost, sessionPushDue, sessionWindows, workingSession } from "../src/lib/posting-sessions";
import { crc32, makeZip } from "../src/lib/zip";
import { easternToUtc, planDay } from "../src/lib/content-plan";

const at = (day: string, time: string) => Date.parse(easternToUtc(day, time));

describe("posting sessions", () => {
  // 2026-11-09 is a Monday.
  it("runs weekday mornings, Saturday 2:30 AM and Sunday 6:45 PM, each ending where the next starts", () => {
    const list = sessionWindows("2026-11-09", 7);
    expect(list.map((s) => s.key)).toEqual(["2026-11-09@07:30", "2026-11-10@07:30", "2026-11-11@07:30", "2026-11-12@07:30", "2026-11-13@07:30", "2026-11-14@02:30", "2026-11-15@18:45"]);
    for (let i = 0; i < list.length - 1; i++) expect(list[i]!.endsAt).toBe(list[i + 1]!.startsAt);
  });

  it("puts every TikTok post of a football week in exactly one session, with the sizes planned", () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 7; i++) {
      const day = `2026-11-${String(9 + i).padStart(2, "0")}`;
      for (const p of planDay(day).filter((x) => x.platform === "tiktok")) {
        const s = sessionForPost(easternToUtc(day, p.time), day)!;
        counts.set(s.key, (counts.get(s.key) ?? 0) + 1);
      }
    }
    // Saturday's session takes all of Saturday plus Sunday until 6:45 PM.
    const sat = counts.get("2026-11-14@02:30")!;
    expect(sat).toBeGreaterThanOrEqual(7);
    expect(counts.get("2026-11-10@07:30")).toBe(5);
    expect([...counts.values()].reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(30);
  });

  it("knows the current session and works ahead between sessions", () => {
    expect(sessionAt(at("2026-11-10", "12:00"), "2026-11-10")?.key).toBe("2026-11-10@07:30");
    // Sunday 1 AM still belongs to Saturday's session.
    expect(sessionAt(at("2026-11-15", "01:00"), "2026-11-15")?.key).toBe("2026-11-14@02:30");
    expect(workingSession(at("2026-11-10", "12:00"), "2026-11-10")).toMatchObject({ current: true });
  });

  it("pushes only in the first 90 minutes of a session", () => {
    expect(sessionPushDue(at("2026-11-10", "07:31"), "2026-11-10")?.key).toBe("2026-11-10@07:30");
    expect(sessionPushDue(at("2026-11-10", "08:55"), "2026-11-10")?.key).toBe("2026-11-10@07:30");
    expect(sessionPushDue(at("2026-11-10", "09:05"), "2026-11-10")).toBeNull();
    expect(sessionPushDue(at("2026-11-15", "18:50"), "2026-11-15")?.key).toBe("2026-11-15@18:45");
  });
});

describe("TikTok pack", () => {
  it("names folders in posting order with a safe time", () => {
    expect(fileClock("16:08")).toBe("4-08 PM");
    expect(fileClock("00:15")).toBe("12-15 AM");
    expect(packFolder(3, "2026-11-10", "16:08", "Fair or fleece? A/B: trade")).toBe("03 - Tue 4-08 PM - Fair or fleece AB trade");
    expect(safeName("???")).toBe("Post");
  });

  it("writes a schedule sheet", () => {
    const s = packSchedule([{ day: "2026-11-10", time: "09:26", title: "Waiver adds", caption: "x", slides: 4 }]);
    expect(s).toContain("01. Tue 11/10 at 9:26 AM ET - Waiver adds (4 images)");
  });

  it("builds a valid stored zip", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const z = makeZip([{ name: "a/b.txt", data: new TextEncoder().encode("hi") }]);
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(z.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(z.length - 12, true)).toBe(1);
  });
});

describe("TikTok LIVE days", () => {
  it("adds a teaser TikTok before each football-season stream, inside the 5-a-day cap", async () => {
    const { streamOn, liveTeaser } = await import("../src/lib/stream-plan");
    for (const day of ["2026-11-15", "2026-11-11", "2026-11-12"]) {
      const slot = streamOn(day)!;
      const tik = planDay(day).filter((p) => p.platform === "tiktok");
      expect(tik.some((p) => p.kind === "app_live" && p.time === slot.teaser)).toBe(true);
      expect(tik.length).toBeLessThanOrEqual(5);
    }
    expect(streamOn("2026-11-10")).toBeNull();
    expect(streamOn("2026-03-15")).toBeNull();
    expect(liveTeaser(streamOn("2026-11-15")!).headline).toBe("LIVE at 11:00 AM ET: start/sit");
  });
});

describe("TikTok times", () => {
  it("land on 5-minute marks (TikTok Studio's scheduler) and never collide; X keeps its minute", async () => {
    const { snapTime } = await import("../src/lib/content-plan");
    expect(snapTime("09:26")).toBe("09:25");
    expect(snapTime("16:08")).toBe("16:10");
    expect(snapTime("12:31", 5, true)).toBe("12:35");
    expect(snapTime("23:58")).toBe("23:55");
    for (let i = 0; i < 14; i++) {
      const day = `2026-11-${String(9 + i).padStart(2, "0")}`;
      const tik = planDay(day).filter((p) => p.platform === "tiktok").map((p) => p.time);
      for (const t of tik) expect(Number(t.slice(3)) % 5).toBe(0);
      expect(new Set(tik).size).toBe(tik.length);
    }
    expect(planDay("2026-11-10").some((p) => p.platform === "x" && p.time === "09:04")).toBe(true);
  });
});
