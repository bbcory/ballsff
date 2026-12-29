/**
 * What somebody typed stays if they leave and come back (a chat message, feedback, a game being logged). On this device only, one box per person
 * and place (per chat), gone once it's sent (the box is empty again) and at sign-out. Never sent anywhere.
 */
import { useCallback, useState } from "react";

const PREFIX = "bb-typed:";
export const typedKey = (userId: string | null | undefined, where: string | null | undefined) => (userId && where ? `${PREFIX}${userId}:${where}` : null);

const store = (): Storage | null => {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
};
export function readTyped<T>(key: string | null, empty: T, s = store()): T {
  if (!key || !s) return empty;
  try {
    const v = JSON.parse(s.getItem(key) ?? "null") as unknown;
    // (Only something of the same kind as the empty box: an old shape is dropped.)
    if (v === null || typeof v !== typeof empty || Array.isArray(v) !== Array.isArray(empty)) return empty;
    return typeof empty === "object" && !Array.isArray(empty) ? { ...empty, ...(v as object) } : (v as T);
  } catch {
    return empty;
  }
}
export function writeTyped<T>(key: string | null, value: T, empty: T, s = store()) {
  if (!key || !s) return;
  try {
    const v = JSON.stringify(value);
    if (v === JSON.stringify(empty)) s.removeItem(key);
    else s.setItem(key, v);
  } catch { /* a full phone: the box still works, it just isn't kept */ }
}
/** Sign-out: everything typed and not sent goes. */
export function clearTyped(s = store()) {
  if (!s) return;
  try {
    for (const k of Object.keys(s)) if (k.startsWith(PREFIX)) s.removeItem(k);
  } catch { /* fine */ }
}

/**
 * useState that is kept. `where` null or nobody signed in: an ordinary box, nothing kept. A setter called late (a send that failed after they moved
 * to another chat) still writes to the box it came from.
 */
export function useKept<T>(userId: string | null | undefined, where: string | null | undefined, empty: T) {
  const key = typedKey(userId, where);
  const [held, setHeld] = useState(() => ({ key, value: readTyped(key, empty) }));
  if (held.key !== key) setHeld({ key, value: readTyped(key, empty) });
  const value = held.key === key ? held.value : readTyped(key, empty);
  const set = useCallback(
    (next: T | ((cur: T) => T)) => {
      const apply = (cur: T) => (typeof next === "function" ? (next as (c: T) => T)(cur) : next);
      setHeld((h) => {
        if (h.key !== key) {
          writeTyped(key, apply(readTyped(key, empty)), empty);
          return h;
        }
        const v = apply(h.value);
        writeTyped(key, v, empty);
        return { key, value: v };
      });
    },
    [key], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return [value, set] as const;
}
