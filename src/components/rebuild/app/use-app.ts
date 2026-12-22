/** Rebuild's own preferences on this device, shared by every screen that's open. */
import { useCallback, useSyncExternalStore } from "react";
import { loadPrefs, NEW_PREFS, savePrefs, type AppPrefs } from "@/lib/rebuild/app";

let now: AppPrefs | null = null;
const hear = new Set<() => void>();
const read = () => (now ??= loadPrefs());
const SERVER: AppPrefs = { ...NEW_PREFS, seen: true, toured: true };

export function setApp(next: Partial<AppPrefs>) {
  now = { ...read(), ...next };
  savePrefs(now);
  hear.forEach((f) => f());
}
export function useApp(): [AppPrefs, (next: Partial<AppPrefs>) => void] {
  const sub = useCallback((f: () => void) => (hear.add(f), () => void hear.delete(f)), []);
  return [useSyncExternalStore(sub, read, () => SERVER), setApp];
}
