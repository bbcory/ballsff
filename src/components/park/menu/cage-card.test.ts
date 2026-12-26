import { describe, expect, it } from "vitest";
import { cageCard } from "./cage-card";

const no = () => undefined;
describe("basketball's ONE ON ONE card", () => {
  it("is about the running row while there is one, also when his best is higher", () => {
    expect(cageCard({ won: [1, 2, 3], best: 5 }, "Teller", no)).toMatchObject({ best: 3, unit: "wins", under: "In a row", tap: "Next man", short: "Teller is next. He's better than the last one." });
    expect(cageCard({ won: [1], best: 0 }, "Teller", no).unit).toBe("win");
  });
  it("is about his best row when none is running, and says what it is to somebody new", () => {
    expect(cageCard({ won: [], best: 4 }, "Teller", no)).toMatchObject({ best: 4, under: "Best row", tap: "Beat it" });
    const fresh = cageCard({ won: [], best: 0 }, "Teller", no);
    expect(fresh.best).toBe(0);
    expect(fresh.line).toContain("first to 7");
  });
  it("says that a game the phone cut off is waiting, and how it stands", () => {
    const at = (cut: readonly [number, number], won: number, best: number) => cageCard({ won: Array(won).fill(0), best }, "Teller", no, cut);
    expect(at([5, 3], 2, 4)).toMatchObject({ short: "Teller is waiting. You're up 5 to 3.", tap: "Keep playing", best: 2, under: "In a row" });
    expect(at([1, 6], 0, 4)).toMatchObject({ short: "Teller is waiting. You're down 1 to 6.", best: 4, under: "Best row" });
    // (His very first game: no number yet, and the button says it all the same.)
    expect(at([2, 2], 0, 0)).toMatchObject({ line: "Teller is waiting. It's 2 all.", start: "Keep playing", best: 0 });
  });
  it("reminds him of what he knows about the next man, but a waiting game comes first", () => {
    expect(cageCard({ won: [1, 2, 3], best: 5 }, "Jet", no, null, "always goes right").short).toBe("Jet is next. You know he always goes right.");
    expect(cageCard({ won: [], best: 5 }, "Pops", no, null, "never drives").short).toBe("Pops is first. You know he never drives.");
    expect(cageCard({ won: [], best: 5 }, "Pops", no, [1, 2], "never drives").short).toContain("waiting");
  });
});
