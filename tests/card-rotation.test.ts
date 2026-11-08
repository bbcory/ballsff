import { describe, expect, it } from "vitest";

import { activeSet, HOLD_END, nextSet, pauseRotation, resumeRotation, rotationPaused, type CardSetInfo } from "@/lib/packs";

const set = (id: string, number: number, startsOn: string, endsOn: string, extra: Partial<CardSetInfo> = {}): CardSetInfo => ({ id, number, name: id, design: "halo", color: "#ffffff", tagline: "", startsOn, endsOn, approved: true, legacy: false, ...extra });
const apply = (sets: CardSetInfo[], plan: { id: string; startsOn: string; endsOn: string }[]) => sets.map((s) => ({ ...s, ...(plan.find((p) => p.id === s.id) ?? {}) }));

describe("set rotation switch", () => {
  const sets = [
    set("founders", 0, "2026-09-01", "2026-11-05", { legacy: true }),
    set("genesis", 1, "2026-11-06", "2026-11-19"),
    set("meridian", 2, "2026-11-20", "2026-12-03"),
    set("circuit", 3, "2026-12-04", "2026-12-17"),
  ];

  it("pausing keeps the live set and queues the rest in order", () => {
    const paused = apply(sets, pauseRotation(sets, "2026-11-08"));
    expect(paused.find((s) => s.id === "genesis")!.endsOn).toBe(HOLD_END);
    expect(rotationPaused(paused, "2026-11-08")).toBe(true);
    // Weeks later, Genesis is still the live set and nothing has started.
    expect(activeSet(paused, "2027-02-01")!.id).toBe("genesis");
    const m = paused.find((s) => s.id === "meridian")!, c = paused.find((s) => s.id === "circuit")!;
    expect(m.startsOn < c.startsOn).toBe(true);
    expect(m.startsOn >= "2100-01-01").toBe(true);
  });

  it("turning it on gives the live set 14 more days, then sets run back to back", () => {
    const paused = apply(sets, pauseRotation(sets, "2026-11-08"));
    const on = apply(paused, resumeRotation(paused, "2027-01-10"));
    expect(on.find((s) => s.id === "genesis")!.endsOn).toBe("2027-01-23");
    expect(on.find((s) => s.id === "meridian")).toMatchObject({ startsOn: "2027-01-24", endsOn: "2027-02-06" });
    expect(on.find((s) => s.id === "circuit")).toMatchObject({ startsOn: "2027-02-07", endsOn: "2027-02-20" });
    expect(rotationPaused(on, "2027-01-10")).toBe(false);
    expect(activeSet(on, "2027-01-24")!.id).toBe("meridian");
    expect(nextSet(on, "2027-01-10")!.id).toBe("meridian");
  });
});
