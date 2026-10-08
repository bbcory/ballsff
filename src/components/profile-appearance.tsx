import { useEffect } from "react";

import { useAuth } from "@/lib/auth";
import { savedAppearance } from "@/lib/appearance";

export function ProfileAppearance() {
  const { profile } = useAuth();

  useEffect(() => {
    const root = document.documentElement;
    const appearance = savedAppearance(profile);
    root.dataset["accent"] = appearance.profileAccent;
    root.dataset["background"] = appearance.profileBackground;
    root.dataset["density"] = appearance.displayDensity;
  }, [profile?.display_density, profile?.profile_accent, profile?.profile_background]);

  return null;
}