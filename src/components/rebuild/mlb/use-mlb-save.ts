/** Rebuild MLB — load a save from the device, change it in place, write it back after every change. */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { inPortions, type Portions } from "@/lib/rebuild/portions";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { MlbSave } from "@/lib/rebuild/mlb/season";
import type { MoveResult } from "@/lib/rebuild/mlb/roster";
import { loadMlbSave, writeMlbSave } from "@/lib/rebuild/mlb/store";

export type Update = (fn: (s: MlbSave) => void) => void;
export type Work = (label: string, fn: (s: MlbSave) => void, portions?: (s: MlbSave) => Portions) => void;

export type Roll = (step: (s: MlbSave) => boolean, label: (s: MlbSave) => string) => void;

export function useMlbSave(slot: number) {
  const [save, setSave] = useState<MlbSave | null | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<MlbSave | null>(null);

  const [broke, setBroke] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setBroke(false);
    setSave(undefined);
    loadMlbSave(slot)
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

  const update: Update = useCallback((fn) => {
    const s = ref.current;
    if (!s) return;
    fn(s);
    s.updated = Date.now();
    setVersion((v) => v + 1);
    void writeMlbSave(s).catch(() => toast.error("Couldn't save on this device. Your last change may not be kept."));
  }, []);

  /** Run a slower change (a sim) behind a busy label so the screen can show it first. */
  const running = useRef(false);
  const work: Work = useCallback(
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
  /** A long sim in small steps, so the screen keeps moving. `step` returns false when it's finished; saved once at the end. */
  const roll: Roll = useCallback(
    (step, label) => {
      const s = ref.current;
      if (busy || !s) return;
      setBusy(label(s));
      let n = 0;
      const next = () => {
        let more = false;
        try {
          more = step(s) && n++ < 400;
        } catch (e) {
          setBusy(null);
          update(() => undefined);
          throw e;
        }
        if (more) {
          setBusy(label(s));
          setTimeout(next, 0);
        } else {
          setBusy(null);
          update(() => undefined);
        }
      };
      setTimeout(next, 30);
    },
    [busy, update],
  );
  return { broke, again: () => (setSave(undefined), setTries((n) => n + 1)), save, version, update, work, roll, busy };
}

/** Run one front-office move and tell the person how it went. */
export function act(update: Update, fn: (s: MlbSave) => MoveResult, done: string): boolean {
  let r: MoveResult = { ok: false, why: "Something went wrong." };
  update((s) => void (r = fn(s)));
  if (r.ok) toast.success(done);
  else toast.error(r.why ?? "That can't be done.");
  return r.ok;
}
