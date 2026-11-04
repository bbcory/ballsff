import { describe, expect, it } from "vitest";
import { creatorWelcomeKey, shouldWelcomeCreator } from "../src/lib/creator-welcome";

describe("creator welcome", () => {
  it("welcomes creators with no prior acknowledgement", () => {
    expect(shouldWelcomeCreator(true, null)).toBe(true);
  });
  it("never welcomes someone without creator access", () => {
    expect(shouldWelcomeCreator(false, null)).toBe(false);
  });
  it("does not repeat an acknowledged welcome", () => {
    expect(shouldWelcomeCreator(true, "seen")).toBe(false);
  });
  it("keeps acknowledgement separate for each account", () => {
    expect(creatorWelcomeKey("cory")).toBe("bb-creator-welcome-v1:cory");
    expect(creatorWelcomeKey("friend")).not.toBe(creatorWelcomeKey("cory"));
  });
});