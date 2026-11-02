// ============= App store links & installed-app detection =============
// The "Get the app" banner is website-only: it must never appear inside the
// installed app (standalone display mode, iOS home-screen launch, or the
// Median native wrapper). Store URLs are placeholders until the real
// App Store / Google Play listings exist — swap them here when live.

export const APP_STORE_URL = "https://apps.apple.com/us/app/bb-sports-and-fantasy/id6812089479";
export const GOOGLE_PLAY_URL = "https://play.google.com/store/apps/details?id=app.bbsports"; // TODO: replace with real Play link when listed

export const STORE_LINKS_LIVE = true; // App Store listing is live; Play link is still a placeholder

/** True when the app is running as an installed app, not a website tab. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  // PWA launched from home screen (Android/desktop, and iOS 16.4+)
  if (window.matchMedia?.("(display-mode: standalone)").matches) return true;
  if (window.matchMedia?.("(display-mode: fullscreen)").matches) return true;
  // Older iOS home-screen launches
  if ((window.navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
  // Median native wrapper
  if ((window as unknown as { median?: unknown }).median) return true;
  if (/Median/i.test(window.navigator.userAgent)) return true;
  return false;
}

/** True on a phone-sized touch browser — the banner's only audience. */
export function isMobileBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const mobileUa = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua);
  const ipadOs = /Macintosh/i.test(ua) && (window.navigator.maxTouchPoints ?? 0) > 1;
  return mobileUa || ipadOs;
}

export function storeUrlForDevice(): string {
  if (typeof window === "undefined") return APP_STORE_URL;
  return /Android/i.test(window.navigator.userAgent) ? GOOGLE_PLAY_URL : APP_STORE_URL;
}
