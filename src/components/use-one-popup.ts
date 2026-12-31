import { useEffect, useSyncExternalStore } from "react";
import { firstOf, type Popup } from "@/lib/one-popup";
import { arcadeOn } from "@/lib/rebuild/arcade";

/** How long the others get to ask after the first one does: some wait a few seconds after launch themselves. */
const SETTLE = 7000;
const asked = new Set<Popup>();
const listeners = new Set<() => void>();
let holder: Popup | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listen = (f: () => void) => (listeners.add(f), () => void listeners.delete(f));

/** May this pop-up show itself now? `wants` = it would on its own. The place is taken for the whole visit, also once closed. */
export function useOnePopup(id: Popup, wants: boolean): boolean {
  const on = arcadeOn();
  const who = useSyncExternalStore(listen, () => holder, () => null);
  useEffect(() => {
    if (!on || !wants || holder) return;
    asked.add(id);
    timer ??= setTimeout(() => {
      timer = null;
      holder = firstOf(asked);
      listeners.forEach((f) => f());
    }, SETTLE);
    return () => void asked.delete(id);
  }, [on, wants, id]);
  return !on || (wants && who === id);
}

/** Something that shows at once when he opens a page, and counts as this visit's one pop-up: may it, if nothing has had the place? */
export function takeVisit(id: Popup): boolean {
  if (holder) return holder === id;
  if (timer) clearTimeout(timer);
  timer = null;
  holder = id;
  listeners.forEach((f) => f());
  return true;
}
