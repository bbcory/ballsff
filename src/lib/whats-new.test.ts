import { describe, expect, it } from "vitest";
import { freshBullets, noteToShow, parseBullet } from "./whats-new";

const n = (id: string, at: string | null, status = "published") => ({ id, title: "", bullets: [], status, published_at: at });

describe("whats-new", () => {
  it("never repeats a bullet already published", () => {
    expect(freshBullets(["Faster saves", "New chat"], [["faster saves!"]])).toEqual(["New chat"]);
  });
  it("shows only the latest published note", () => {
    expect(noteToShow([n("a", "2026-01-01"), n("b", "2026-02-01")], new Set())?.id).toBe("b");
  });
  it("shows nothing once the latest was seen, even if older ones weren't", () => {
    expect(noteToShow([n("a", "2026-01-01"), n("b", "2026-02-01")], new Set(["b"]))).toBeNull();
  });
  it("never shows unpublished notes", () => {
    expect(noteToShow([n("a", "2026-01-01", "unpublished")], new Set())).toBeNull();
  });
  it("reads a Take me there link off a bullet", () => {
    expect(parseBullet("GOAT Ladder | /history?tab=goat")).toEqual({ text: "GOAT Ladder", to: "/history?tab=goat" });
    expect(parseBullet("Faster saves")).toEqual({ text: "Faster saves", to: null });
  });
  it("treats a linked bullet as already published when its words match", () => {
    expect(freshBullets(["GOAT Ladder | /history"], [["GOAT Ladder"]])).toEqual([]);
  });
});
