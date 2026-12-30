/** One career, open: loads its save and its sport, and keeps every move saved before the next one can be made. */
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { CareerSave, CareerSport } from "@/lib/career/contract";
import { ovrOf, reply, type Kit } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { careerDoor, type Kept } from "@/lib/career/door";
import { cardOf, loadCareer, writeNew, writeStep } from "@/lib/career/store";
import { forget, takeUp, toldInTown } from "@/lib/career/tale/in-town";

export interface Open {
  kit: Kit;
  save: CareerSave;
  /** Puts a new save in place and writes it to the phone. False = not written (changed somewhere else, or the phone refused). */
  set: (s: CareerSave) => Promise<boolean>;
}
// The site admin's copy (admin-link.tsx). Never in the way of a save.
const copy = (kit: Kit, s: CareerSave) => void import("./admin-link").then((m) => m.sendCopy(kit, s)).catch(() => undefined);
async function keepOnto(kit: Kit, began: Kept, s: CareerSave): Promise<boolean> {
  const wrote = await writeStep(began, s, cardOf(kit, s, ovrOf(kit, s.player)));
  if (wrote) copy(kit, s);
  return wrote;
}
/** A new career into its spot. False = somebody has the spot by now. */
export async function keepNew(kit: Kit, s: CareerSave): Promise<boolean> {
  const wrote = await writeNew(s, cardOf(kit, s, ovrOf(kit, s.player)));
  if (wrote) copy(kit, s);
  return wrote;
}
/** What he answered in the City since, put in. Forgotten there only once the career with it is written. */
export function fromTown(kit: Kit, s: CareerSave): { save: CareerSave; done: ReturnType<typeof toldInTown> } {
  // (The career opens whatever happens here: a note that can't be put in stays for next time, and the scene waits.)
  try {
    return takeUp(s, toldInTown(), (x, id, pick) => reply(kit, x, id, pick));
  } catch (e) {
    console.error(e);
    return { save: s, done: [] };
  }
}
export function useCareer(sport: CareerSport, slot: number): { state: "loading" | "missing" | "unready" | "failed" | "open"; open: Open | null; again: () => void } {
  const [kit, setKit] = useState<Kit | null | undefined>();
  const [save, setSave] = useState<CareerSave | null | undefined>();
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const door = useRef<((s: CareerSave) => Promise<boolean>) | null>(null);
  const stamp = useRef(0);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  const again = useCallback(() => setTries((n) => n + 1), []);
  const set = useCallback(
    (s: CareerSave): Promise<boolean> => {
      // (Always later than the last one, even twice in the same moment: the stamp is how a change is told.)
      const next = { ...s, updated: (stamp.current = Math.max(Date.now(), stamp.current + 1)) };
      setSave(next);
      if (!door.current) return Promise.resolve(false);
      return door.current(next).then(
        (wrote) => {
          if (!wrote && here.current) {
            toast("This career was changed somewhere else, so this screen caught up.", { id: "career-elsewhere" });
            again();
          }
          return wrote;
        },
        (e: unknown) => (toast.error(e instanceof Error ? e.message : "Couldn't save your career."), false),
      );
    },
    [again],
  );
  useEffect(() => {
    let gone = false;
    setFailed(false);
    void Promise.all([loadKit(sport), loadCareer(sport, slot)]).then(
      ([k, s]) => {
        if (gone) return;
        setKit(k);
        if (!k || !s) return setSave(s);
        // (It opens whatever happens here.)
        try {
          k.world.mend?.(s.world, s.player);
        } catch (e) {
          console.error(e);
        }
        door.current = careerDoor(s, (began, next) => keepOnto(k, began, next));
        stamp.current = s.updated;
        setSave(s);
        const town = fromTown(k, s);
        if (town.done.length) void (town.save === s ? Promise.resolve(true) : set(town.save)).then((ok) => ok && forget(town.done));
      },
      // The league data didn't download, or the phone's storage was busy. The save itself is untouched.
      () => !gone && setFailed(true),
    );
    return () => void (gone = true);
  }, [sport, slot, tries, set]);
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
