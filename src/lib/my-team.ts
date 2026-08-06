import { useCallback, useEffect, useState } from "react";

const KEY = "league-my-team";
const listeners = new Set<() => void>();

export function getMyTeamId(): number | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(KEY);
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : null;
}

export function setMyTeamId(id: number | null) {
  if (typeof window === "undefined") return;
  if (id === null) window.localStorage.removeItem(KEY);
  else window.localStorage.setItem(KEY, String(id));
  listeners.forEach((l) => l());
}

/** The ESPN team id this device has claimed, or null. */
export function useMyTeam() {
  const [teamId, setTeam] = useState<number | null>(null);

  useEffect(() => {
    const sync = () => setTeam(getMyTeamId());
    sync();
    listeners.add(sync);
    window.addEventListener("storage", sync);
    return () => {
      listeners.delete(sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const choose = useCallback((id: number | null) => setMyTeamId(id), []);

  return { teamId, choose };
}
