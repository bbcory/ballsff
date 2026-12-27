import { describe, expect, it } from "vitest";
import { RIDE, RIDE_MAX, RIDE_STAGES, rideFits, rideFor, type RideFrom, type RideLast, type RideNow, type RideStanding } from "./ride";

const FROM: RideFrom[] = ["parent", "friend", "rival", "coach", "team"];
const LASTS: (RideLast | undefined)[] = [
  undefined,
  { won: true, night: "big", started: true }, { won: true, night: "middling", started: true }, { won: true, night: "bad", started: false },
  { won: false, night: "big", started: true }, { won: false, night: "middling", started: false }, { won: false, night: "bad", started: true },
];
const texts = RIDE.flatMap((m) => [...m.t, ...m.answers.map((x) => x.t), ...m.answers.flatMap((x) => (x.back ? [x.back] : []))]);

describe("the ride to the game", () => {
  it("has thirty messages, each its own, from all five senders", () => {
    expect(RIDE).toHaveLength(30);
    expect(new Set(RIDE.map((m) => m.id)).size).toBe(30);
    for (const f of FROM) expect(RIDE.filter((m) => m.from === f).length, f).toBeGreaterThanOrEqual(5);
    for (const m of RIDE) expect(m.id.startsWith(`ride.${m.from}.`), m.id).toBe(true);
  });

  it("gives every message one or two short texts and two short answers", () => {
    for (const m of RIDE) {
      expect(m.t.length, m.id).toBeGreaterThanOrEqual(1);
      expect(m.t.length, m.id).toBeLessThanOrEqual(2);
      for (const t of m.t) expect(t.length, `${m.id}: ${t}`).toBeLessThanOrEqual(RIDE_MAX.text);
      expect(m.answers.map((x) => x.id)).toEqual(["a", "b"]);
      expect(m.answers[0].t).not.toBe(m.answers[1].t);
      for (const x of m.answers) {
        expect(x.t.length, `${m.id}: ${x.t}`).toBeLessThanOrEqual(RIDE_MAX.answer);
        if (x.back) expect(x.back.length, `${m.id}: ${x.back}`).toBeLessThanOrEqual(RIDE_MAX.back);
      }
    }
  });

  it("never says the same text twice, and leaves nothing empty or with a long dash", () => {
    const said = RIDE.flatMap((m) => [...m.t]);
    expect(new Set(said.map((t) => t.toLowerCase())).size).toBe(said.length);
    for (const t of texts) {
      expect(t.trim(), t).toBe(t);
      expect(t.length).toBeGreaterThan(0);
      expect(/[\u2013\u2014]/.test(t), t).toBe(false);
    }
  });

  it("says nothing about betting, odds or cash, and names no real league or brand", () => {
    const no = /\b(bet|bets|betting|odds|wager|gambl\w*|parlay|cash|money|dollars?|bucks?|paid|pay|jackpot|lottery|casino|NBA|NFL|NCAA|Nike|Adidas|ESPN)\b|\$/i;
    for (const t of texts) expect(no.test(t), t).toBe(false);
  });

  it("moves only how near somebody is, the coach's trust by one step, or followers a little", () => {
    for (const m of RIDE)
      for (const x of m.answers)
        for (const e of x.do ?? []) {
          if ("close" in e) { expect(FROM).toContain(e.close); expect(Math.abs(e.by)).toBeLessThanOrEqual(3); }
          else if ("trust" in e) { expect(m.from).toBe("coach"); expect(Math.abs(e.trust)).toBe(1); }
          else expect(Math.abs(e.followers)).toBeLessThanOrEqual(2);
        }
  });

  it("has a message for every sport, stage and kind of last game", () => {
    for (const sport of ["nba", "nfl"] as const)
      for (const stage of RIDE_STAGES)
        for (const last of LASTS) {
          const now: RideNow = { sport, stage, last, turn: 3 };
          const m = rideFor(now);
          expect(m, `${sport} ${stage} ${JSON.stringify(last)}`).toBeDefined();
          expect(rideFits(m!, now)).toBe(true);
        }
  });

  it("keeps a win's message off a loss, a starter's off the bench, and one sport's off the other", () => {
    for (const m of RIDE) {
      if (m.last === "win") expect(rideFits(m, { sport: m.sport ?? "nba", stage: m.stage?.[0] ?? "hs", last: { won: false, night: m.night ?? "middling", started: m.started ?? true }, turn: 0 })).toBe(false);
      if (m.started === true) expect(rideFits(m, { sport: m.sport ?? "nba", stage: m.stage?.[0] ?? "hs", last: { won: true, night: "middling", started: false }, turn: 0 })).toBe(false);
      if (m.sport) expect(rideFits(m, { sport: m.sport === "nba" ? "nfl" : "nba", stage: m.stage?.[0] ?? "hs", turn: 0 })).toBe(false);
    }
  });

  it("never lets somebody who is gone write, and a cold friend or rival writes only his cold line", () => {
    for (const who of ["friend", "rival"] as const) {
      for (const st of ["gone", "cold"] as RideStanding[])
        for (let turn = 0; turn < 40; turn++) {
          const m = rideFor({ sport: "nba", stage: "college", last: LASTS[turn % LASTS.length], standing: { [who]: st }, turn });
          if (m?.from === who) { expect(st).toBe("cold"); expect(m.id).toBe(`ride.${who}.cold`); }
        }
    }
    expect(rideFor({ sport: "nfl", stage: "pro", standing: { parent: "gone", friend: "gone", rival: "gone", coach: "gone", team: "gone" }, turn: 1 })).toBeUndefined();
  });

  it("shows nothing twice until everything that fits has been shown, and the same ride gives the same message", () => {
    const base = { sport: "nfl" as const, stage: "hs" as const, last: { won: true, night: "middling" as const, started: true } };
    const fits = RIDE.filter((m) => rideFits(m, { ...base, turn: 0 })).length;
    const seen: string[] = [];
    for (let turn = 0; turn < fits; turn++) {
      const m = rideFor({ ...base, seen, turn })!;
      expect(seen).not.toContain(m.id);
      seen.push(m.id);
    }
    expect(seen).toHaveLength(fits);
    expect(rideFor({ ...base, seen, turn: 5 })).toBeDefined();
    expect(rideFor({ ...base, turn: 7 })!.id).toBe(rideFor({ ...base, turn: 7 })!.id);
  });

  it("puts the message about the last game before a plain one", () => {
    const m = rideFor({ sport: "nba", stage: "hs", last: { won: false, night: "bad", started: true }, turn: 0 })!;
    expect(Boolean(m.last || m.night || m.started !== undefined)).toBe(true);
  });
});
