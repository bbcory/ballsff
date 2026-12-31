/**
 * Rebuild NBA — load a save from the device, change it, write it back. Changes are made to the
 * save object in place; a version number makes the screen re-render, and every change is
 * written to the device right away.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { inPortions, type Portions } from "@/lib/rebuild/portions";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import "@/lib/rebuild/nba/wire";
import type { Op } from "@/lib/rebuild/nba/friends";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { loadNbaSave, writeNbaSave } from "@/lib/rebuild/nba/store";

/**
 * Change the save. In a friends league the change also has to be named (`op`), because the server
 * does it for real: "desk" sends your own settings as they now stand. Return false from `fn` when
 * the change didn't happen.
 */
export type NbaUpdate = (fn: (s: NbaSave) => void | boolean, op?: Op | "desk") => void;
export type NbaWork = (label: string, fn: (s: NbaSave) => void, portions?: (s: NbaSave) => Portions) => void;

export function useNbaSave(slot: number) {
  const [save, setSave] = useState<NbaSave | null | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<NbaSave | null>(null);

  const [broke, setBroke] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setBroke(false);
    setSave(undefined);
    loadNbaSave(slot)
      .then((s) => {
        if (!live) return;
        ref.current = s;
        setSave(s);
      })
      .catch(() => live && (setBroke(true), setSave(null)));
    return () => {
      live = false;
    };
  }, [slot, tries]);

  const persist = useCallback(async (s: NbaSave) => {
    try {
      await writeNbaSave(s);
    } catch {
      toast.error("Couldn't save on this device. Your last change may not be kept.");
    }
  }, []);

  const update: NbaUpdate = useCallback(
    (fn) => {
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
  const running = useRef(false);
  const work: NbaWork = useCallback(
    (label, fn, portions) => {
      if (busy || running.current) return;
      setBusy(label);
      // Arcade: a long one in portions, written down once at the end, as the one long loop was.
      const s = ref.current;
      if (portions && s && arcadeOn()) {
        running.current = true;
        inPortions(portions(s), (ok) => {
          running.current = false;
          if (ok) update(() => undefined);
          setBusy(null);
        });
        return;
      }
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

  return { broke, again: () => (setSave(undefined), setTries((n) => n + 1)), save, version, update, work, busy };
}
