import { z } from "zod";

export const TRIM_OPTIONS = [
  { id: "blue", name: "Blue" }, { id: "green", name: "Green" },
  { id: "gold", name: "Gold" }, { id: "red", name: "Red" },
  { id: "pink", name: "Pink" }, { id: "ice", name: "Ice" },
  { id: "orange", name: "Orange" }, { id: "coral", name: "Coral" },
  { id: "mint", name: "Mint" }, { id: "lime", name: "Lime" },
  { id: "teal", name: "Teal" }, { id: "violet", name: "Violet" },
  { id: "lavender", name: "Lavender" }, { id: "silver", name: "Silver" },
] as const;
export const BACKGROUND_OPTIONS = [
  { id: "midnight", name: "Midnight" }, { id: "carbon", name: "Carbon" },
  { id: "stadium", name: "Stadium" }, { id: "blackout", name: "Blackout" },
  { id: "graphite", name: "Graphite" }, { id: "forest", name: "Forest" },
  { id: "ocean", name: "Ocean" }, { id: "plum", name: "Plum" },
  { id: "wine", name: "Wine" },
] as const;
export type ProfileAccent = typeof TRIM_OPTIONS[number]["id"];
export type ProfileBackground = typeof BACKGROUND_OPTIONS[number]["id"];
export const appearanceSchema = z.object({
  profileAccent: z.custom<ProfileAccent>((v) => TRIM_OPTIONS.some(o => o.id === v), "Choose a valid trim color.").optional(),
  profileBackground: z.custom<ProfileBackground>((v) => BACKGROUND_OPTIONS.some(o => o.id === v), "Choose a valid background.").optional(),
  displayDensity: z.enum(["compact", "comfortable"]).optional(),
});
export const APPEARANCE_PRESETS = [
  { name: "Original", background: "midnight", accent: "blue" },
  { name: "Courtside", background: "carbon", accent: "orange" },
  { name: "Fresh ice", background: "graphite", accent: "ice" },
  { name: "Night game", background: "blackout", accent: "lime" },
  { name: "Clubhouse", background: "forest", accent: "gold" },
  { name: "After hours", background: "plum", accent: "lavender" },
] as const satisfies ReadonlyArray<{ name: string; background: ProfileBackground; accent: ProfileAccent }>;

export function savedAppearance(profile?: { profile_accent?: string; profile_background?: string; display_density?: string } | null) {
  return {
    profileAccent: TRIM_OPTIONS.find(o => o.id === profile?.profile_accent)?.id ?? "blue",
    profileBackground: BACKGROUND_OPTIONS.find(o => o.id === profile?.profile_background)?.id ?? "midnight",
    displayDensity: profile?.display_density === "comfortable" ? "comfortable" as const : "compact" as const,
  };
}

export const APPEARANCE_CACHE_KEY = "bb-saved-appearance";
/** "1": the new look's cards are cream. Kept on the phone. */
export const LIGHT_CARDS_KEY = "bb-light-cards";

// Executes in the document head before paint; only cosmetic values are cached.
export const APPEARANCE_BOOT_SCRIPT = `(() => {
  try {
    // Design: the person's own pick, else the site default, else premium.
    const r = document.documentElement;
    try {
      const mine = localStorage.getItem("bb-app-design-mine");
      r.dataset.design = mine === "classic" || mine === "premium" ? mine : localStorage.getItem("bb-app-design") === "classic" ? "classic" : "premium";
    } catch { r.dataset.design = "premium"; }
  } catch {}
  try {
    // The new look's cards are dark unless this phone chose "Light cards".
    if (localStorage.getItem(${JSON.stringify(LIGHT_CARDS_KEY)}) === "1") document.documentElement.dataset.cards = "light";
  } catch {}
  try {
    const saved = JSON.parse(localStorage.getItem(${JSON.stringify(APPEARANCE_CACHE_KEY)}) || "null");
    if (!saved) return;
    const root = document.documentElement;
    if (${JSON.stringify(TRIM_OPTIONS.map(o => o.id))}.includes(saved.profileAccent)) root.dataset.accent = saved.profileAccent;
    if (${JSON.stringify(BACKGROUND_OPTIONS.map(o => o.id))}.includes(saved.profileBackground)) root.dataset.background = saved.profileBackground;
    if (["compact", "comfortable"].includes(saved.displayDensity)) root.dataset.density = saved.displayDensity;
  } catch {}
})();`;