import { useLayoutEffect } from "react";

import { useAuth } from "@/lib/auth";
import { APPEARANCE_CACHE_KEY, savedAppearance } from "@/lib/appearance";

export function ProfileAppearance() {
  const { profile, ready, user } = useAuth();

  useLayoutEffect(() => {
    // Keep the pre-paint palette until this account's profile is available.
    if (!ready || (user && profile?.user_id !== user.id)) return;
    const root = document.documentElement;
    const appearance = savedAppearance(profile);
    root.dataset["accent"] = appearance.profileAccent;
    root.dataset["background"] = appearance.profileBackground;
    root.dataset["density"] = appearance.displayDensity;
    try {
      if (user && profile) window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify(appearance));
      else window.localStorage.removeItem(APPEARANCE_CACHE_KEY);
    } catch { /* Colors still apply if device storage is unavailable. */ }
  }, [ready, user?.id, profile?.user_id, profile?.display_density, profile?.profile_accent, profile?.profile_background]);

  return null;
}