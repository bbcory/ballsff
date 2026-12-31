/**
 * One cut on cut-down day that can be taken back for a few seconds. The release writes a row or two (the man, dead money, the waiver wire, the log);
 * taking it back removes exactly those. Refused once he has signed somewhere or the season has moved on.
 */
import { releasePlayer } from "./office";
import type { RebuildSave } from "./season";

export function cutWithUndo(save: RebuildSave, id: string): { ok: true; note?: string | undefined; undo: (s: RebuildSave) => boolean } | { ok: false; why: string } {
  const p = save.players.find((x) => x.id === id);
  if (!p) return { ok: false, why: "He isn't on this team." };
  const before = structuredClone(p);
  const was = { dead: new Set(save.dead), waivers: new Set(save.waivers), tx: new Set(save.tx) };
  const stage = save.off?.stage;
  const r = releasePlayer(save, id);
  if (!r.ok) return r;
  const added = { dead: save.dead.filter((x) => !was.dead.has(x)), waivers: save.waivers.filter((x) => !was.waivers.has(x)), tx: save.tx.filter((x) => !was.tx.has(x)) };
  return {
    ok: true,
    note: r.note,
    undo: (s) => {
      const man = s.players.find((x) => x.id === id);
      if (!man || man.t !== -1 || s.off?.stage !== stage) return false;
      for (const k of Object.keys(man)) delete (man as unknown as Record<string, unknown>)[k];
      Object.assign(man, before);
      s.dead = s.dead.filter((x) => !added.dead.includes(x));
      s.waivers = s.waivers.filter((x) => !added.waivers.includes(x));
      s.tx = s.tx.filter((x) => !added.tx.includes(x));
      return true;
    },
  };
}
