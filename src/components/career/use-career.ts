/** One career, open: loads its save and its sport, and keeps every move saved before the next one can be made. */
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { CareerSave, CareerSport } from "@/lib/career/contract";
import { ovrOf, type Kit } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { cardOf, loadCareer, writeCareer } from "@/lib/career/store";

export interface Open {
  kit: Kit;
  save: CareerSave;
  /** Puts a new save in place and writes it to the phone. */
  set: (s: CareerSave) => void;
}
export async function keep(kit: Kit, s: CareerSave): Promise<void> {
  await writeCareer(s, cardOf(kit, s, ovrOf(kit, s.player)));
}
export function useCareer(sport: CareerSport, slot: number): { state: "loading" | "missing" | "unready" | "open"; open: Open | null } {
  const [kit, setKit] = useState<Kit | null | undefined>();
  const [save, setSave] = useState<CareerSave | null | undefined>();
  const line = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    let gone = false;
    void Promise.all([loadKit(sport), loadCareer(sport, slot)]).then(
      ([k, s]) => !gone && (setKit(k), setSave(s)),
      () => !gone && (setKit(null), setSave(null)),
    );
    return () => void (gone = true);
  }, [sport, slot]);
  const set = useCallback(
    (s: CareerSave) => {
      const next = { ...s, updated: Date.now() };
      setSave(next);
      // Writes go one after another, so an older one can never land last.
      if (kit) line.current = line.current.then(() => keep(kit, next)).catch((e: unknown) => void toast.error(e instanceof Error ? e.message : "Couldn't save your career."));
    },
    [kit],
  );
  if (kit === undefined || save === undefined) return { state: "loading", open: null };
  if (!save) return { state: "missing", open: null };
  if (!kit) return { state: "unready", open: null };
  return { state: "open", open: { kit, save, set } };
}
export const slotParam = (sport: CareerSport, slot: number) => `c${sport === "nfl" ? "f" : "b"}${slot}`;
export function readCareerSlot(p: string): { sport: CareerSport; slot: number } | null {
  const m = /^c([fb])([0-2])$/.exec(p);
  return m ? { sport: m[1] === "f" ? "nfl" : "nba", slot: Number(m[2]) } : null;
}
