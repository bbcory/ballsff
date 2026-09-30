import { useEffect } from "react";

import { useAuth } from "@/lib/auth";

export function ProfileAppearance() {
  const { profile } = useAuth();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset["accent"] = profile?.profile_accent ?? "blue";
    root.dataset["background"] = profile?.profile_background ?? "midnight";
    root.dataset["density"] = profile?.display_density ?? "compact";
  }, [profile?.display_density, profile?.profile_accent, profile?.profile_background]);

  return null;
}