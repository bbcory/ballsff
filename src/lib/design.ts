/**
 * App-wide design: "premium" (black + metal, the default) or "classic" (the
 * original look). Everyone starts on the site default (premium unless Site
 * Admin changes it); each person can pick their own look in Appearance, which
 * wins on that device. Pure presentation — same screens, data and features.
 *
 * Premium themes reuse each person's saved appearance columns, so nothing new
 * is stored: the classic trim/background they picked maps to the closest
 * premium theme/background, and picking a premium theme saves a matching trim.
 */
import type { ProfileAccent, ProfileBackground } from "./appearance";

export type DesignMode = "premium" | "classic";
export const DESIGN_SETTING_KEY = "app_design";
export const DESIGN_CACHE_KEY = "bb-app-design";
export const DESIGN_USER_KEY = "bb-app-design-mine";
export const DESIGN_EVENT = "bb:design";

/** A person's own pick, or null when they follow the site default. */
export function parseMyDesign(value: unknown): DesignMode | null {
  return value === "classic" || value === "premium" ? value : null;
}

/** Their own pick wins; otherwise the site default. */
export function resolveDesign(mine: unknown, site: unknown): DesignMode {
  return parseMyDesign(mine) ?? parseDesign(site);
}

export function parseDesign(value: unknown): DesignMode {
  return value === "classic" ? "classic" : "premium";
}

export const PREMIUM_THEMES = [
  { id: "gold", name: "Gold", blurb: "Signature", accent: "gold", stops: ["#F6E6B0", "#D6B25E", "#9C7424"] },
  { id: "platinum", name: "Platinum", blurb: "Cool and clean", accent: "silver", stops: ["#FFFFFF", "#D4DCE6", "#7E8A99"] },
  { id: "rose", name: "Rose Gold", blurb: "Warm metal", accent: "pink", stops: ["#FBE2D6", "#E6A88F", "#A5644D"] },
  { id: "emerald", name: "Emerald", blurb: "Deep green", accent: "green", stops: ["#D3F7E6", "#5CCB9B", "#2E7D5B"] },
  { id: "sapphire", name: "Sapphire", blurb: "Closest to classic blue", accent: "ice", stops: ["#E1EAFF", "#7EA6FF", "#3D5FB8"] },
] as const satisfies ReadonlyArray<{ id: string; name: string; blurb: string; accent: ProfileAccent; stops: readonly string[] }>;
export type PremiumTheme = (typeof PREMIUM_THEMES)[number]["id"];

export const PREMIUM_GROUNDS = [
  { id: "obsidian", name: "Obsidian", background: "blackout", swatch: "#08080A" },
  { id: "graphite", name: "Graphite", background: "graphite", swatch: "#121317" },
  { id: "midnight", name: "Midnight", background: "ocean", swatch: "#070A13" },
] as const satisfies ReadonlyArray<{ id: string; name: string; background: ProfileBackground; swatch: string }>;
export type PremiumGround = (typeof PREMIUM_GROUNDS)[number]["id"];

/** Closest premium theme to a saved classic trim. The original blue default becomes Gold. */
export function premiumTheme(accent: string | null | undefined): PremiumTheme {
  switch (accent) {
    case "silver": return "platinum";
    case "pink": case "coral": case "red": case "orange": case "lavender": return "rose";
    case "green": case "mint": case "lime": case "teal": return "emerald";
    case "ice": case "violet": return "sapphire";
    default: return "gold";
  }
}

/** Closest premium background to a saved classic background. */
export function premiumGround(background: string | null | undefined): PremiumGround {
  if (background === "graphite") return "graphite";
  if (background === "ocean") return "midnight";
  return "obsidian";
}
