import { describe, expect, it } from "vitest";
import { cageCard } from "./cage-card";

const no = () => undefined;
describe("basketball's ONE ON ONE card", () => {
  it("is about the running row while there is one, also when his best is higher", () => {
    expect(cageCard({ won: [1, 2, 3], best: 5 }, "Teller", no)).toMatchObject({ best: 3, unit: "wins", under: "In a row", tap: "Next man", short: "Teller is next. He's better than the last one." });
    expect(cageCard({ won: [1], best: 0 }, "Teller", no).unit).toBe("win");
  });
  it("is about his best row when none is running, and says what it is to somebody new", () => {
    expect(cageCard({ won: [], best: 4 }, "Teller", no)).toMatchObject({ best: 4, under: "Your best row", tap: "Beat it" });
    const fresh = cageCard({ won: [], best: 0 }, "Teller", no);
    expect(fresh.best).toBe(0);
    expect(fresh.line).toContain("first to 7");
  });
});
