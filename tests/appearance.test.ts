import { describe, expect, it } from "vitest";
import { APPEARANCE_BOOT_SCRIPT, APPEARANCE_CACHE_KEY, APPEARANCE_PRESETS, BACKGROUND_OPTIONS, TRIM_OPTIONS, appearanceSchema, savedAppearance } from "../src/lib/appearance";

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
  it("restores saved colors synchronously before account loading", () => {
    const root = { dataset: {} as Record<string, string> };
    const storage = { getItem: (key: string) => key === APPEARANCE_CACHE_KEY ? JSON.stringify({ profileAccent: "mint", profileBackground: "forest", displayDensity: "comfortable" }) : null };
    new Function("localStorage", "document", APPEARANCE_BOOT_SCRIPT)(storage, { documentElement: root });
    expect(root.dataset).toEqual({ design: "premium", accent: "mint", background: "forest", density: "comfortable" });
  });
  it("ignores corrupt, unsupported or unavailable cached colors", () => {
    for (const value of ["broken json", JSON.stringify({ profileAccent: "invalid", profileBackground: "invalid", displayDensity: "invalid" })]) {
      const root = { dataset: {} };
      new Function("localStorage", "document", APPEARANCE_BOOT_SCRIPT)({ getItem: () => value }, { documentElement: root });
      expect(root.dataset).toEqual({ design: "premium" });
    }
    expect(() => new Function("localStorage", "document", APPEARANCE_BOOT_SCRIPT)({ getItem: () => { throw new Error("Blocked"); } }, {})).not.toThrow();
  });
  it("applies the site-wide design before paint, premium unless classic was cached", () => {
    const classic = { dataset: {} as Record<string, string> };
    new Function("localStorage", "document", APPEARANCE_BOOT_SCRIPT)({ getItem: (k: string) => (k === "bb-app-design" ? "classic" : null) }, { documentElement: classic });
    expect(classic.dataset).toEqual({ design: "classic" });
    const blocked = { dataset: {} as Record<string, string> };
    new Function("localStorage", "document", APPEARANCE_BOOT_SCRIPT)({ getItem: () => { throw new Error("Blocked"); } }, { documentElement: blocked });
    expect(blocked.dataset).toEqual({ design: "premium" });
  });
  it("lets a person's own design pick beat the site default", () => {
    const run = (store: Record<string, string>) => {
      const root = { dataset: {} as Record<string, string> };
      new Function("localStorage", "document", APPEARANCE_BOOT_SCRIPT)({ getItem: (k: string) => store[k] ?? null }, { documentElement: root });
      return root.dataset["design"];
    };
    expect(run({})).toBe("premium");
    expect(run({ "bb-app-design": "classic", "bb-app-design-mine": "premium" })).toBe("premium");
    expect(run({ "bb-app-design-mine": "classic" })).toBe("classic");
    expect(run({ "bb-app-design-mine": "junk", "bb-app-design": "classic" })).toBe("classic");
  });
});