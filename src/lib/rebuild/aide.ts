/**
 * Rebuild football: "Let my assistant do this" in the re-sign window. The assistant makes the same moves as his job in Settings,
 * and each one is kept with what stood before, so he can take any of them back and decide it himself.
 */
import { assistResign } from "./assistant";
import { expiring, finalYear } from "./market";
import type { RebuildSave } from "./season";

export function aideResign(save: RebuildSave) {
  const off = save.off;
  if (!off || off.stage !== "resign" || off.aide) return;
  const me = save.team;
  const before = [...expiring(save, me), ...finalYear(save, me)].map((p) => ({
    id: p.id,
    k: structuredClone(p.k),
    st: p.st,
    talk: structuredClone(off.talks[p.id]),
  }));
  const n = save.tx.length;
  const tag = off.tags[String(me)];
  assistResign(save);
  const made = save.tx.slice(n);
  off.aide = before.flatMap((b) => {
    const txt = made.find((x) => x.t.includes(me) && x.ids?.includes(b.id))?.txt;
    return txt ? [{ ...b, txt, tagged: tag !== b.id && off.tags[String(me)] === b.id }] : [];
  });
}

/** Take one of the assistant's moves back: the player is waiting on a decision again. */
export function undoAide(save: RebuildSave, id: string) {
  const off = save.off;
  const row = off?.aide?.find((r) => r.id === id);
  const p = save.players.find((x) => x.id === id);
  if (!off || off.stage !== "resign" || !row || !p || !row.k) return;
  p.k = row.k;
  p.st = row.st;
  if (row.talk) off.talks[id] = row.talk;
  else delete off.talks[id];
  if (row.tagged) delete off.tags[String(save.team)];
  save.tx = save.tx.filter((x) => x.txt !== row.txt);
  if (save.assist) save.assist.log = save.assist.log.filter((x) => x.txt !== row.txt);
  off.aide = off.aide!.filter((r) => r.id !== id);
}
