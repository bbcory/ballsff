import { describe, expect, it } from "vitest";
import { overWords } from "./over";

describe("the card after a game at the Lot", () => {
  it("names the computer team behind the score", () => {
    expect(overWords(true, false, "Night Class")).toEqual({ head: "You win", after: "Night Class" });
    expect(overWords(false, false, "Night Class")).toEqual({ head: "They win", after: "Night Class" });
  });
  it("never names a computer team between two people", () => {
    expect(overWords(true, true, "Night Class", "Sam")).toEqual({ head: "You win", after: "" });
    expect(overWords(false, true, "Night Class", "Sam")).toEqual({ head: "Sam wins", after: "" });
    expect(overWords(false, true, "Night Class")).toEqual({ head: "They win", after: "" });
    expect(overWords(false, true, "Night Class", "   ")).toEqual({ head: "They win", after: "" });
    expect(overWords(false, true, "Night Class", "A very long name indeed").head).toBe("A very long wins");
  });
});
