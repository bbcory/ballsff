/**
 * Rebuild football: "Let my assistant do this" in the re-sign window. The assistant makes the same moves as his job in Settings,
 * and each one is kept with what stood before, so he can take any of them back and decide it himself.
 */
import { assistResign } from "./assistant";
import { expiring, faDone, finalYear, FA_LATE, FA_ROUNDS, nextFaRound } from "./market";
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

/**
 * Free agency: he bids for your team like any other club and plays the rounds out. He stops if another team signs one of your
 * tagged or tendered players to an offer sheet: that answer stays yours. Every signing is listed and can be taken back.
 */
export function aideFa(save: RebuildSave) {
  const off = save.off;
  if (!off?.fa || off.stage !== "fa" || faDone(save) || off.sheets.length) return;
  const me = save.team;
  const open = new Map(save.players.filter((p) => p.t === -1).map((p) => [p.id, { k: structuredClone(p.k), st: p.st }]));
  const from = off.fa.signed.length;
  for (let i = 0; i < FA_ROUNDS + FA_LATE && !faDone(save) && !off.sheets.length; i++) nextFaRound(save, -1);
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const made = off.fa.signed.slice(from).filter((x) => x.t === me && open.has(x.id));
  off.aideFa = [...(off.aideFa ?? []), ...made.map((x) => ({ id: x.id, apy: x.apy, years: x.years, n: `${byId.get(x.id)?.p} ${byId.get(x.id)?.n}`, ...open.get(x.id)! }))];
}

/** Take a signing back: he is a free agent again, the money is back, and the last week of free agency reopens. */
export function undoAideFa(save: RebuildSave, id: string) {
  const off = save.off;
  const row = off?.aideFa?.find((r) => r.id === id);
  const p = save.players.find((x) => x.id === id);
  if (!off?.fa || off.stage !== "fa" || !row || !p || p.t !== save.team) return;
  p.t = -1;
  p.st = row.st;
  if (row.k) p.k = row.k;
  else delete p.k;
  off.fa.signed = off.fa.signed.filter((x) => !(x.id === id && x.t === save.team));
  off.fa.offers = off.fa.offers.filter((x) => !(x.id === id && x.t === save.team));
  save.tx = save.tx.filter((x) => !(x.s === save.season && x.k === "sign" && x.t.includes(save.team) && x.ids?.includes(id)));
  off.aideFa = off.aideFa!.filter((r) => r.id !== id);
  off.fa.round = Math.min(off.fa.round, FA_ROUNDS + FA_LATE);
}
