import { describe, expect, it } from "vitest";

import { homeOf, HOURS, hourOf } from "./arcade-hours";

const TEAMS =
  "Los Angeles,Washington,New York,Denver,Las Vegas,Miami,Chicago,Dallas,Boston,Seattle,Houston,Atlanta,Detroit,Buffalo,Phoenix,Tampa".split(
    ",",
  );

describe("arcade evenings and home fields", () => {
  it("two phones on the same game see the same evening, whoever is asked first", () => {
    for (const a of TEAMS) for (const b of TEAMS) expect(hourOf(a, b)).toBe(hourOf(b, a));
  });
  it("mostly under the lights, and every kind of evening comes up", () => {
    const all = TEAMS.flatMap((a, i) => TEAMS.slice(i + 1).map((b) => hourOf(a, b)));
    const n = (id: string) => all.filter((x) => x === id).length;
    expect(n("night") + n("dusk")).toBeGreaterThan(all.length * 0.45);
    for (const id of Object.keys(HOURS)) expect(n(id), id).toBeGreaterThan(0);
  });
  it("home fields are steady, and hardly any two are alike", () => {
    expect(homeOf("Denver")).toEqual(homeOf("Denver"));
    expect(new Set(TEAMS.map((t) => JSON.stringify(homeOf(t)))).size).toBeGreaterThan(
      TEAMS.length - 2,
    );
  });
  it("whatever the evening, the middle of the field is far brighter than its edge", () => {
    for (const h of Object.values(HOURS)) expect(h.field.mid).toBeGreaterThan(h.field.edge * 1.6);
  });
});
