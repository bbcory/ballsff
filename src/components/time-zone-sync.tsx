import { useEffect } from "react";

import { cleanSource } from "@/lib/growth-source";
import { useAuth } from "@/lib/auth";
import { syncTimeZone } from "@/lib/notify.functions";

const KEY = "bb-tz-synced";

/**
 * Once a day per device, tell the server this phone's time zone so quiet hours
 * stay right after daylight saving changes or travel. Renders nothing.
 */
export function TimeZoneSync() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    let zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""; } catch { return; }
    if (!zone) return;
    const offset = -new Date().getTimezoneOffset();
    const stamp = `${user.id}|${zone}|${offset}|${new Date().toDateString()}`;
    try { if (localStorage.getItem(KEY) === stamp) return; } catch { /* private mode */ }
    void syncTimeZone({ data: { timeZone: zone, offset } })
      .then(() => { try { localStorage.setItem(KEY, stamp); } catch { /* fine */ } })
      .catch(() => null);
  }, [user]);
  return null;
}

/** Remember a friend's invite (?ref=username) until this device signs up. Renders nothing. */
export function InviteRefCapture() {
  useEffect(() => {
    try {
      const ref = new URLSearchParams(window.location.search).get("ref");
      if (ref && /^[A-Za-z0-9 ._-]{2,40}$/.test(ref)) localStorage.setItem("bb-ref", ref);
      // Which link brought this device (?src=reddit and the like). First one wins.
      const src = cleanSource(new URLSearchParams(window.location.search).get("src"));
      if (src && !localStorage.getItem("bb-src")) localStorage.setItem("bb-src", src);
    } catch { /* storage off */ }
  }, []);
  return null;
}
