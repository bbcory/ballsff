import { describe, expect, it } from "vitest";
import { movesFor, saying } from "./moves";

describe("what somebody does while he says a line", () => {
  it("goes with the words first", () => {
    expect(movesFor("Yeah. I'm coming.").does).toBe("nod");
    expect(movesFor("No. Not tonight.").does).toBe("no");
    expect(movesFor("I don’t know, man.").does).toBe("shrug");
    expect(movesFor("Look at that gym.").does).toBe("chin");
    // (Not knowing is a shrug, also when it starts with a no.)
    expect(movesFor("No idea.", "hurt").does).toBe("shrug");
  });
  it("isn't fooled by the same words further in, or about something else", () => {
    for (const t of ["They don't know him yet.", "They still won't sit with me.", "That one I'll print.", "Look at me now.", "No note. You ring your own line in pen."]) expect(movesFor(t).does, t).toBeNull();
  });
  it("then with how he feels", () => {
    expect(movesFor("You left without a word.", "hurt")).toEqual({ stands: "easy", does: "away" });
    expect(movesFor("We'll see on Friday.", "tense")).toEqual({ stands: "folded", does: "chin" });
    expect(movesFor("We'll see on Friday.", "tense", true).stands, "in pads").toBe("hips");
    expect(movesFor("Thirty-one points.", "proud")).toEqual({ stands: "hips", does: "nod" });
    expect(movesFor("The bus leaves at six.", "easy")).toEqual({ stands: "easy", does: null });
  });
  it("lasts about as long as the line, never forever", () => {
    expect(saying("Yeah.")).toBeCloseTo(1.2);
    expect(saying("one two three four five six seven eight nine ten")).toBeCloseTo(3.4);
    expect(saying("word ".repeat(80))).toBe(7);
  });
});
