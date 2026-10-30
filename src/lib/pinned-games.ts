import { useCallback, useEffect, useState } from "react";

/** Pinned games are a per-device convenience; they never leave this browser. */
const KEY = "bb-pinned-games";
const EVENT = "bb-pinned-games-change";

function read(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(-50) : [];
  } catch {
    return [];
  }
}

export function usePinnedGames() {
  const [pinned, setPinned] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setPinned(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const toggle = useCallback((id: string) => {
    const cur = read();
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-50);
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return { pinned, toggle };
}
