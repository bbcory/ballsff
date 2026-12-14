import { describe, expect, it } from "vitest";
import { shouldTapBuzz } from "@/lib/native-feel";

describe("tab-bar haptics", () => {
  const base = { native: true, button: 0, alreadyActive: false, disabled: false };
  it("buzzes for a tab press in the app", () => expect(shouldTapBuzz(base)).toBe(true));
  it("stays quiet in a browser", () => expect(shouldTapBuzz({ ...base, native: false })).toBe(false));
  it("stays quiet for the tab that is already open", () => expect(shouldTapBuzz({ ...base, alreadyActive: true })).toBe(false));
  it("stays quiet for a disabled control or a right click", () => {
    expect(shouldTapBuzz({ ...base, disabled: true })).toBe(false);
    expect(shouldTapBuzz({ ...base, button: 2 })).toBe(false);
  });
});
