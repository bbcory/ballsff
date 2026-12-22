/**
 * Rebuild — the facts a general manager needs in front of him to make a move. Pure: reads a save,
 * changes nothing. Screens show these; they don't work them out themselves, so every screen agrees
 * and every number is tested (insight.test.ts).
 *
 * "Need" here is the engine's own rule (trade.ts needAt) so what a screen says a team needs is what
 * that team's front office actually acts on in trades, free agency and the draft.
 */
import { capHit, fmtMoney, lastSeason } from "./contracts";
import { capOutlook, capSheetNow } from "./office";
import { phaseOf } from "./phase";
import { POS_LABEL, POSITIONS, STARTERS } from "./positions";
import { fitLabel, fitOf, OFFENSE_POS } from "./schemes";
import { rosterOf, type RebuildSave } from "./season";
import { contractIfTraded, needAt, pickValue as pickValueOf, type Offer } from "./trade";
import type { Player, Pos } from "./types";

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

// ---------------------------------------------------------------- position rooms

export type NeedLevel = "hole" | "thin" | "set" | "deep";

export interface Room {
  pos: Pos;
  /** Average overall of the starters (missing starters count as 55, the engine's replacement level). */
  avg: number;
  /** League rank of that average, 1 = best room in the league. */
  rank: number;
  need: NeedLevel;
  /** The engine's own need weight (>1 = a hole, <1 = plenty). */
  weight: number;
  /** The starters, best first, then everyone behind them. Practice squad and season-ending injuries excluded. */
  starters: Player[];
  bench: Player[];
}

const SKIP: Pos[] = ["K", "P"];
/** Positions a team builds around (kickers and punters never show as a need). */
export const ROOM_POS: Pos[] = POSITIONS.filter((p) => !SKIP.includes(p));

const usable = (p: Player) => p.st !== "ps" && !(p.inj && p.inj.w >= 99);

function roomOf(players: Player[], pos: Pos): { avg: number; starters: Player[]; bench: Player[] } {
  const room = players.filter((p) => p.p === pos && usable(p)).sort((a, b) => b.ovr - a.ovr);
  const n = STARTERS[pos] ?? 1;
  const starters = room.slice(0, n);
  const sum = starters.reduce((s, p) => s + p.ovr, 0) + (n - starters.length) * 55;
  return { avg: Math.round((sum / n) * 10) / 10, starters, bench: room.slice(n) };
}

const levelOf = (w: number): NeedLevel => (w >= 1.2 ? "hole" : w > 1 ? "thin" : w < 1 ? "deep" : "set");

/** Every team's position rooms with league ranks. One pass over the league; call once per screen. */
export function leagueRooms(save: RebuildSave): Record<Pos, Room>[] {
  const byTeam: Player[][] = save.teams.map(() => []);
  for (const p of save.players) if (p.t >= 0 && !p.pr) byTeam[p.t]?.push(p);
  const raw = byTeam.map((players) => Object.fromEntries(ROOM_POS.map((pos) => [pos, roomOf(players, pos)])) as Record<Pos, ReturnType<typeof roomOf>>);
  return raw.map((rooms, t) => {
    const out = {} as Record<Pos, Room>;
    for (const pos of ROOM_POS) {
      const r = rooms[pos];
      const rank = 1 + raw.filter((x) => x[pos].avg > r.avg).length;
      const weight = needAt(save, t, pos);
      out[pos] = { pos, avg: r.avg, rank, need: levelOf(weight), weight, starters: r.starters, bench: r.bench };
    }
    return out;
  });
}

/** A team's needs, worst first: the engine's holes, then its thin rooms, ties broken by league rank. */
export function teamNeeds(rooms: Record<Pos, Room>, n = 3): Room[] {
  return ROOM_POS.map((p) => rooms[p])
    .filter((r) => r.weight > 1 || r.rank >= 24)
    .sort((a, b) => b.weight - a.weight || b.rank - a.rank)
    .slice(0, n);
}

/** A team's weakest rooms by league rank, for when it has no outright need. */
export function weakestRooms(rooms: Record<Pos, Room>, n = 2): Room[] {
  return ROOM_POS.map((p) => rooms[p])
    .sort((a, b) => b.rank - a.rank)
    .slice(0, n);
}

/** A team's best rooms by league rank, whatever the rank. */
export function bestRooms(rooms: Record<Pos, Room>, n = 2): Room[] {
  return ROOM_POS.map((p) => rooms[p])
    .sort((a, b) => a.rank - b.rank)
    .slice(0, n);
}

/** A team's best rooms (top eight in the league), best first. */
export function teamStrengths(rooms: Record<Pos, Room>, n = 3): Room[] {
  return ROOM_POS.map((p) => rooms[p])
    .filter((r) => r.rank <= 8)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, n);
}

export const NEED_LABEL: Record<NeedLevel, string> = { hole: "Hole", thin: "Thin", set: "Set", deep: "Deep" };

// ---------------------------------------------------------------- one player

export interface Trend {
  /** Overall by league year, oldest first, ending with today's. At least one point. */
  points: number[];
  /** Change over the last recorded offseason (0 when there's no history). */
  last: number;
  /** "Up 4 last offseason", "Down 2 last offseason", "Steady", or "" with no history. */
  text: string;
}

/** A player's rating over time, from the offseason history the save keeps. */
export function trendOf(p: Player): Trend {
  const hist = (p.rh ?? []).map((x) => x[1]);
  const points = hist.length && hist[hist.length - 1] === p.ovr ? hist : [...hist, p.ovr];
  const last = hist.length >= 2 ? (hist[hist.length - 1] as number) - (hist[hist.length - 2] as number) : 0;
  const text = hist.length < 2 ? "" : last > 0 ? `Up ${last} last offseason` : last < 0 ? `Down ${-last} last offseason` : "Steady";
  return { points, last, text };
}

/** Where a player's age sits for his position: before, in, or past his best years. */
export function agePhase(p: Player): "rising" | "prime" | "late" | "past" {
  const end: Record<Pos, number> = { QB: 34, RB: 27, WR: 29, TE: 30, OT: 31, IOL: 31, EDGE: 30, IDL: 30, LB: 29, CB: 29, S: 30, K: 37, P: 37 };
  const e = end[p.p];
  return p.age <= 24 ? "rising" : p.age <= e - 2 ? "prime" : p.age <= e ? "late" : "past";
}
export const AGE_NOTE: Record<ReturnType<typeof agePhase>, string> = { rising: "still developing", prime: "in his prime", late: "late in his prime", past: "past his best years" };

export interface Slot {
  /** 1 = the top spot at the position. */
  spot: number;
  starter: boolean;
  /** "Starts at WR2", "Top backup at CB", "Depth at WR (5th)". */
  label: string;
  /** The player he'd push down a spot, if he'd start. */
  bumps: Player | undefined;
}

/** Where a player would sit at his position if he joined (or stays on) a team. */
export function slotOn(save: RebuildSave, t: number, p: Player): Slot {
  const room = rosterOf(save, t)
    .filter((x) => x.p === p.p && x.id !== p.id && usable(x))
    .sort((a, b) => b.ovr - a.ovr);
  const spot = 1 + room.filter((x) => x.ovr >= p.ovr).length;
  const n = STARTERS[p.p] ?? 1;
  const starter = spot <= n;
  const label = starter ? `Starts at ${p.p}${n > 1 ? spot : ""}` : spot === n + 1 ? `Top backup at ${p.p}` : `Depth at ${p.p} (${ordinal(spot)})`;
  return { spot, starter, label, bumps: starter ? room[n - 1] : undefined };
}

/** Who plays if he's gone: the best healthy player at his position on his team who isn't him. */
export function replacementFor(save: RebuildSave, p: Player, t = p.t): Player | undefined {
  if (t < 0) return undefined;
  return rosterOf(save, t)
    .filter((x) => x.p === p.p && x.id !== p.id && usable(x))
    .sort((a, b) => b.ovr - a.ovr)[Math.max(0, slotOn(save, t, p).spot - 1)];
}

/** A player's fit in a team's scheme, in words, or null when the position isn't tied to a scheme. */
export function schemeFit(save: RebuildSave, t: number, p: Player): { f: number; label: string } | null {
  const st = save.staff?.[t];
  if (!st || p.p === "K" || p.p === "P") return null;
  const side = OFFENSE_POS.includes(p.p) ? "off" : "def";
  const f = fitOf(p, side === "off" ? st.off : st.def, side);
  return { f, label: fitLabel(f) };
}

// ---------------------------------------------------------------- a trade, before you send it

export interface CapLine {
  year: number;
  before: number;
  after: number;
}

export interface RoomChange {
  pos: Pos;
  /** Starter average before and after. */
  before: number;
  after: number;
  /** "Ja'Marr Chase leaves WR1; Tee Higgins moves up, Andrei Iosivas starts." */
  text: string;
}

export interface TradeImpact {
  /** Your cap space in the cap year on screen and the year after, before and after the deal. */
  cap: CapLine[];
  /** Your position rooms that change, biggest change first. */
  rooms: RoomChange[];
  /** The other team's needs, and which of them this deal fills ("WR · hole · filled by Tee Higgins"). */
  theirNeeds: { room: Room; filledBy: Player | undefined }[];
  /** Roster count after the deal. */
  rosterAfter: number;
}

const firstTwo = (names: string[]) => (names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`);

/** What a deal does to your cap and depth chart, and whether it gives the other side what they need. */
export function tradeImpact(save: RebuildSave, o: Offer, rooms = leagueRooms(save)): TradeImpact {
  const me = o.from;
  const year = phaseOf(save).leagueYear;
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const out = o.give.filter((a) => a.kind === "player").map((a) => byId.get((a as { id: string }).id)).filter((p): p is Player => !!p);
  const inc = o.get.filter((a) => a.kind === "player").map((a) => byId.get((a as { id: string }).id)).filter((p): p is Player => !!p);

  // Cap, by the same contract rule the trade itself applies: an outgoing player frees his hit minus
  // the dead money you keep; an incoming player costs the deal that moves with him.
  const outlook = capOutlook(save, me);
  const now = capSheetNow(save, me);
  const cap: CapLine[] = [0, 1].map((i) => {
    const y = year + i;
    const before = i === 0 ? now.space : (outlook[i]?.space ?? 0);
    let delta = 0;
    for (const p of out) delta += capHit(p.k, y) - (contractIfTraded(save, p)?.dead.find((d) => d.s === y)?.amt ?? 0);
    for (const p of inc) delta -= capHit(contractIfTraded(save, p)?.k, y);
    return { year: y, before, after: before + delta };
  });

  // Depth chart: rebuild only the rooms the deal touches.
  const mine = rosterOf(save, me);
  const after = [...mine.filter((p) => !out.some((x) => x.id === p.id)), ...inc];
  const touched = [...new Set([...out, ...inc].map((p) => p.p))].filter((p) => !SKIP.includes(p));
  const changes: RoomChange[] = touched.map((pos) => {
    const b = roomOf(mine, pos);
    const a = roomOf(after, pos);
    const left = b.starters.filter((p) => out.some((x) => x.id === p.id));
    const joined = a.starters.filter((p) => inc.some((x) => x.id === p.id));
    const promoted = a.starters.filter((p) => !b.starters.some((x) => x.id === p.id) && !inc.some((x) => x.id === p.id));
    const benched = b.starters.filter((p) => !a.starters.some((x) => x.id === p.id) && !out.some((x) => x.id === p.id));
    const parts: string[] = [];
    if (joined.length) parts.push(`${firstTwo(joined.map((p) => `${p.n} (${p.ovr})`))} ${joined.length === 1 ? "starts" : "start"}`);
    if (benched.length) parts.push(`${firstTwo(benched.map((p) => `${p.n} (${p.ovr})`))} ${benched.length === 1 ? "moves" : "move"} to the bench`);
    if (left.length) parts.push(`${firstTwo(left.map((p) => p.n))} ${left.length === 1 ? "leaves" : "leave"} the lineup`);
    if (promoted.length) parts.push(`${firstTwo(promoted.map((p) => `${p.n} (${p.ovr})`))} ${promoted.length === 1 ? "steps" : "step"} in`);
    if (!parts.length) parts.push(inc.some((p) => p.p === pos) ? "Adds depth behind the starters" : "Costs you depth; the starters stay");
    return { pos, before: b.avg, after: a.avg, text: `${parts.join("; ")}.` };
  });
  changes.sort((x, y) => Math.abs(y.after - y.before) - Math.abs(x.after - x.before));

  const theirs = rooms[o.to];
  const theirNeeds = theirs ? teamNeeds(theirs, 3).map((room) => ({ room, filledBy: out.filter((p) => p.p === room.pos).sort((a, b) => b.ovr - a.ovr)[0] })) : [];
  return { cap, rooms: changes, theirNeeds, rosterAfter: mine.filter((p) => p.st === "act").length - out.filter((p) => p.st === "act").length + inc.length };
}

// ---------------------------------------------------------------- keeping a player

export interface KeepBrief {
  trend: Trend;
  age: ReturnType<typeof agePhase>;
  /** Who plays if he walks, and the drop-off in overall (0 when nobody is behind him). */
  replacement: Player | undefined;
  dropOff: number;
  /** Where he sits at his position today. */
  slot: Slot;
  /** Your cap space in the cap year on screen, before and after paying him `apy`. */
  capNow: number;
  capAfter: number;
  /** One sentence that sums it up, from the facts above. */
  read: string;
}

/** What you need in front of you to decide on a deal for one of your own players at `apy` a year. */
export function keepBrief(save: RebuildSave, p: Player, apy: number): KeepBrief {
  const t = save.team;
  const trend = trendOf(p);
  const age = agePhase(p);
  const slot = slotOn(save, t, p);
  const replacement = replacementFor(save, p, t);
  const dropOff = replacement ? Math.max(0, p.ovr - replacement.ovr) : slot.starter ? p.ovr - 55 : 0;
  const sheet = capSheetNow(save, t);
  // A player whose deal ran out isn't on the books, so the whole number is new; an extension replaces this year's hit.
  const onBooks = p.k && lastSeason(p.k) >= sheet.year ? capHit(p.k, sheet.year) : 0;
  const capAfter = sheet.space + onBooks - apy;
  const who = p.n.split(" ").slice(-1)[0];
  const read = !slot.starter
    ? `${who} is depth for you (${slot.label.toLowerCase()}). ${fmtMoney(apy)} a year is a lot for a backup unless you're thin at ${POS_LABEL[p.p].toLowerCase()}.`
    : dropOff >= 8
      ? `Losing him costs you ${dropOff} points of overall at ${p.p}: ${replacement ? `${replacement.n} (${replacement.ovr}) is next` : "nobody is behind him"}. He's ${AGE_NOTE[age]}.`
      : dropOff <= 3 && replacement
        ? `${replacement.n} (${replacement.ovr}) is nearly as good and already on the roster. He's ${AGE_NOTE[age]}.`
        : `A starter who is ${AGE_NOTE[age]}. ${replacement ? `${replacement.n} (${replacement.ovr}) is next up.` : "Nobody is behind him."}`;
  return { trend, age, replacement, dropOff, slot, capNow: sheet.space, capAfter, read };
}

// ---------------------------------------------------------------- a player's season in one number

const KEY_STAT: Partial<Record<Pos, [keyof import("./types").StatLine, string]>> = {
  QB: ["py", "passing yards"],
  RB: ["ry", "rushing yards"],
  WR: ["wy", "receiving yards"],
  TE: ["wy", "receiving yards"],
  EDGE: ["sks", "sacks"],
  IDL: ["sks", "sacks"],
  LB: ["tk", "tackles"],
  CB: ["dint", "interceptions"],
  S: ["dint", "interceptions"],
};

/** The stat his position is judged on, and where it ranks in the league this season. Null with nothing to show. */
export function keyStat(save: RebuildSave, p: Player): { label: string; value: number; rank: number } | null {
  const k = KEY_STAT[p.p];
  if (!k) return null;
  const value = save.stats[p.id]?.[k[0]] ?? 0;
  if (!value) return null;
  let rank = 1;
  for (const line of Object.values(save.stats)) if ((line[k[0]] ?? 0) > value) rank++;
  return { label: k[1], value, rank };
}

// ---------------------------------------------------------------- on the clock

export interface DraftBrief {
  /** Pick number on the clock, and whether it's yours. */
  n: number;
  round: number;
  mine: boolean;
  /** Your next pick after the one on the clock (or the one on the clock when it isn't yours yet). */
  next: { n: number; r: number } | null;
  /** Picks other teams make before that next pick of yours. */
  gap: number;
  /** Your needs, worst first. */
  needs: Room[];
  /** The needs of the team on the clock (what they're likely shopping for). */
  theirNeeds: Room[];
  /**
   * Prospects still available who the consensus board says will be gone before your next pick:
   * the best `gap` left by board rank. A guide, not a promise: every team has its own board.
   */
  gone: Set<string>;
  /** The best available at each of your needs, by board rank (up to three). */
  atNeed: Player[];
  /** Value of the pick on the clock on the trade chart, and of the picks in an offer for it (when there is one). */
  pickValue: number;
  offerValue: number | null;
}

/** What you need in front of you while a pick is on the clock. Null when no draft is running. */
export function draftBrief(save: RebuildSave, rooms = leagueRooms(save)): DraftBrief | null {
  const d = save.draft;
  const slot = d?.slots[d.on];
  if (!d || !slot) return null;
  const me = save.team;
  const mine = slot.own === me;
  const later = d.slots.slice(d.on + 1).filter((s) => !s.id);
  const nextSlot = mine ? later.find((s) => s.own === me) : d.slots.slice(d.on).find((s) => s.own === me && !s.id);
  const gap = nextSlot ? d.slots.slice(d.on + (mine ? 1 : 0), d.slots.indexOf(nextSlot)).filter((s) => !s.id && s.own !== me).length : later.length;
  const board = [...save.prospects].sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999));
  const gone = new Set(board.slice(0, gap).map((p) => p.id));
  const needs = rooms[me] ? teamNeeds(rooms[me] as Record<Pos, Room>, 4) : [];
  const theirNeeds = !mine && rooms[slot.own] ? teamNeeds(rooms[slot.own] as Record<Pos, Room>, 3) : [];
  const needPos = needs.map((r) => r.pos);
  const atNeed: Player[] = [];
  for (const pos of needPos) {
    const best = board.find((p) => p.p === pos);
    if (best && atNeed.length < 3) atNeed.push(best);
  }
  const value = (pk: { s: number; r: number; o: number }) => pickValueOf(save, pk);
  const offerValue = d.offer && mine ? d.offer.give.reduce((s, g) => s + value(g), 0) : null;
  return { n: slot.n, round: slot.r, mine, next: nextSlot ? { n: nextSlot.n, r: nextSlot.r } : null, gap, needs, theirNeeds, gone, atNeed, pickValue: value({ s: d.y, r: slot.r, o: slot.o }), offerValue };
}
