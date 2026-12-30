/**
 * Rebuild — load a save from the device, change it, and write it back.
 * Changes are applied to the save object and a new version number makes the
 * screen re-render; every change is written to the device right away.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { standings, type RebuildSave } from "@/lib/rebuild/season";
import { loadSave, writeSave } from "@/lib/rebuild/store";
import { recordText } from "./kit";
import { arcadeOn } from "@/lib/rebuild/arcade";

/**
 * The save is changed in place, so a screen that caches on `save` alone keeps showing what was true before the last move.
 * Add this to the dependency list.
 */
export function stampOf(save: RebuildSave): number {
  return arcadeOn() ? save.updated : 0;
}

export function recordOf(save: RebuildSave): string {
  const r = standings(save)[save.team];
  return r ? recordText(r.w, r.l, r.ties) : "0-0";
}

export function useRebuildSave(slot: number) {
  const [save, setSave] = useState<RebuildSave | null | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<RebuildSave | null>(null);

  useEffect(() => {
    let live = true;
    loadSave(slot)
      .then((s) => {
        if (!live) return;
        ref.current = s;
        setSave(s);
      })
      .catch(() => live && setSave(null));
    return () => {
      live = false;
    };
  }, [slot]);

  const persist = useCallback(async (s: RebuildSave) => {
    try {
      await writeSave(s, recordOf(s));
    } catch {
      toast.error("Couldn't save on this device. Your last change may not be kept.");
    }
  }, []);

  /** Change the save (synchronously) and write it. */
  const update = useCallback(
    (fn: (s: RebuildSave) => void) => {
      const s = ref.current;
      if (!s) return;
      fn(s);
      s.updated = Date.now();
      setVersion((v) => v + 1);
      void persist(s);
    },
    [persist],
  );

  /** Run a slower change (a sim) behind a busy label so the screen can show it first. */
  const work = useCallback(
    (label: string, fn: (s: RebuildSave) => void) => {
      if (busy) return;
      setBusy(label);
      // Let the busy state paint before the sim blocks the thread.
      setTimeout(() => {
        try {
          update(fn);
        } finally {
          setBusy(null);
        }
      }, 30);
    },
    [busy, update],
  );

  return { save, version, update, work, busy };
}
