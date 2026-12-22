import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { friendsCore, type FriendsLoad, type FriendsStore, type LeagueRow, type Note, type SeatRow, type TradeRow } from "./rebuild-friends.server";
import { unpackText } from "./rebuild/nba/friends";
import type { NbaPack } from "./rebuild/nba/pack";
import { rosterOf, type NbaSave } from "./rebuild/nba/save";
import { sit } from "./rebuild/nba/seats";
import { checkDeal } from "./rebuild/nba/trade";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const ix = (ab: string) => pack.teams.findIndex((t) => t.ab === ab);
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** The database, in memory, with the same "only if nobody stored first" rule as the SQL function. */
function memory() {
  const leagues: Required<LeagueRow>[] = [];
  const seats: (SeatRow & { league: string })[] = [];
  let trades: (TradeRow & { league: string })[] = [];
  let n = 0;
  let steal = 0;
  const db: FriendsStore = {
    mine: async (u) => seats.filter((s) => s.user_id === u).map((s) => ({ league: leagues.find((l) => l.id === s.league)!, team: s.team })),
    league: async (code) => copy(leagues.find((l) => l.code === code) ?? null),
    seats: async (id) => copy(seats.filter((s) => s.league === id)),
    create: async (row, seat) => {
      const id = `L${++n}`;
      leagues.push({ ...copy(row), id, rev: 1 } as Required<LeagueRow>);
      seats.push({ league: id, user_id: row.host, team: row.host_team, ready: false, state: copy(seat) });
      return true;
    },
    write: async (w) => {
      const l = leagues.find((x) => x.id === w.id)!;
      if (steal > 0) {
        steal--;
        l.rev++;
      }
      if (l.rev !== w.rev) return null;
      Object.assign(l, { save: w.save, info: copy(w.info), rev: l.rev + 1 });
      if (w.drop !== undefined) seats.splice(seats.findIndex((s) => s.league === w.id && s.team === w.drop), 1);
      if (w.join) seats.push({ league: w.id, user_id: w.join.user, team: w.join.team, ready: false });
      for (const s of seats) if (s.league === w.id && w.seats[s.team]) Object.assign(s, { state: copy(w.seats[s.team]), ready: w.unready ? false : s.ready });
      return l.rev;
    },
    ready: async (id, u, r) => void (seats.find((s) => s.league === id && s.user_id === u)!.ready = r),
    trades: async (id) => copy(trades.filter((t) => t.league === id)),
    addTrade: async (id, from_team, to_team, deal) => void trades.push({ league: id, id: `T${++n}`, from_team, to_team, deal: copy(deal) }),
    dropTrades: async (ids) => void (trades = trades.filter((t) => !ids.includes(t.id))),
    remove: async (id) => void leagues.splice(leagues.findIndex((l) => l.id === id), 1),
    names: async (ids) => new Map(ids.map((i) => [i, i])),
  };
  return { db, stealNext: (k: number) => (steal = k) };
}
const openSave = async (l: FriendsLoad): Promise<NbaSave> => {
  const s = await unpackText<NbaSave>(l.save);
  sit(s, l.view.team!, l.seat);
  return s;
};

describe("leagues with friends", () => {
  const mem = memory();
  const notes: Note[] = [];
  const f = friendsCore(mem.db, async (n) => void notes.push(...n));
  let code = "";
  beforeAll(async () => {
    code = (await f.make("cory", "Cory", pack, { name: "The League", team: ix("BOS"), start: "opening" })).code;
    await f.join("sam", "Sam", code, ix("LAL"));
  });

  it("won't let two people run the same team, or an outsider in", async () => {
    await expect(f.join("pat", "Pat", code, ix("LAL"))).rejects.toThrow(/already runs/);
    await expect(f.load("pat", code)).rejects.toThrow(/not in this league/);
    await expect(f.act("pat", code, 1, [["autoscout"]])).rejects.toThrow(/not in this league/);
  });

  it("shows an outsider with the code which teams are taken, and nothing of anyone's desk", async () => {
    const v = await f.peek("pat", code);
    expect(v.team).toBeNull();
    expect(v.gms.map((g) => g.team).sort()).toEqual([ix("BOS"), ix("LAL")].sort());
    expect(JSON.stringify(v)).not.toContain("inbox");
  });

  it("keeps each person's desk to himself", async () => {
    const a = await openSave(await f.load("cory", code));
    const mine = rosterOf(a, a.team)[0]!.id;
    const r = await f.act("cory", code, a.league ? (await f.peek("cory", code)).rev : 0, [["desk", { pace: 2, block: [mine], assist: { rotation: false, scout: true } }]]);
    expect(r.ok).toBe(true);
    const l = await f.load("sam", code);
    expect(l.seat.assist.scout).toBe(false);
    const s = await openSave(l);
    expect(s.league?.seats).toBeUndefined();
    expect(s.team).toBe(ix("LAL"));
    expect((await openSave(await f.load("cory", code))).assist.rotation).toBe(false);
  });

  it("refuses moves that aren't yours to make", async () => {
    const s = await openSave(await f.load("sam", code));
    const his = rosterOf(s, ix("BOS"))[0]!.id;
    const rev = (await f.peek("sam", code)).rev;
    for (const op of [["waive", his], ["pick", his], ["nonsense"], ["constructor"], ["deal", { a: s.team, b: ix("BOS"), give: [], get: [his] }], ["desk", null]] as [string, ...unknown[]][]) expect((await f.act("sam", code, rev, [op])).ok).toBe(false);
    expect((await f.peek("sam", code)).rev).toBe(rev);
    await expect(f.advance("sam", code, "day")).rejects.toThrow(/commissioner/);
  });

  it("tries again when someone else stored first, and gives up after a few", async () => {
    mem.stealNext(2);
    expect((await f.act("sam", code, 0, [["autoscout"]])).ok).toBe(true);
    mem.stealNext(9);
    await expect(f.act("sam", code, 0, [["autoscout"]])).rejects.toThrow(/same moment/);
    mem.stealNext(0);
  });

  it("trades between two people need a yes, and can't be used twice", async () => {
    const s = await openSave(await f.load("sam", code));
    const a = rosterOf(s, ix("LAL")).filter((p) => p.c && !p.c.k);
    const b = rosterOf(s, ix("BOS")).filter((p) => p.c && !p.c.k);
    const d = a.flatMap((x) => b.map((y) => ({ a: ix("LAL"), b: ix("BOS"), give: [x.id], get: [y.id] }))).find((x) => checkDeal(s, x).ok)!;
    expect(d).toBeTruthy();
    await f.offer("sam", code, d);
    expect(notes.at(-1)?.user).toBe("cory");
    const t = (await f.peek("cory", code)).trades[0]!;
    await expect(f.answer("sam", code, t.id, true)).rejects.toThrow(/isn't yours/);
    const after = await openSave(await f.answer("cory", code, t.id, true));
    expect(after.players.find((p) => p.id === d.give[0])?.t).toBe(ix("BOS"));
    expect(after.players.find((p) => p.id === d.get[0])?.t).toBe(ix("LAL"));
    await expect(f.answer("cory", code, t.id, true)).rejects.toThrow(/gone/);
  });

  it("ready marks clear when the calendar moves, and a season with a draft plays through", async () => {
    await f.ready("sam", code, true);
    let l = await f.advance("cory", code, "week");
    expect(l.view.gms.every((g) => !g.ready)).toBe(true);
    let guard = 0;
    while (l.view.info.phase !== "off" && guard++ < 60) l = await f.advance("cory", code, "week");
    expect(l.view.info.phase).toBe("off");
    let mine = 0;
    guard = 0;
    while (l.view.info.phase === "off" && guard++ < 60) {
      const c = l.view.info.clock;
      if (c === ix("LAL")) {
        await expect(f.advance("cory", code, "next")).rejects.toThrow(/on the clock/);
        expect((await f.act("sam", code, l.view.rev, [["autopick"]])).ok).toBe(true);
        mine++;
        l = await f.load("cory", code);
      } else l = await f.advance("cory", code, c === undefined ? "next" : "skip");
    }
    const s = await openSave(l);
    expect(s.season).toBe(pack.season + 1);
    expect(mine).toBeLessThanOrEqual(8);
    for (let t = 0; t < 30; t++) {
      const n = rosterOf(s, t).filter((p) => p.r !== "tw").length;
      expect(n).toBeGreaterThanOrEqual(14);
      expect(n).toBeLessThanOrEqual(15);
    }
  }, 120_000);

  it("a person can leave and the computer takes the team back; the commissioner deletes instead", async () => {
    await f.leave("sam", code);
    expect((await f.peek("cory", code)).gms.length).toBe(1);
    await expect(f.leave("cory", code)).rejects.toThrow(/Delete the league/);
    await f.remove("cory", code);
    await expect(f.peek("cory", code)).rejects.toThrow(/doesn't exist/);
  });
});
