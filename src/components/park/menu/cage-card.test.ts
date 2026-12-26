import { describe, expect, it } from "vitest";
import { cageCard } from "./cage-card";

const no = () => undefined;
describe("basketball's ONE ON ONE card", () => {
  it("is about the running row while there is one, also when his best is higher", () => {
    expect(cageCard({ won: [1, 2, 3], best: 5 }, "Teller", no)).toMatchObject({ best: 3, unit: "wins", under: "In a row", tap: "Play Teller", short: "Teller is next. He's better than the last one." });
    expect(cageCard({ won: [1], best: 0 }, "Teller", no).unit).toBe("win");
  });
  it("is about his best row when none is running, and says what it is to somebody new", () => {
    expect(cageCard({ won: [], best: 4 }, "Teller", no)).toMatchObject({ best: 4, under: "Best streak", tap: "Beat it" });
    const fresh = cageCard({ won: [], best: 0 }, "Teller", no);
    expect(fresh.best).toBe(0);
    expect(fresh.line).toContain("first to 7");
  });
  it("says that a game the phone cut off is waiting, and how it stands", () => {
    const at = (cut: readonly [number, number], won: number, best: number) => cageCard({ won: Array(won).fill(0), best }, "Teller", no, { cut });
    expect(at([5, 3], 2, 4)).toMatchObject({ short: "Teller is waiting. You're up 5 to 3.", tap: "Keep playing", best: 2, under: "In a row" });
    expect(at([1, 6], 0, 4)).toMatchObject({ short: "Teller is waiting. You're down 1 to 6.", best: 4, under: "Best streak" });
    // (His very first game: no number yet, and the button says it all the same.)
    expect(at([2, 2], 0, 0)).toMatchObject({ line: "Teller is waiting. It's 2 all.", start: "Keep playing", best: 0 });
  });
  it("reminds him of what he knows about the next man, but a waiting game comes first", () => {
    const jet = "always goes right →";
    expect(cageCard({ won: [1, 2, 3], best: 5 }, "Jet", no, { next: jet })).toMatchObject({ short: "Jet is next. You know he always goes right →", tap: "Play Jet" });
    expect(cageCard({ won: [], best: 5 }, "Pops", no, { next: "never drives" }).short).toBe("Pops is first. You know he never drives.");
    expect(cageCard({ won: [], best: 5 }, "Pops", no, { cut: [1, 2], next: "never drives" }).short).toContain("waiting");
  });
  it("says how far away the man is who beat him", () => {
    const ahead = { name: "Jet", wins: 3, habit: "always goes right →" };
    expect(cageCard({ won: [], best: 3 }, "Pops", no, { ahead })).toMatchObject({ short: "Jet is 3 wins away. You know he always goes right →", tap: "Play Pops" });
    expect(cageCard({ won: [1, 1], best: 3 }, "Big Earl", no, { ahead: { ...ahead, wins: 1 } })).toMatchObject({ short: "Jet is 1 win away. You know he always goes right →", tap: "Play Big Earl" });
  });
  it("holds the rematch for him if he left at that moment", () => {
    expect(cageCard({ won: [1, 1, 1], best: 3 }, "Jet", no, { back: true, next: "always goes right →" })).toMatchObject({ short: "Jet is waiting. You know he always goes right →", tap: "Run it back", best: 3, under: "In a row" });
  });
});
