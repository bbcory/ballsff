import { describe, expect, it } from "vitest";
import { whereIs } from "./where";

describe("the place fits the words", () => {
  it.each([
    ["A hotel room, the bed pushed to the wall.", "office", "hotel"],
    ["Your parent's kitchen. Three days.", "home", "kitchen"],
    ["Your parent's car, or yours.", "home", "car"],
    ["On the plane, beside a man you have been sitting next to for a month.", "bus", "plane"],
    ["Coral Street. A man outside Fresh Cuts stops.", "home", "street"],
    ["Fresh Cuts. The shop is arguing.", "home", "barber"],
    ["The big screen at Lou's.", "home", "lous"],
    ["The film room. Renner stops the tape.", "office", "film"],
  ])("%s", (words, place, key) => expect(whereIs(words, place)?.key).toBe(key));
  it("leaves a scene whose backdrop fits", () => {
    expect(whereIs("Full-court practice. Dez is guarding you.", "gym")).toBeNull();
    expect(whereIs("A card from Mr. Pike.", "locker")).toBeNull();
  });
});
