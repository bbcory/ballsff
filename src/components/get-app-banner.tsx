import { BRAND_ICON } from "@/lib/brand";
import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Download, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { isInstalledApp, isMobileBrowser, storeUrlForDevice, STORE_LINKS_LIVE } from "@/lib/app-links";

const DISMISS_KEY = "bb-get-app-dismissed";

// Public surfaces only — signed-in app screens never see this.
const PUBLIC_PATHS = ["/", "/start", "/live", "/explore"];

/**
 * Slim top banner shown ONLY to signed-out visitors using the website in a
 * mobile browser. Hidden inside the installed app (standalone / Median) and
 * on desktop. Dismissal is remembered on the device.
 */
export function GetAppBanner() {
  const { user, ready } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isInstalledApp() || !isMobileBrowser()) return;
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch { /* private mode — show anyway */ }
    setVisible(true);
  }, []);

  if (!visible || !ready || user) return null;
  if (!PUBLIC_PATHS.some((p) => (p === "/" ? pathname === "/" : pathname.startsWith(p)))) return null;

  const dismiss = () => {
    setVisible(false);
    try { window.localStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ }
  };

  return (
    <div className="sticky top-0 z-50 border-b border-border bg-surface/95 backdrop-blur pt-[var(--safe-top)]">
      <div className="flex items-center gap-3 px-3 py-2">
        <img loading="lazy" decoding="async" src={BRAND_ICON} width={34} height={34} alt="" className="rounded-lg" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold">BB Sports — the app</p>
          <p className="truncate text-xs text-muted-foreground">Faster scores, alerts and your leagues in one tap.</p>
        </div>
        {STORE_LINKS_LIVE ? (
          <a
            href={storeUrlForDevice()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
          >
            <Download className="h-3.5 w-3.5" /> Get the app
          </a>
        ) : (
          <Link
            to="/login"
            search={{ mode: "signup" }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
          >
            <Download className="h-3.5 w-3.5" /> Get the app
          </Link>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
