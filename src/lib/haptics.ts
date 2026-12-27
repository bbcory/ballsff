/**
 * Light haptic feedback. Uses Median's native haptics in the app when they're
 * available, falls back to navigator.vibrate (Android browsers), and is a
 * no-op everywhere else. Never throws.
 */
type Kind = "light" | "medium" | "heavy" | "success" | "warning";

type HapticsBridge = {
  haptics?: {
    impact?: (opts: { style?: string }) => void;
    notification?: (opts: { type?: string }) => void;
    selection?: () => void;
  };
};

const VIBRATE: Record<Kind, number | number[]> = { light: 8, medium: 16, heavy: 38, success: [10, 40, 18], warning: [30, 50, 30] };

export function haptic(kind: Kind = "light") {
  if (typeof window === "undefined") return;
  try {
    const bridge = (window as unknown as { median?: HapticsBridge }).median;
    const h = bridge?.haptics;
    if (h) {
      if (kind === "success" || kind === "warning") h.notification?.({ type: kind });
      else h.impact?.({ style: kind });
      return;
    }
    navigator.vibrate?.(VIBRATE[kind]);
  } catch {
    /* no haptics here */
  }
}
