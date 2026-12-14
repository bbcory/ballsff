import { useEffect } from "react";

import { haptic } from "@/lib/haptics";
import { isNativeApp } from "@/lib/median-native";
import { HAPTIC_TAP_SELECTOR, shouldTapBuzz } from "@/lib/native-feel";

/**
 * One listener for the whole app: a light tap when a bottom tab is pressed (native app only).
 * Renders nothing. Passive, so it can never slow a tap down or block it.
 */
export function NativeFeel() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(HAPTIC_TAP_SELECTOR);
      if (!el) return;
      const alreadyActive = el.getAttribute("aria-current") === "page" || el.getAttribute("data-status") === "active";
      const disabled = el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true";
      if (shouldTapBuzz({ native: isNativeApp(), button: e.button, alreadyActive, disabled })) haptic("light");
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  return null;
}
