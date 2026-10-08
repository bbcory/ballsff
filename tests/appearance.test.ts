import { describe, expect, it } from "vitest";
import { APPEARANCE_PRESETS, BACKGROUND_OPTIONS, TRIM_OPTIONS, appearanceSchema, savedAppearance } from "../src/lib/appearance";

describe("appearance choices", () => {
  it("accepts every offered palette and preset", () => {
    for (const trim of TRIM_OPTIONS) expect(appearanceSchema.parse({ profileAccent: trim.id }).profileAccent).toBe(trim.id);
    for (const background of BACKGROUND_OPTIONS) expect(appearanceSchema.parse({ profileBackground: background.id }).profileBackground).toBe(background.id);
    for (const preset of APPEARANCE_PRESETS) expect(appearanceSchema.safeParse({ profileBackground: preset.background, profileAccent: preset.accent }).success).toBe(true);
  });
  it("preserves existing choices", () => {
    expect(savedAppearance({ profile_accent: "ice", profile_background: "stadium", display_density: "comfortable" })).toEqual({ profileAccent: "ice", profileBackground: "stadium", displayDensity: "comfortable" });
  });
  it("rejects unsupported appearance values", () => {
    expect(appearanceSchema.safeParse({ profileAccent: "invalid" }).success).toBe(false);
    expect(appearanceSchema.safeParse({ profileBackground: "invalid" }).success).toBe(false);
    expect(appearanceSchema.safeParse({ displayDensity: "invalid" }).success).toBe(false);
  });
  it("falls back safely for unknown saved choices", () => {
    expect(savedAppearance({ profile_accent: "invalid", profile_background: "invalid" })).toEqual({ profileAccent: "blue", profileBackground: "midnight", displayDensity: "compact" });
  });
});