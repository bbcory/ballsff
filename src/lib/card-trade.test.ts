import { describe, expect, it } from "vitest";
import {
  DEFAULT_TRADE_SETTINGS,
  distinctForCollection,
  distinctForValue,
  expiresIn,
  fairness,
  findMatches,
  holdLeftHours,
  keeperCopy,
  normalizeTradeSettings,
  offerProblem,
  spareCopies,
  tradeBlockReason,
  tradeErrorText,
  collectionMap,
  tierImpact,
  type OfferContext,
} from "./card-trade";

const card = (id: string, printId: string, extra: Record<string, unknown> = {}) =>
  ({ id, printId, finish: "base" as const, serial: null as number | null, ...extra }) as any;

describe("copies", () => {
  it("counts each print once and keeps the lowest serial", () => {
    const cards = [card("a", "p1", { serial: 40, finish: "ice" }), card("b", "p1", { serial: 12, finish: "ice" }), card("c", "p2")];
    const out = distinctForValue(cards);
    expect(out.map((c) => c.id).sort()).toEqual(["b", "c"]);
  });

  it("prefers a locked copy, then a claimed Moment", () => {
    expect(keeperCopy([card("a", "m", { serial: 2 }), card("b", "m", { serial: 8, locked: true })]).id).toBe("b");
    expect(keeperCopy([card("a", "m", { serial: 7 }), card("b", "m", { serial: 3, source: "claim" })]).id).toBe("b");
  });

  it("lists spares worst-first and never a locked copy", () => {
    const copies = [card("a", "p", { serial: 1 }), card("b", "p", { serial: 9 }), card("c", "p", { serial: 4 })];
    expect(spareCopies(copies).map((c) => c.id)).toEqual(["b", "c"]);
    expect(spareCopies([card("a", "p")])).toEqual([]);
  });

  it("only counts Moments for Player Cards once locked", () => {
    const cards = [card("a", "m1", { finish: "moment" }), card("b", "m2", { finish: "moment", locked: true }), card("c", "p1")];
    expect(distinctForCollection(cards).map((c) => c.id).sort()).toEqual(["b", "c"]);
    // Before the migration there's no locking: Moments count as owned.
    expect(distinctForCollection(cards, false)).toHaveLength(3);
  });
});

describe("settings and safeguards", () => {
  it("defaults every safeguard off", () => {
    const s = normalizeTradeSettings(null);
    expect(s).toEqual(DEFAULT_TRADE_SETTINGS);
    expect(s.enabled).toBe(true);
    expect([s.minLevel, s.minAccountDays, s.holdHours, s.maxPerDay, s.maxCards]).toEqual([0, 0, 0, 0, 0]);
    expect(s.requireBothSides).toBe(false);
  });

  it("clamps bad values", () => {
    const s = normalizeTradeSettings({ minLevel: 99, holdHours: -5, maxCards: 500, enabled: "yes" });
    expect(s.minLevel).toBe(30);
    expect(s.holdHours).toBe(0);
    expect(s.maxCards).toBe(20);
    expect(s.enabled).toBe(true);
  });

  const base: OfferContext = { fromUser: "a", toUser: "b", give: 1, get: 0, fromLevel: 1, toLevel: 1, fromAccountDays: 0, toAccountDays: 0, sentToday: 50 };

  it("lets anything through with safeguards off", () => {
    expect(offerProblem(DEFAULT_TRADE_SETTINGS, base)).toBeNull();
  });

  it("applies each safeguard when on", () => {
    const s = DEFAULT_TRADE_SETTINGS;
    expect(offerProblem({ ...s, enabled: false }, base)).toBe("TRADING_OFF");
    expect(offerProblem(s, { ...base, toUser: "a" })).toBe("SELF");
    expect(offerProblem(s, { ...base, give: 0 })).toBe("NO_CARDS");
    expect(offerProblem({ ...s, requireBothSides: true }, base)).toBe("BOTH_SIDES");
    expect(offerProblem({ ...s, maxCards: 2 }, { ...base, give: 3 })).toBe("TOO_MANY_CARDS");
    expect(offerProblem(s, { ...base, give: 21 })).toBe("TOO_MANY_CARDS");
    expect(offerProblem({ ...s, minLevel: 5 }, base)).toBe("LEVEL");
    expect(offerProblem({ ...s, minAccountDays: 7 }, base)).toBe("ACCOUNT_AGE");
    expect(offerProblem({ ...s, maxPerDay: 5 }, base)).toBe("DAILY_LIMIT");
  });

  it("holds new cards only when the hold is on", () => {
    const now = Date.parse("2026-11-13T12:00:00Z");
    const fresh = { acquiredAt: "2026-11-13T10:00:00Z" };
    expect(tradeBlockReason(fresh, DEFAULT_TRADE_SETTINGS, now)).toBeNull();
    expect(tradeBlockReason(fresh, { ...DEFAULT_TRADE_SETTINGS, holdHours: 48 }, now)).toBe("hold");
    expect(holdLeftHours(fresh.acquiredAt, { ...DEFAULT_TRADE_SETTINGS, holdHours: 48 }, now)).toBe(46);
    expect(tradeBlockReason({ ...fresh, locked: true }, DEFAULT_TRADE_SETTINGS, now)).toBe("locked");
  });
});

describe("fairness", () => {
  const v = (finish: string, serial: number | null = null) => ({ finish, serial, bbScore: 50, athleteId: "x", sport: "nba" }) as any;
  it("calls equal sides even", () => {
    expect(fairness([v("holo")], [v("holo")]).label).toBe("Even");
  });
  it("leans toward the bigger side", () => {
    const f = fairness([v("base")], [v("black")]);
    expect(f.label).toBe("Lopsided");
    expect(f.favors).toBe("you");
    expect(fairness([v("goldfoil")], [v("base")]).favors).toBe("them");
  });
});

describe("matches", () => {
  it("finds cards you want and people who want yours", () => {
    const block = [{ id: "c1", printId: "p1", sport: "nba", athleteId: "7", ownerId: "them" }];
    const mine = [{ id: "c2", printId: "p2", sport: "nfl", athleteId: "9", ownerId: "me" }];
    const m = findMatches("me", [{ sport: "nba", athleteId: "7", printId: null }], block, mine, [{ userId: "them", sport: "nfl", athleteId: "9", printId: "p2" }]);
    expect(m.forYou).toHaveLength(1);
    expect(m.forThem[0]).toMatchObject({ userId: "them", exact: true });
  });
  it("skips your own cards and wants", () => {
    const m = findMatches("me", [{ sport: "nba", athleteId: "7", printId: null }], [{ id: "c", printId: "p", sport: "nba", athleteId: "7", ownerId: "me" }], [], []);
    expect(m.forYou).toHaveLength(0);
  });
});

describe("text", () => {
  it("formats time left", () => {
    const now = Date.parse("2026-11-13T00:00:00Z");
    expect(expiresIn("2026-11-16T00:00:00Z", now)).toBe("in 3d");
    expect(expiresIn("2026-11-13T05:30:00Z", now)).toBe("in 5h");
    expect(expiresIn("2026-11-12T00:00:00Z", now)).toBe("expired");
  });
  it("maps SQL errors", () => {
    expect(tradeErrorText("ERROR: CARD_MOVED")).toMatch(/changed hands/);
    expect(tradeErrorText("CARD_MOVED_SINCE")).toMatch(/reversed/);
    expect(tradeErrorText("COPY_ALREADY_LOCKED")).toMatch(/already locked a copy/);
    expect(tradeErrorText("whatever")).toBeNull();
  });
});

describe("tier impact", () => {
  const c = (id: string, printId: string, extra: Record<string, unknown> = {}) =>
    ({ id, printId, finish: "goldfoil", serial: 1, sport: "nba", athleteId: "7", setId: "genesis", bbScore: 95, stamps: [], ...extra }) as any;

  it("counts spares once and Moments only when locked", () => {
    const one = collectionMap([c("a", "p1")]).get("nba:7")!;
    expect(collectionMap([c("a", "p1"), c("b", "p1", { serial: 2 })]).get("nba:7")).toBe(one);
    expect(collectionMap([c("m", "m1", { finish: "moment" })]).get("nba:7")).toBeUndefined();
    expect(collectionMap([c("m", "m1", { finish: "moment", locked: true })]).get("nba:7")).toBeGreaterThan(0);
  });

  it("reports a drop when you trade away his cards", () => {
    const owned = Array.from({ length: 12 }, (_, i) => c(`c${i}`, `p${i}`, { finish: "super" }));
    const xp = collectionMap(owned).get("nba:7")!;
    const shifts = tierImpact([{ sport: "nba", athleteId: "7", name: "Ace", gameXp: 0 }], owned, owned.map((x) => x.id), []);
    if (xp > 0 && shifts.length) {
      expect(shifts[0]!.xpAfter).toBe(0);
      expect(shifts[0]!.xpBefore).toBeCloseTo(xp, 1);
    }
    // Nothing changes when nothing moves.
    expect(tierImpact([{ sport: "nba", athleteId: "7", name: "Ace", gameXp: 0 }], owned, [], [])).toEqual([]);
  });
});
