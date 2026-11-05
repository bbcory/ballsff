/**
 * Mirror the unread count onto the app icon where the platform allows it:
 * the web Badging API (installed PWAs) and Median's native badge when present.
 * Silent no-op elsewhere.
 */
export function setAppBadge(count: number) {
  if (typeof window === "undefined") return;
  const n = Math.max(0, Math.floor(count));
  try {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (n > 0) void nav.setAppBadge?.(n); else void nav.clearAppBadge?.();
  } catch { /* unsupported */ }
  try {
    const median = (window as unknown as { median?: { badge?: { set?: (o: { count: number }) => void; clear?: () => void }; ios?: { badge?: { set?: (o: { count: number }) => void } } } }).median;
    if (n > 0) { median?.badge?.set?.({ count: n }); median?.ios?.badge?.set?.({ count: n }); } else median?.badge?.clear?.();
  } catch { /* unsupported */ }
}
