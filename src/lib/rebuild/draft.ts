/**
 * Rebuild — the NFL draft. Pure, seeded.
 *
 * Order comes from last season: teams that missed the playoffs by record
 * (worst first), then playoff teams by how far they got; the champion picks
 * last. AI teams pick from their own board: what their scouts see (truth plus
 * noise, partly the consensus), position value, need and GM style, so runs on a
 * position happen. Every pick gets a grade from where the consensus had the
 * player and a one-line reaction.
 */
import { turnPro } from "./traits";
import { makeRng, mixSeed } from "../games/rng";
import { buildDeal, capScale, minSalary, rookieApy } from "./contracts";
import { log } from "./office";
import { assistLog } from "./assist-core";
import { STARTERS } from "./positions";
import { hashId } from "./ratings";
import { rosterOf, type DraftSlot, type DraftState, type RebuildSave } from "./season";
import { evaluate, gmStyle, needAt, teamMode, type Asset } from "./trade";
import { schemeFit } from "./insight";
import type { Player, Pos } from "./types";

export const ROUNDS = 7;

/** Draft order (team indexes, first pick first) from the last finished season. */
export function draftOrder(save: RebuildSave): number[] {
  const last = save.history[save.history.length - 1];
  const n = save.teams.length;
  const rng = makeRng(mixSeed(save.seed, `order:${save.season}`));
  const tie = save.teams.map(() => rng.next());
  const pct = (t: number) => {
    const r = last?.rows.find((x) => x.t === t);
    const g = r ? r.w + r.l + r.ties : 0;
    return r && g ? (r.w + r.ties / 2) / g : 0.5;
  };
  const pf = (t: number) => last?.rows.find((x) => x.t === t)?.pf ?? 0;
  const finish = (t: number) => last?.finish[t] ?? 0;
  return [...Array(n).keys()].sort((a, b) => finish(a) - finish(b) || pct(a) - pct(b) || pf(a) - pf(b) || (tie[a] ?? 0) - (tie[b] ?? 0));
}

export function startDraft(save: RebuildSave) {
  const y = save.season;
  const order = draftOrder(save);
  const slots: DraftSlot[] = [];
  let n = 1;
  for (let r = 1; r <= ROUNDS; r++)
    for (const o of order) {
      const own = save.picks.find((p) => p.s === y && p.r === r && p.o === o)?.own ?? o;
      slots.push({ n: n++, r, o, own });
    }
  save.draft = { y, slots, on: 0 };
}

export const onClock = (d: DraftState | undefined): DraftSlot | undefined => (d ? d.slots[d.on] : undefined);

export const userOnClock = (save: RebuildSave) => onClock(save.draft)?.own === save.team;

export const draftOver = (save: RebuildSave) => !!save.draft && save.draft.on >= save.draft.slots.length;

/** Value of a prospect to an AI team (its own scouting view). */
/**
 * What a team's own side of the value asks of the whole league, worked out once for one pick (nothing changes while its
 * prospects are weighed up, and counting the league again for each of them made a draft take seconds).
 */
function teamSide(save: RebuildSave, t: number) {
  const need = new Map<Pos, number>();
  let taken: Map<Pos, number> | undefined;
  let qb: Player | null | undefined;
  return {
    mode: teamMode(save, t),
    style: gmStyle(save, t),
    needAt(pos: Pos): number {
      let n = need.get(pos);
      if (n === undefined) need.set(pos, (n = needAt(save, t, pos)));
      return n;
    },
    /** How many at this position the team has already taken in this draft. */
    taken(pos: Pos): number {
      if (!taken) {
        const ids = new Set(save.draft!.slots.filter((s) => s.own === t && s.id).map((s) => s.id));
        taken = new Map();
        for (const x of save.players) if (ids.has(x.id)) taken.set(x.p, (taken.get(x.p) ?? 0) + 1);
      }
      return taken.get(pos) ?? 0;
    },
    /** Its best quarterback. */
    qb(): Player | null {
      if (qb === undefined) qb = rosterOf(save, t).filter((x) => x.p === "QB").sort((a, b) => b.ovr - a.ovr)[0] ?? null;
      return qb;
    },
  };
}

export function aiValue(save: RebuildSave, t: number, p: Player, round: number, side = teamSide(save, t)): number {
  const noise = (((hashId(`${save.seed}:${t}:${p.id}`) % 1000) / 1000) * 2 - 1) * 2.5;
  const pr = p.pr;
  const view = 0.5 * (pr?.seen ?? p.ovr) + 0.5 * p.ovr + noise;
  const pot = 0.5 * (pr?.seenPot ?? p.pot) + 0.5 * p.pot;
  const { mode, style } = side;
  let v = view * (mode === "rebuild" ? 0.55 : 0.7) + pot * (mode === "rebuild" ? 0.45 : 0.3);
  const posBump: Partial<Record<Pos, number>> = { QB: 2, EDGE: 1.2, OT: 1, CB: 0.6, WR: 0.5, RB: -1, LB: -0.5, S: -0.5, IOL: -0.3, TE: -0.4 };
  v += posBump[p.p] ?? 0;
  if (p.p === "K" || p.p === "P") v -= round >= 6 ? 4 : 20;
  v *= 1 + (side.needAt(p.p) - 1) * 0.5;
  // Each player already taken at the position this draft makes another one less likely.
  if (save.draft) v -= side.taken(p.p) * (STARTERS[p.p] >= 2 ? 2.5 : 4.5);
  if (style === "old-school" && ["OT", "IOL", "IDL", "EDGE"].includes(p.p)) v += 1.2;
  if (style === "analytics" && p.p === "RB") v -= 1.5;
  // No second rookie QB when a young starter is already in place.
  if (p.p === "QB") {
    const qb = side.qb();
    if (qb && qb.age <= 27 && qb.pot >= 82) v -= 6;
  }
  return v;
}

export function bestFor(save: RebuildSave, t: number, round: number): Player | undefined {
  const pool = [...save.prospects].sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999)).slice(0, 45);
  let best: Player | undefined;
  let bv = -Infinity;
  const side = teamSide(save, t);
  for (const p of pool) {
    const v = aiValue(save, t, p, round, side);
    if (v > bv) {
      bv = v;
      best = p;
    }
  }
  return best;
}

// ---------------------------------------------------------------- grades and reactions

export function pickGrade(n: number, rk: number, needFit: boolean): string {
  const d = n - rk + (needFit ? 3 : 0);
  return d >= 20 ? "A+" : d >= 10 ? "A" : d >= 3 ? "B+" : d >= -5 ? "B" : d >= -15 ? "C" : d >= -30 ? "D" : "F";
}

/** What a pick is worth, for grading: flat enough that a few spots late in the draft mean little. */
const worth = (n: number) => 1 / Math.pow(n + 25, 0.7);

/** The new look's grade: the share of the pick's worth gained or lost. F only for a big reach in the first two rounds. */
export function fairGrade(n: number, rk: number, needFit: boolean): string {
  const s = (worth(rk) - worth(n)) / worth(n) + (needFit ? 0.03 : 0);
  const g = s >= 0.2 ? "A+" : s >= 0.1 ? "A" : s >= 0.03 ? "B+" : s >= -0.05 ? "B" : s >= -0.18 ? "C" : s >= -0.35 ? "D" : "F";
  return g === "F" && n > 64 ? "D" : g;
}

/** One plain sentence or two behind a pick's grade: the board, then the best reason the save has. */
export function pickWhy(n: number, rk: number, needFit: boolean, more: { best?: string | undefined; fits?: boolean } = {}): string {
  const d = n - rk;
  const board = d >= 3 ? `Most boards had him at No. ${rk}, and he went at No. ${n}.` : d <= -6 ? `Taken at No. ${n}, though most boards had him at No. ${rk}.` : `About where the boards had him: No. ${rk}.`;
  const reason = needFit ? "He plays where the team was thin." : more.best ? `He was the best ${more.best} left.` : more.fits ? "He fits your scheme." : d <= -6 ? "Better-ranked players were still there." : "";
  return reason ? `${board} ${reason}` : board;
}

const REACT: Record<string, string[]> = {
  "A+": ["A steal: the board had him gone {gap} picks ago.", "Nobody expected him here. Great value.", "They waited and got a first-round talent at {n}."],
  A: ["Strong value at {n}.", "Good player, good spot.", "The board liked him more than this pick number."],
  "B+": ["Solid pick that fills a need.", "Right where he belonged on most boards.", "A sensible pick."],
  B: ["About where he was expected to go.", "Fair value.", "No surprise here."],
  C: ["A little early for him.", "They reached some to get their guy.", "Most boards had him later."],
  D: ["A clear reach: most boards had him {gap} picks later.", "Big reach for this spot.", "They could have traded down and still got him."],
  F: ["A shock. Most boards had him {gap} picks later.", "Way off the consensus.", "Hard to defend at this spot."],
};

function reaction(save: RebuildSave, slot: DraftSlot, p: Player, grade: string): string {
  const list = REACT[grade] ?? REACT["B"] ?? [""];
  const line = list[hashId(`${save.seed}:${p.id}:react`) % list.length] ?? "";
  return line.replace("{gap}", String(Math.abs(slot.n - (p.pr?.rk ?? slot.n)))).replace("{n}", `No. ${slot.n}`);
}

// ---------------------------------------------------------------- making picks

export function makePick(save: RebuildSave, id: string): { ok: true } | { ok: false; why: string } {
  const d = save.draft;
  const slot = onClock(d);
  if (!d || !slot) return { ok: false, why: "The draft is over." };
  const p = save.prospects.find((x) => x.id === id);
  if (!p) return { ok: false, why: "He's already been picked." };
  const t = slot.own;
  const fit = needAt(save, t, p.p) > 1.05;
  const g = pickGrade(slot.n, p.pr?.rk ?? slot.n, fit);
  slot.id = p.id;
  slot.g = g;
  slot.note = reaction(save, slot, p, g);
  const rk = p.pr?.rk ?? slot.n;
  const best = save.prospects.some((x) => x.id !== id && x.p === p.p && (x.pr?.rk ?? 999) < rk) ? undefined : p.p;
  slot.g2 = fairGrade(slot.n, rk, fit);
  slot.why = pickWhy(slot.n, rk, fit, { best, fits: (schemeFit(save, t, p)?.f ?? 0) > 0 });
  save.prospects = save.prospects.filter((x) => x.id !== id);
  // Rookie deal by slot: four years, first-rounders fully guaranteed (with a fifth-year option later).
  const apy = Math.round(rookieApy(slot.n) * capScale(save.cap));
  const guar = slot.r === 1 ? apy * 4 : slot.r === 2 ? apy * 2 : apy * 0.6;
  p.k = buildDeal({ apy, years: 4, guaranteed: guar, signedSeason: save.season, fromSeason: save.season, minBase: minSalary(0), bonusShare: 0.9, rookie: true });
  p.t = t;
  p.st = "act";
  p.dy = d.y;
  p.dr = slot.r;
  p.dp = slot.n;
  p.exp = 0;
  p.rh = [[save.season, p.ovr]];
  turnPro(p);
  delete p.pr;
  save.players.push(p);
  const pk = save.picks.find((x) => x.s === d.y && x.r === slot.r && x.o === slot.o);
  if (pk) save.picks = save.picks.filter((x) => x !== pk);
  log(save, "sign", [t], `Pick ${slot.n} (Rd ${slot.r}): ${save.teams[t]?.nick} take ${p.p} ${p.n}, ${p.col}.`, [p.id]);
  d.on++;
  delete d.offer;
  return { ok: true };
}

/** AI picks until it's the user's turn (or the draft ends). */
export function simToUser(save: RebuildSave, stopAtUser = true) {
  const d = save.draft;
  let guard = 400;
  while (d && d.on < d.slots.length && guard-- > 0) {
    const slot = d.slots[d.on] as DraftSlot;
    if (stopAtUser && slot.own === save.team) {
      // The assistant picks for you: your board first, then the best fit.
      if (!save.assist?.on.draft) break;
      // Your board in order, but not a second player at a position it already took in this draft (QBs/linemen/corners/receivers can double up after round 3).
      const mine = d.slots.filter((x) => x.own === save.team && x.id).map((x) => save.players.find((p) => p.id === x.id)?.p);
      const left = new Set(save.prospects.map((p) => p.id));
      const deep = new Set<Pos>(["WR", "CB", "IOL", "OT", "EDGE", "IDL"]);
      const fresh = save.scout.star.find((sid) => {
        if (!left.has(sid)) return false;
        const pos = save.prospects.find((p) => p.id === sid)?.p;
        return !!pos && (!mine.includes(pos) || (slot.r >= 4 && deep.has(pos) && mine.filter((x) => x === pos).length < 2));
      });
      const id = fresh ?? autoPickId(save);
      const p = id ? save.prospects.find((x) => x.id === id) : undefined;
      if (!p || !makePick(save, p.id).ok) break;
      assistLog(save, "draft", `Drafted ${p.p} ${p.n} (${p.col}) at pick ${slot.n}, round ${slot.r}.`);
      continue;
    }
    const p = bestFor(save, slot.own, slot.r);
    if (!p) {
      d.on = d.slots.length;
      break;
    }
    makePick(save, p.id);
  }
  if (d && userOnClock(save) && stopAtUser) maybeOffer(save);
}

/** Only the next AI pick (for a pick-by-pick watch). */
export function simOne(save: RebuildSave) {
  const d = save.draft;
  const slot = onClock(d);
  if (!d || !slot || slot.own === save.team) return;
  const p = bestFor(save, slot.own, slot.r);
  if (p) makePick(save, p.id);
  if (userOnClock(save)) maybeOffer(save);
}

/** The user's best guess: top of his own board, else the consensus. */
export function autoPickId(save: RebuildSave): string | undefined {
  const left = new Set(save.prospects.map((p) => p.id));
  const starred = save.scout.star.find((id) => left.has(id));
  if (starred) return starred;
  const slot = onClock(save.draft);
  return slot ? bestFor(save, save.team, slot.r)?.id : undefined;
}

// ---------------------------------------------------------------- trades on the clock

/** Current-year pick asset for a slot. */
export const slotAsset = (y: number, s: DraftSlot): Asset => ({ kind: "pick", s: y, r: s.r, o: s.o });

/**
 * When the user is on the clock and a player the board rates highly is still
 * there, a team picking soon after may call with an offer to move up.
 */
function maybeOffer(save: RebuildSave) {
  const d = save.draft;
  const slot = onClock(d);
  if (!d || !slot || d.offer) return;
  const top = [...save.prospects].sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999))[0];
  if (!top || (top.pr?.rk ?? 999) > slot.n - 6) return;
  const rng = makeRng(mixSeed(save.seed, `draft-call:${d.y}:${slot.n}`));
  if (rng.next() > 0.6) return;
  const later = d.slots.slice(d.on + 1, d.on + 12).filter((s) => s.own !== save.team);
  for (const s of rng.shuffle(later)) {
    const t = s.own;
    const theirs = d.slots.filter((x) => x.own === t && x.n > slot.n && !x.id);
    const first = theirs[0];
    if (!first) continue;
    const extra = theirs.find((x) => x.r > first.r);
    const give = [slotAsset(d.y, first), ...(extra ? [slotAsset(d.y, extra)] : [])];
    const v = evaluate(save, { from: save.team, to: t, give: [slotAsset(d.y, slot)], get: give });
    if (v.accept && !v.blocked) {
      d.offer = { t, give: give.map((g) => ({ s: (g as { s: number }).s, r: (g as { r: number }).r, o: (g as { o: number }).o })) };
      return;
    }
  }
}

/** Accept the trade-up offer: the picks swap owners in the draft and in the pick list. */
export function acceptDraftOffer(save: RebuildSave): boolean {
  const d = save.draft;
  const slot = onClock(d);
  if (!d || !slot || !d.offer) return false;
  const t = d.offer.t;
  slot.own = t;
  const mine = save.picks.find((p) => p.s === d.y && p.r === slot.r && p.o === slot.o);
  if (mine) mine.own = t;
  for (const g of d.offer.give) {
    const s = d.slots.find((x) => x.r === g.r && x.o === g.o);
    if (s) s.own = save.team;
    const pk = save.picks.find((p) => p.s === g.s && p.r === g.r && p.o === g.o);
    if (pk) pk.own = save.team;
  }
  log(save, "trade", [save.team, t], `${save.teams[save.team]?.nick} trade pick ${slot.n} to the ${save.teams[t]?.nick} for ${d.offer.give.map((g) => `Rd ${g.r}`).join(" + ")}.`);
  delete d.offer;
  return true;
}

export function declineDraftOffer(save: RebuildSave) {
  if (save.draft) delete save.draft.offer;
}

/** Keep draft slots in step with picks that changed hands in regular trades. */
export function syncSlotOwners(save: RebuildSave) {
  const d = save.draft;
  if (!d) return;
  for (const s of d.slots) {
    if (s.id) continue;
    const pk = save.picks.find((p) => p.s === d.y && p.r === s.r && p.o === s.o);
    if (pk) s.own = pk.own;
  }
}

// ---------------------------------------------------------------- class grades

const GRADE_PTS: Record<string, number> = { "A+": 4.3, A: 4, "B+": 3.3, B: 3, C: 2, D: 1, F: 0 };
const PTS_GRADE = (x: number) => (x >= 4.1 ? "A+" : x >= 3.7 ? "A" : x >= 3.2 ? "B+" : x >= 2.7 ? "B" : x >= 2.2 ? "C+" : x >= 1.7 ? "C" : x >= 1 ? "D" : "F");

export function classGrades(save: RebuildSave, fair = false): { t: number; grade: string; picks: number }[] {
  const of = (x: DraftSlot) => ((fair ? x.g2 : undefined) ?? x.g) as string;
  const d = save.draft;
  if (!d) return [];
  return save.teams
    .map((_, t) => {
      const mine = d.slots.filter((s) => s.own === t && s.id && s.g);
      const w = mine.reduce((s, x) => s + (8 - x.r), 0);
      const pts = w ? mine.reduce((s, x) => s + (GRADE_PTS[of(x)] ?? 3) * (8 - x.r), 0) / w : 3;
      return { t, grade: mine.length ? PTS_GRADE(pts) : "—", picks: mine.length };
    })
    .sort((a, b) => (GRADE_PTS[b.grade] ?? -1) - (GRADE_PTS[a.grade] ?? -1));
}
