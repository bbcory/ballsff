import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * Spoiler shield (Dec 13, 2026; Cory: watching Chiefs-Bengals, still checking the other scores,
 * "I would hate for a big play to be spoiled"). A game you hide shows no score, clock, down and
 * distance, leaders or plays anywhere on Scores until you show it again. Per device, like pinned
 * games; it never leaves this browser and clears itself after HIDE_FOR_MS.
 */
import { liveEntries, toggleEntry, type HiddenEntry } from "./spoiler-shield";

export { maskGame, maskHidden } from "./spoiler-shield";

const KEY = "bb-hidden-games";
const EVENT = "bb-hidden-games-change";

function read(): HiddenEntry[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    return liveEntries(raw ? JSON.parse(raw) : [], Date.now());
  } catch {
    return [];
  }
}

export function useHiddenGames() {
  const [entries, setEntries] = useState<HiddenEntry[]>([]);
  useEffect(() => {
    const sync = () => setEntries(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const toggle = useCallback((id: string) => {
    const next = toggleEntry(read(), id, Date.now());
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const hidden = useMemo(() => entries.map((e) => e.id), [entries]);
  const isHidden = useCallback((id: string | null | undefined) => Boolean(id) && hidden.includes(id as string), [hidden]);
  return { hidden, isHidden, toggle };
}
