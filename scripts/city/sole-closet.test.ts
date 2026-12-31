// A bought pair worn from the closet over soles the Sole Doctor painted: the paint stays on, and what the pair was made with is the new pair's.
import { describe, expect, it } from "vitest";
import { myOutfit } from "@/components/park/clothes/mine";
import { yours } from "@/components/park/menu/closet-yours";
import { paintSole } from "./sole";

describe("yours, over painted soles", () => {
  it("leaves no colour of the old pair behind", () => {
    const painted = paintSole({ ...myOutfit(), sole: "#111318" }, "#e8532a");
    const [pair] = yours([{ id: "shoe:Lime runners", name: "Lime runners", set: { shoes: "runner", shoe: "#b6e63c", sole: "#1b1e26" } }], []);
    const on = pair!.put(painted);
    expect([on.sole, on.soleMade]).toEqual(["#e8532a", "#1b1e26"]);
    expect(pair!.on(on)).toBe(true);
  });
});
