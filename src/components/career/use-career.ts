/** One career, open: loads its save and its sport, and keeps every move saved before the next one can be made. */
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { CareerSave, CareerSport } from "@/lib/career/contract";
import { ovrOf, reply, type Kit } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { cardOf, loadCareer, writeCareer } from "@/lib/career/store";
import { forget, takeUp, toldInTown } from "@/lib/career/tale/in-town";

export interface Open {
  kit: Kit;
  save: CareerSave;
  /** Puts a new save in place and writes it to the phone. */
  set: (s: CareerSave) => void;
}
export async function keep(kit: Kit, s: CareerSave): Promise<void> {
  await writeCareer(s, cardOf(kit, s, ovrOf(kit, s.player)));
  // The site admin's copy (admin-link.tsx). Never in the way of a save.
  void import("./admin-link").then((m) => m.sendCopy(kit, s)).catch(() => undefined);
}
/** What he answered in the City since: put in, saved, and only then forgotten there. */
export function fromTown(kit: Kit | null, s: CareerSave | null): CareerSave | null {
  if (!kit || !s) return s;
  // (The career opens whatever happens here: a note that can't be put in stays for next time, and the scene waits.)
  try {
    const { save, done } = takeUp(s, toldInTown(), (x, id, pick) => reply(kit, x, id, pick));
    // (Stamped anew when something went in, so a step still running from before can't land on top of it: store.writeStep.)
    const now = save === s ? s : { ...save, updated: Date.now() };
    if (done.length) void (now === s ? Promise.resolve() : keep(kit, now)).then(() => forget(done), () => undefined);
    return now;
  } catch (e) {
    console.error(e);
    return s;
  }
}
export function useCareer(sport: CareerSport, slot: number): { state: "loading" | "missing" | "unready" | "failed" | "open"; open: Open | null; again: () => void } {
  const [kit, setKit] = useState<Kit | null | undefined>();
  const [save, setSave] = useState<CareerSave | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const line = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    let gone = false;
    setFailed(false);
    void Promise.all([loadKit(sport), loadCareer(sport, slot)]).then(
      ([k, s]) => !gone && (setKit(k), setSave(fromTown(k, s))),
      // The league data didn't download, or the phone's storage was busy. The save itself is untouched.
      () => !gone && setFailed(true),
    );
    return () => void (gone = true);
  }, [sport, slot, tries]);
  const again = useCallback(() => setTries((n) => n + 1), []);
  const set = useCallback(
    (s: CareerSave) => {
      const next = { ...s, updated: Date.now() };
      setSave(next);
      // Writes go one after another, so an older one can never land last.
      if (kit) line.current = line.current.then(() => keep(kit, next)).catch((e: unknown) => void toast.error(e instanceof Error ? e.message : "Couldn't save your career."));
    },
    [kit],
  );
  if (failed) return { state: "failed", open: null, again };
  if (kit === undefined || save === undefined) return { state: "loading", open: null, again };
  if (!save) return { state: "missing", open: null, again };
  if (!kit) return { state: "unready", open: null, again };
  return { state: "open", open: { kit, save, set }, again };
}
export const slotParam = (sport: CareerSport, slot: number) => `c${sport === "nfl" ? "f" : "b"}${slot}`;
export function readCareerSlot(p: string): { sport: CareerSport; slot: number } | null {
  const m = /^c([fb])([0-2])$/.exec(p);
  return m ? { sport: m[1] === "f" ? "nfl" : "nba", slot: Number(m[2]) } : null;
}
