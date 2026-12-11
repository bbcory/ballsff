import { useSyncExternalStore } from "react";

/**
 * Computer layout gate. Matches the `desk:` Tailwind variant in styles.css:
 * a wide screen AND a mouse (hover + fine pointer), and never inside the native
 * app (Median adds .median-native to <html>). Phones, the App Store app and
 * touch tablets always get the mobile layout.
 */
export const DESKTOP_QUERY = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";

/** Screens that never get the left section rail (sign-in, legal, full-width studios). */
const NO_RAIL = ["/login", "/unlock", "/privacy", "/terms", "/admin/creator", "/awards-night", "/wrapped", "/l"];

/** Whether the computer-only left rail shows on this path. Signed-out visitors on the
 *  root (the public welcome) don't get it either. Pure — tested. */
export function railVisible(path: string, signedIn: boolean): boolean {
  const p = path.replace(/\/+$/, "") || "/";
  if (NO_RAIL.some((r) => p === r || p.startsWith(r + "/") || p.startsWith(r + "_"))) return false;
  if (!signedIn && p === "/") return false;
  return true;
}

function nativeMarked(): boolean {
  try {
    return document.documentElement.classList.contains("median-native");
  } catch {
    return false;
  }
}

function snapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(DESKTOP_QUERY).matches && !nativeMarked();
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onChange);
  // The native marker lands after the Median bridge is ready.
  const obs = new MutationObserver(onChange);
  try {
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  } catch {
    /* ignore */
  }
  return () => {
    mq.removeEventListener("change", onChange);
    obs.disconnect();
  };
}

/** True only on a computer (see DESKTOP_QUERY). Use it to mount computer-only extras
 *  (side panels that fetch data); use the `desk:` class prefix for pure styling. */
export function useDesktop(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
