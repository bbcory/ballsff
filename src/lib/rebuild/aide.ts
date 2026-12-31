/**
 * Rebuild football: "Let my assistant do this" in the re-sign window. The assistant makes the same moves as his job in Settings,
 * and each one is kept with what stood before, so he can take any of them back and decide it himself.
 */
import { assistResign } from "./assistant";
import { fmtMoney } from "./contracts";
import { expiring, faDone, finalYear, FA_LATE, FA_ROUNDS, marketAsk, marketList, nextFaRound, placeOffer, pullOffer, rookieReserve } from "./market";
import { capSheet, capSpace, rosterMax } from "./office";
import { POSITIONS, STARTERS } from "./positions";
import type { RebuildSave } from "./season";
import type { Player, Pos } from "./types";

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

/** A starter under this overall is a hole the assistant tries to fill first. */
const HOLE = 74;

/**
 * Who the assistant bids for this week, by your needs: the weakest starters first, the best upgrade for the money, one per
 * position until every hole has had a turn, then a few cheap backups. The draft class money is never touched.
 */
function aideOffers(save: RebuildSave, from: number, short: Set<Pos>): string[] {
  const me = save.team;
  const fa = save.off!.fa!;
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const room = new Map<Pos, number[]>(POSITIONS.map((pos) => [pos, []]));
  const added = new Map<Pos, number>();
  const count = (p: Player) => {
    room.get(p.p)?.push(p.ovr);
    added.set(p.p, (added.get(p.p) ?? 0) + 1);
  };
  for (const p of save.players) if (p.t === me && p.st !== "ps" && !p.pr && !(p.inj && p.inj.w >= 99)) room.get(p.p)?.push(p.ovr);
  for (const s of fa.signed.slice(from)) if (s.t === me && byId.has(s.id)) added.set(byId.get(s.id)!.p, (added.get(byId.get(s.id)!.p) ?? 0) + 1);
  const open = fa.offers.filter((o) => o.t === me);
  for (const o of open) if (byId.has(o.id)) count(byId.get(o.id)!);
  const weakest = (pos: Pos) => [...room.get(pos)!].sort((a, b) => b - a)[STARTERS[pos] - 1] ?? 50;
  const last = (pos: Pos) => (pos === "K" || pos === "P" ? 1 : 0);
  let money = capSpace(save, me) - rookieReserve(save, me) - 1_000 - open.reduce((s, o) => s + o.apy, 0);
  let spots = rosterMax(save) - 4 - capSheet(save, me).active - open.length;
  const pool = marketList(save).filter((p) => !(p.inj && p.inj.w >= 99) && !open.some((o) => o.id === p.id));
  const mine: string[] = [];
  const bid = (p: Player) => {
    const a = marketAsk(save, p);
    const apy = Math.round(a.apy * 1.03);
    if (apy > money || !placeOffer(save, p.id, { apy, years: a.years, gtd: Math.round(apy * a.years * a.gtd) }).ok) return false;
    money -= apy;
    spots--;
    mine.push(p.id);
    pool.splice(pool.indexOf(p), 1);
    count(p);
    return true;
  };
  // The holes: whoever has had the fewest turns, then the weakest starter.
  while (spots > 0) {
    const holes = POSITIONS.filter((pos) => weakest(pos) < HOLE && !last(pos)).sort((a, b) => (added.get(a) ?? 0) - (added.get(b) ?? 0) || weakest(a) - weakest(b));
    const done = holes.some((pos) => {
      const better = pool.filter((p) => p.p === pos && p.ovr >= weakest(pos) + 4).map((p) => ({ p, apy: marketAsk(save, p).apy, gain: p.ovr - weakest(pos) }));
      const can = better.filter((x) => x.apy * 1.03 <= money).sort((a, b) => b.gain ** 2 / (b.apy + 5_000) - a.gain ** 2 / (a.apy + 5_000));
      if (better.some((x) => x.apy * 1.03 > money)) short.add(pos);
      return can.some((x) => bid(x.p));
    });
    if (!done) break;
  }
  // Then depth: one cheap backup where there is none, four at most.
  let depth = 4 - mine.length;
  for (const pos of [...POSITIONS].sort((a, b) => last(a) - last(b) || weakest(a) - weakest(b))) {
    if (depth <= 0 || spots <= 0) break;
    if (room.get(pos)!.length > STARTERS[pos]) continue;
    const cheap = pool.filter((p) => p.p === pos && marketAsk(save, p).apy <= 3_000).sort((a, b) => b.ovr - a.ovr)[0];
    if (cheap && bid(cheap)) depth--;
  }
  return mine;
}

/**
 * Free agency: he bids for your team by your needs and plays the weeks out. He stops if another team signs one of your tagged
 * or tendered players to an offer sheet: that answer stays yours. Every signing is listed and can be taken back.
 */
export function aideFa(save: RebuildSave) {
  const off = save.off;
  if (!off?.fa || off.stage !== "fa" || faDone(save) || off.sheets.length) return;
  const me = save.team;
  const open = new Map(save.players.filter((p) => p.t === -1).map((p) => [p.id, { k: structuredClone(p.k), st: p.st }]));
  const from = off.fa.signed.length;
  const short = new Set<Pos>();
  for (let i = 0; i < FA_ROUNDS + FA_LATE && !faDone(save) && !off.sheets.length; i++) {
    const mine = aideOffers(save, from, short);
    nextFaRound(save, me);
    for (const id of mine) pullOffer(save, id);
  }
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const made = off.fa.signed.slice(from).filter((x) => x.t === me && open.has(x.id));
  off.aideFa = [...(off.aideFa ?? []), ...made.map((x) => ({ id: x.id, apy: x.apy, years: x.years, n: `${byId.get(x.id)?.p} ${byId.get(x.id)?.n}`, ...open.get(x.id)! }))];
  const weak = [...short].filter((pos) => (save.players.filter((p) => p.t === me && p.p === pos && p.st !== "ps").map((p) => p.ovr).sort((a, b) => b - a)[STARTERS[pos] - 1] ?? 50) < HOLE);
  if (weak.length) off.aideFaNote = `Money was short for a better starter at ${weak.join(", ")}: ${fmtMoney(rookieReserve(save, me))} is kept for your draft picks.`;
  else delete off.aideFaNote;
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
