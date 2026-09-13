import { useEffect, useState } from "react";

import { useAuth } from "./auth";
import { useActiveLeague } from "./active-league";

const KEY = "league-commish-locked";
const listeners = new Set<() => void>();

function isLocallyLocked() {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(KEY) === "1";
}

/** Temporarily hide commissioner tools on this device (the role itself stays). */
export function setCommishUnlocked(value: boolean) {
  if (typeof window === "undefined") return;
  if (value) window.localStorage.removeItem(KEY);
  else window.localStorage.setItem(KEY, "1");
  listeners.forEach((l) => l());
}

export function isCommishUnlocked() {
  return !isLocallyLocked();
}

/**
 * True when the signed-in account may use commissioner tools and hasn't locked
 * this device. Power comes from the database: the site-wide commish/admin
 * roles, or the commissioner role on the active league. The localStorage flag
 * only hides the tools; it never grants anything.
 */
export function useCommish() {
  const { isCommish, isSiteAdmin } = useAuth();
  const { isCommish: isLeagueCommish } = useActiveLeague();
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const sync = () => setLocked(isLocallyLocked());
    sync();
    listeners.add(sync);
    window.addEventListener("storage", sync);
    return () => {
      listeners.delete(sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (isCommish || isSiteAdmin || isLeagueCommish) && !locked;
}
