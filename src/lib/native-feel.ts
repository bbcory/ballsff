/**
 * Small "feels like an app" helpers. Pure, so they can be tested.
 *
 * Tab-bar haptics: one light tap when a bottom tab is pressed, in the native app only (a phone
 * browser would buzz the whole phone through navigator.vibrate, which feels wrong for a tab).
 */

/** Selector for things that give a light tap when pressed: bottom tab bars and anything marked data-haptic. */
export const HAPTIC_TAP_SELECTOR = "[data-app-nav] a, [data-app-nav] button, [data-haptic]";

/** True when this press should buzz: a real, primary press on a tab that is not already the open one. */
export function shouldTapBuzz(opts: { native: boolean; button: number; alreadyActive: boolean; disabled: boolean }): boolean {
  return opts.native && opts.button === 0 && !opts.alreadyActive && !opts.disabled;
}
