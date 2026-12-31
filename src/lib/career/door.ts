/**
 * Career · the one door a career is written through once it is open. It remembers what the phone holds as far as this
 * screen knows, and writes only onto that (store.writeStep). A career changed somewhere else (another tab, a new one in
 * the spot, deleted) is left as it is, and the door stays shut until the career is read again.
 */
import type { CareerSave } from "./contract";

export type Kept = Pick<CareerSave, "sport" | "slot" | "seed" | "updated">;

/** True: the phone holds a later save than the one this screen has (the City wrote it). It has to be read again before anything else is done. */
export async function movedSince(have: Kept, load: () => Promise<Kept | null>): Promise<boolean> {
  const now = await load().catch(() => null);
  return !!now && now.updated > have.updated;
}

export function careerDoor(loaded: Kept, write: (began: Kept, next: CareerSave) => Promise<boolean>) {
  let kept: Kept = loaded, shut = false;
  let line: Promise<unknown> = Promise.resolve();
  /** False = not written. Writes go one after another, so an older one can never land last. */
  return (next: CareerSave): Promise<boolean> => {
    const done = line.then(async () => {
      if (shut || next.seed !== kept.seed || next.slot !== kept.slot || next.sport !== kept.sport) return false;
      // (A write that fails throws, and leaves the door as it was: the next one still goes on top of what is there.)
      const wrote = await write(kept, next);
      if (wrote) kept = next;
      else shut = true;
      return wrote;
    });
    line = done.catch(() => undefined);
    return done;
  };
}
