/**
 * Leagues with friends (Rebuild, basketball): what the server does with a request. The league is
 * loaded, the person is put at his own desk, his move is checked and done by the same rules the
 * game uses everywhere (lib/rebuild/nba/friends.ts), and it is stored again in one step that fails
 * if someone else got there first. Storage comes in as a small interface so this can be tested.
 */
import { freshSeed } from "./games/rng";
import { addGm, advance, applyOps, canTrade, cleanDeal, dropGm, gmTrade, infoOf, onClock, packText, unpackText, type Advance, type LeagueInfo, type Op, type OpResult } from "./rebuild/nba/friends";
import { newSave } from "./rebuild/nba/league";
import type { NbaPack } from "./rebuild/nba/pack";
import type { NbaSave, Seat } from "./rebuild/nba/save";
import { sit, splitSeats, takeSeat } from "./rebuild/nba/seats";
import { checkDeal, type Deal } from "./rebuild/nba/trade";
import "./rebuild/nba/wire";

export interface LeagueRow {
  id: string;
  code: string;
  name: string;
  host: string;
  host_team: number;
  rev: number;
  info: LeagueInfo;
  save?: string;
}
export interface SeatRow {
  user_id: string;
  team: number;
  ready: boolean;
  state?: Seat;
}
export interface TradeRow {
  id: string;
  from_team: number;
  to_team: number;
  deal: Deal;
}
export interface FriendsStore {
  mine(userId: string): Promise<{ league: LeagueRow; team: number }[]>;
  league(code: string, withSave: boolean): Promise<LeagueRow | null>;
  seats(leagueId: string, withState: boolean): Promise<SeatRow[]>;
  create(row: Omit<LeagueRow, "id" | "rev">, seat: Seat): Promise<boolean>;
  write(w: { id: string; rev: number; save: string; info: LeagueInfo; seats: Record<number, Seat>; unready: boolean; join?: { user: string; team: number }; drop?: number }): Promise<number | null>;
  ready(leagueId: string, userId: string, ready: boolean): Promise<void>;
  trades(leagueId: string): Promise<TradeRow[]>;
  addTrade(leagueId: string, from: number, to: number, deal: Deal): Promise<void>;
  dropTrades(ids: string[]): Promise<void>;
  remove(leagueId: string): Promise<void>;
  names(ids: string[]): Promise<Map<string, string>>;
}
export interface Note {
  user: string;
  title: string;
  body: string;
}

export interface FriendsView {
  code: string;
  name: string;
  /** You're the commissioner. */
  host: boolean;
  /** Your team, or null if you haven't joined. */
  team: number | null;
  rev: number;
  info: LeagueInfo;
  gms: { team: number; name: string; ready: boolean; host: boolean }[];
  /** Offers between you and another person. */
  trades: { id: string; from: number; to: number; deal: Deal }[];
}
export interface FriendsLoad {
  view: FriendsView;
  save: string;
  seat: Seat;
}
export interface ActReply {
  ok: boolean;
  why?: string;
  say?: string;
  rev: number;
  /** Sent when the phone's copy can't be trusted to match any more. */
  load?: FriendsLoad;
}

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const leagueCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => LETTERS[b % LETTERS.length]).join("");
const BUSY = "Someone else made a move at the same moment. Try again.";
const GONE = "That league doesn't exist any more.";
const OUTSIDE = "You're not in this league.";

export function friendsCore(db: FriendsStore, tell: (notes: Note[], code: string) => Promise<void>) {
  const row = async (code: string, withSave = false) => {
    const r = await db.league(code.toUpperCase(), withSave);
    if (!r) throw new Error(GONE);
    return r;
  };

  async function viewOf(r: LeagueRow, seats: SeatRow[], userId: string): Promise<FriendsView> {
    const me = seats.find((s) => s.user_id === userId);
    const [names, trades] = await Promise.all([db.names(seats.map((s) => s.user_id)), me ? db.trades(r.id) : Promise.resolve([])]);
    return {
      code: r.code,
      name: r.name,
      host: r.host === userId,
      team: me?.team ?? null,
      rev: r.rev,
      info: r.info,
      gms: seats.map((s) => ({ team: s.team, name: names.get(s.user_id) ?? "Player", ready: s.ready, host: s.user_id === r.host })),
      trades: trades.filter((t) => t.from_team === me?.team || t.to_team === me?.team).map((t) => ({ id: t.id, from: t.from_team, to: t.to_team, deal: t.deal })),
    };
  }

  /** The league with everyone's seats in place and the commissioner at the desk. */
  async function openUp(r: LeagueRow, seats: SeatRow[]): Promise<NbaSave> {
    const save = await unpackText<NbaSave>(r.save!);
    const at: Record<number, Seat> = {};
    for (const s of seats) if (s.state && Array.isArray(s.state.inbox)) at[s.team] = s.state;
    const host = at[r.host_team];
    delete at[r.host_team];
    save.league!.seats = at;
    if (host) sit(save, r.host_team, host);
    // Someone deleted his account: his team goes back to the computer.
    for (const t of [...save.league!.gms]) if (t !== r.host_team && !seats.some((x) => x.team === t)) dropGm(save, t);
    return save;
  }

  /** Load, change, store. The change is tried again on fresh data if someone else stored first. */
  async function change<T>(code: string, userId: string, fn: (save: NbaSave, r: LeagueRow, seats: SeatRow[]) => { out: T; keep: boolean; unready?: boolean; join?: { user: string; team: number }; drop?: number }): Promise<{ out: T; r: LeagueRow; seats: SeatRow[]; before: number; save: NbaSave }> {
    for (let i = 0; i < 4; i++) {
      const r = await row(code, true);
      const seats = await db.seats(r.id, true);
      const save = await openUp(r, seats);
      const was = onClock(save);
      const res = fn(save, r, seats);
      takeSeat(save, r.host_team);
      if (!res.keep) return { out: res.out, r, seats, before: r.rev, save };
      save.updated = Date.now();
      const clock = onClock(save);
      const info = infoOf(save);
      const x = splitSeats(save);
      const packed = await packText(x.shared);
      const rev = await db.write({ id: r.id, rev: r.rev, save: packed, info, seats: x.seats, unready: !!res.unready, ...(res.join ? { join: res.join } : {}), ...(res.drop !== undefined ? { drop: res.drop } : {}) });
      if (rev === null) continue;
      const after = seats.filter((s) => s.team !== res.drop).map((s) => ({ ...s, ready: res.unready ? false : s.ready, state: x.seats[s.team]! }));
      if (res.join) after.push({ user_id: res.join.user, team: res.join.team, ready: false, state: x.seats[res.join.team]! });
      const next = { ...r, rev, info, save: packed };
      // Somebody new is on the clock: let him know.
      if (clock !== null && clock !== was) {
        const who = after.find((s) => s.team === clock);
        if (who && who.user_id !== userId) await tell([{ user: who.user_id, title: "You're on the clock", body: `${r.name}: it's your pick in the draft.` }], r.code).catch(() => {});
      }
      return { out: res.out, r: next, seats: after, before: r.rev, save };
    }
    throw new Error(BUSY);
  }
  const loadOf = async (r: LeagueRow, seats: SeatRow[], userId: string): Promise<FriendsLoad> => {
    const me = seats.find((s) => s.user_id === userId);
    if (!me) throw new Error(OUTSIDE);
    return { view: await viewOf(r, seats, userId), save: r.save!, seat: me.state! };
  };
  const seatOf = (seats: SeatRow[], userId: string) => {
    const me = seats.find((s) => s.user_id === userId);
    if (!me) throw new Error(OUTSIDE);
    return me;
  };
  const hostOnly = (r: LeagueRow, userId: string) => {
    if (r.host !== userId) throw new Error("Only the commissioner can do that.");
  };

  return {
    async list(userId: string) {
      return (await db.mine(userId)).map(({ league: l, team }) => ({ code: l.code, name: l.name, host: l.host === userId, team, info: l.info }));
    },

    async make(userId: string, who: string, pack: NbaPack, o: { name: string; team: number; start: "today" | "opening" }) {
      if ((await db.mine(userId)).filter((x) => x.league.host === userId).length >= 3) throw new Error("You already run three leagues. Delete one to start another.");
      if (!pack.teams[o.team]) throw new Error("Pick a team.");
      const save = newSave(pack, { slot: 0, team: o.team, seed: freshSeed(), start: o.start });
      save.league = { id: "", name: o.name, gms: [o.team] };
      // Nobody loses his job or skips the money rules in a league with friends.
      save.settings = { ...save.settings, fire: false, sandbox: false };
      void who;
      const info = infoOf(save);
      const x = splitSeats(save);
      const packed = await packText(x.shared);
      for (let i = 0; i < 4; i++) {
        const code = leagueCode();
        if (await db.create({ code, name: o.name, host: userId, host_team: o.team, info, save: packed }, x.seats[o.team]!)) return { code };
      }
      throw new Error("Couldn't make the league. Try again.");
    },

    async peek(userId: string, code: string): Promise<FriendsView> {
      const r = await row(code);
      return viewOf(r, await db.seats(r.id, false), userId);
    },

    async load(userId: string, code: string): Promise<FriendsLoad> {
      const r = await row(code, true);
      return loadOf(r, await db.seats(r.id, true), userId);
    },

    async join(userId: string, who: string, code: string, team: number): Promise<{ code: string }> {
      const { r, out } = await change<OpResult>(code, userId, (save, _r, seats) => {
        if (seats.some((s) => s.user_id === userId)) return { out: { ok: true }, keep: false };
        const res = addGm(save, team, who);
        return { out: res, keep: res.ok, join: { user: userId, team } };
      });
      if (!out.ok) throw new Error(out.why);
      return { code: r.code };
    },

    async act(userId: string, code: string, rev: number, ops: Op[]): Promise<ActReply> {
      const { out, r, seats, before } = await change(code, userId, (save, _r, all) => {
        takeSeat(save, seatOf(all, userId).team);
        const res = applyOps(save, ops);
        return { out: res, keep: res.ok };
      });
      const moved = ops.some(([k]) => k === "pick" || k === "autopick");
      const reply: ActReply = { ok: out.ok, rev: r.rev };
      if (!out.ok) reply.why = out.why;
      else if (out.say) reply.say = out.say;
      if (!out.ok || before !== rev || moved) reply.load = await loadOf(r, seats, userId);
      return reply;
    },

    async ready(userId: string, code: string, on: boolean): Promise<FriendsView> {
      const r = await row(code);
      const seats = await db.seats(r.id, false);
      const me = seatOf(seats, userId);
      await db.ready(r.id, userId, on);
      me.ready = on;
      return viewOf(r, seats, userId);
    },

    async advance(userId: string, code: string, kind: Advance): Promise<FriendsLoad> {
      const { out, r, seats } = await change(code, userId, (save, lg) => {
        hostOnly(lg, userId);
        const res = advance(save, kind);
        return { out: res, keep: res.ok, unready: true };
      });
      if (!out.ok) throw new Error(out.why);
      return loadOf(r, seats, userId);
    },

    /** Offer a trade to another person. */
    async offer(userId: string, code: string, deal: unknown): Promise<FriendsView> {
      const r = await row(code, true);
      const seats = await db.seats(r.id, true);
      const me = seatOf(seats, userId);
      const save = await openUp(r, seats);
      takeSeat(save, me.team);
      const d = cleanDeal(save, deal);
      if (!d) throw new Error("Someone in that deal has moved. Build it again.");
      const to = seats.find((s) => s.team === d.b);
      if (!to) throw new Error("Nobody runs that team. Trade with it the usual way.");
      const chk = checkDeal(save, d);
      if (!chk.ok) throw new Error(chk.blocks[0] ?? "The league office won't allow it.");
      if ((await db.trades(r.id)).filter((t) => t.from_team === me.team).length >= 6) throw new Error("You have six offers out. Take one back first.");
      await db.addTrade(r.id, me.team, d.b, d);
      const t = save.teams[me.team]!;
      await tell([{ user: to.user_id, title: "Trade offer", body: `${r.name}: the ${t.n} sent you an offer.` }], r.code).catch(() => {});
      return viewOf(r, seats, userId);
    },

    /** Say yes or no to an offer, or take back your own. */
    async answer(userId: string, code: string, id: string, take: boolean): Promise<FriendsLoad> {
      const r0 = await row(code);
      const all = await db.trades(r0.id);
      const t = all.find((x) => x.id === id);
      if (!t) throw new Error("That offer is gone.");
      const me = seatOf(await db.seats(r0.id, false), userId);
      if (me.team !== t.to_team && (take || me.team !== t.from_team)) throw new Error("That offer isn't yours to answer.");
      if (!take) {
        await db.dropTrades([id]);
        return this.load(userId, code);
      }
      const { out, r, seats } = await change(code, userId, (save) => {
        const res = canTrade(save) ? gmTrade(save, t.from_team, t.deal) : { ok: false as const, why: "Trades are closed right now." };
        return { out: res, keep: res.ok };
      });
      if (!out.ok) throw new Error(out.why);
      // Offers with anyone who just moved can't happen any more.
      const gone = new Set([...t.deal.give, ...t.deal.get].map((k) => k.replace(/:p\d+$/, "")));
      await db.dropTrades(all.filter((x) => x.id === id || [...x.deal.give, ...x.deal.get].some((k) => gone.has(k.replace(/:p\d+$/, "")))).map((x) => x.id));
      const from = seats.find((s) => s.team === t.from_team);
      if (from) await tell([{ user: from.user_id, title: "Trade accepted", body: `${r.name}: the ${r.info.teams[t.to_team]?.n ?? ""} took your deal.` }], r.code).catch(() => {});
      return loadOf(r, seats, userId);
    },

    /** Leave a league, or (commissioner) take someone out of it. */
    async leave(userId: string, code: string, team?: number): Promise<{ ok: true }> {
      const { out } = await change(code, userId, (save, lg, seats) => {
        const t = team ?? seatOf(seats, userId).team;
        if (team !== undefined) hostOnly(lg, userId);
        const res = dropGm(save, t);
        return { out: res, keep: res.ok, drop: t };
      });
      if (!out.ok) throw new Error(out.why);
      return { ok: true };
    },

    async remove(userId: string, code: string): Promise<{ ok: true }> {
      const r = await row(code);
      hostOnly(r, userId);
      await db.remove(r.id);
      return { ok: true };
    },
  };
}
