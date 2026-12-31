/** Rebuild NHL — load a save from the device, change it in place, write it back after every change. */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { inPortions, type Portions } from "@/lib/rebuild/portions";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { HSave } from "@/lib/rebuild/nhl/season";
import { loadNhlSave, writeNhlSave } from "@/lib/rebuild/nhl/store";

export type Update = (fn: (s: HSave) => void) => void;
/** A slower change behind a busy label. */
export type Work = (label: string, fn: (s: HSave) => void, after?: () => void, portions?: (s: HSave) => Portions) => void;
/** A long sim in small steps. `step` returns false when it's finished. */
export type Roll = (step: (s: HSave) => boolean, label: (s: HSave) => string, after?: (s: HSave) => void) => void;

export function useNhlSave(slot: number) {
  const [save, setSave] = useState<HSave | null | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<HSave | null>(null);
  const going = useRef(false);

  const [broke, setBroke] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setBroke(false);
    setSave(undefined);
    ref.current = null;
    loadNhlSave(slot)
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

  const keep = useCallback(() => {
    const s = ref.current;
    if (!s) return;
    s.updated = Date.now();
    setVersion((v) => v + 1);
    void writeNhlSave(s).catch(() => toast.error("Couldn't save on this device. Your last change may not be kept."));
  }, []);
  const update: Update = useCallback(
    (fn) => {
      const s = ref.current;
      if (!s) return;
      fn(s);
      keep();
    },
    [keep],
  );
  const work: Work = useCallback(
    (label, fn, after, portions) => {
      if (going.current) return;
      going.current = true;
      setBusy(label);
      // Arcade: a long one in portions, written down once at the end, as the one long loop was.
      const s = ref.current;
      if (portions && s && arcadeOn()) {
        inPortions(portions(s), (ok) => {
          going.current = false;
          if (ok) update(() => undefined);
          setBusy(null);
          if (ok) after?.();
        });
        return;
      }
      setTimeout(() => {
        try {
          update(fn);
        } finally {
          going.current = false;
          setBusy(null);
        }
        after?.();
      }, 40);
    },
    [update],
  );
  const roll: Roll = useCallback(
    (step, label, after) => {
      const s = ref.current;
      if (going.current || !s) return;
      going.current = true;
      setBusy(label(s));
      let n = 0;
      const end = () => {
        going.current = false;
        setBusy(null);
        keep();
      };
      const next = () => {
        // Left the screen (or switched saves) mid-sim: keep what's been played and stop.
        if (ref.current !== s) {
          going.current = false;
          return;
        }
        let more = false;
        try {
          more = step(s) && n++ < 600;
        } catch (e) {
          end();
          throw e;
        }
        if (more) {
          setBusy(label(s));
          // A long sim is saved along the way, so closing the app costs two weeks at most.
          if (n % 14 === 0) void writeNhlSave(s).catch(() => undefined);
          setTimeout(next, 0);
        } else {
          end();
          after?.(s);
        }
      };
      setTimeout(next, 40);
    },
    [keep],
  );
  return { broke, again: () => (setSave(undefined), setTries((n) => n + 1)), save, version, update, work, roll, busy };
}

type Res = { ok: true; note?: string } | { ok: false; why: string };
/** Run one front-office move and tell the person how it went. */
export function act(update: Update, fn: (s: HSave) => Res, done?: string): boolean {
  let r: Res = { ok: false, why: "Something went wrong." };
  update((s) => void (r = fn(s)));
  const out = r as Res;
  if (out.ok) toast.success(done ?? out.note ?? "Done.");
  else toast.error(out.why);
  return out.ok;
}
