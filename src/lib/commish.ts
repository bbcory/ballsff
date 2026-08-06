import { useEffect, useState } from "react";

const KEY = "league-commish";
const listeners = new Set<() => void>();

export function isCommishUnlocked() {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(KEY) === "1";
}

export function setCommishUnlocked(value: boolean) {
  if (typeof window === "undefined") return;
  if (value) window.localStorage.setItem(KEY, "1");
  else window.localStorage.removeItem(KEY);
  listeners.forEach((l) => l());
}

/** True only after the commissioner PIN has been entered on this device. */
export function useCommish() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const sync = () => setOn(isCommishUnlocked());
    sync();
    listeners.add(sync);
    window.addEventListener("storage", sync);
    return () => {
      listeners.delete(sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return on;
}
