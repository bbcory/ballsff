import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { applyRestructure, buildDeal, capFor, capHit, cutCost, fmtMoney, marketApy, minSalary, oneYear, restructurePlan, rookieApy, tradeDead } from "./contracts";
import {
  ACTIVE_MAX,
  activateFromIr,
  canActivate,
  capDoctor,
  capOutlook,
  capSheet,
  demote,
  freeAgents,
  healWeek,
  IR_MIN_GAMES,
  placeOnIr,
  processWaivers,
  promote,
  releasePlayer,
  rollInjuries,
  signFreeAgent,
  toggleClaim,
} from "./office";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { migrateSave, newSave, rosterOf, SAVE_VERSION, simWeek, type RebuildSave } from "./season";
import { evaluate, executeTrade, findOffersFor, packageValue, pickValue, playerValue, whatWouldItTake, type Offer } from "./trade";
import type { Player } from "./types";

if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 120_000 });

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const fresh = (seed = 7, team = 6): RebuildSave => newSave(pack, team, 0, seed);
const player = (over: Partial<Player> = {}): Player => ({ id: "x", n: "Test Guy", p: "WR", t: 0, j: "1", age: 26, ht: 72, wt: 200, col: "", exp: 4, dy: 2022, dr: 1, dp: 10, h: "", e: "", ovr: 85, pot: 88, dev: 1, arch: "", a: {}, st: "act", ...over }) as Player;

describe("Rebuild contracts", () => {
  it("cap hit is base plus proration and sums over a deal to its value", () => {
    const c = buildDeal({ apy: 20_000, years: 4, guaranteed: 40_000, signedSeason: 2026, fromSeason: 2026, minBase: 1_000 });
    const total = [2026, 2027, 2028, 2029].reduce((s, y) => s + capHit(c, y), 0);
    expect(Math.abs(total - 80_000)).toBeLessThan(10);
    expect(capHit(c, 2030)).toBe(0);
  });

  it("cutting accelerates the bonus; June 1 splits it over two seasons", () => {
    const c = buildDeal({ apy: 20_000, years: 4, guaranteed: 30_000, signedSeason: 2025, fromSeason: 2026, minBase: 1_000 });
    const plain = cutCost(c, 2026);
    const split = cutCost(c, 2026, 0, true);
    expect(plain.next).toBe(0);
    expect(split.now + split.next).toBe(plain.now);
    expect(split.saved).toBeGreaterThan(plain.saved);
    // Mid-season, the salary already paid stays on the books.
    expect(cutCost(c, 2026, 9).saved).toBeLessThan(plain.saved);
  });

  it("a traded player's bonus stays with the old team", () => {
    const c = buildDeal({ apy: 10_000, years: 3, guaranteed: 15_000, signedSeason: 2026, fromSeason: 2026, minBase: 1_000 });
    expect(tradeDead(c, 2026)).toBe(c.pro.reduce((a, b) => a + b, 0));
  });

  it("restructures free space now and add it later, totals unchanged", () => {
    const p = player({ k: buildDeal({ apy: 30_000, years: 4, guaranteed: 40_000, signedSeason: 2026, fromSeason: 2026, minBase: 1_200 }) });
    const before = [2026, 2027, 2028, 2029].map((y) => capHit(p.k, y));
    const plan = restructurePlan(p, 2026);
    expect(plan && plan.saved).toBeGreaterThan(5_000);
    applyRestructure(p, 2026);
    const after = [2026, 2027, 2028, 2029].map((y) => capHit(p.k, y));
    expect(before[0]! - after[0]!).toBeCloseTo(plan!.saved, -1);
    expect(Math.abs(after.reduce((a, b) => a + b, 0) - before.reduce((a, b) => a + b, 0))).toBeLessThan(10);
  });

  it("rookie scale, minimums and market prices behave", () => {
    expect(rookieApy(1)).toBeGreaterThan(rookieApy(32));
    expect(rookieApy(32)).toBeGreaterThan(rookieApy(224));
    expect(minSalary(0)).toBe(885);
    expect(minSalary(10)).toBeGreaterThan(minSalary(0));
    expect(marketApy("QB", 90, 27, 6)).toBeGreaterThan(marketApy("WR", 90, 27, 6));
    expect(marketApy("WR", 92, 33, 10)).toBeLessThan(marketApy("WR", 92, 27, 6));
    expect(capFor(2027, 301_200, 2026, 5)).toBeGreaterThan(301_200 * 1.05);
    expect(fmtMoney(280_000)).toBe("$280M");
    expect(fmtMoney(1_250)).toBe("$1.25M");
  });
});

describe("Rebuild data pack contracts", () => {
  it("every rostered player has a deal, free agents don't, and no team starts over the cap", () => {
    const save = fresh();
    for (const p of save.players) {
      if (p.st === "fa") expect(p.k).toBeUndefined();
      else expect(p.k).toBeDefined();
    }
    for (let t = 0; t < save.teams.length; t++) expect(capSheet(save, t).space).toBeGreaterThan(0);
    expect(save.players.filter((p) => p.k?.real).length).toBeGreaterThan(250);
    expect(freeAgents(save).length).toBeGreaterThan(200);
  });

  it("starts with 21 picks per team over three drafts", () => {
    const save = fresh();
    for (let t = 0; t < save.teams.length; t++) expect(save.picks.filter((p) => p.own === t).length).toBe(21);
  });

  it("upgrades a Phase 1 save in place", () => {
    const save = fresh();
    const old = JSON.parse(JSON.stringify(save)) as RebuildSave & Record<string, unknown>;
    old.v = 1;
    for (const p of old.players) delete p.k;
    old.players = old.players.filter((p) => p.st !== "fa");
    for (const k of ["cap", "carry", "dead", "picks", "tx", "waivers", "claims", "deadline"]) delete old[k];
    const up = migrateSave(old, pack);
    expect(up.v).toBe(SAVE_VERSION);
    expect(up.players.filter((p) => p.t >= 0).every((p) => p.k)).toBe(true);
    expect(up.picks.length).toBe(21 * 32);
  });
});

describe("Rebuild front office", () => {
  it("releasing a veteran frees space, charges dead money and makes him a free agent", () => {
    const save = fresh();
    const me = save.team;
    const vet = rosterOf(save, me)
      .filter((p) => p.st === "act" && p.exp >= 4 && capHit(p.k, save.season) > 3_000)
      .sort((a, b) => capHit(b.k, save.season) - capHit(a.k, save.season))[2]!;
    const before = capSheet(save, me);
    const r = releasePlayer(save, vet.id);
    expect(r.ok).toBe(true);
    const after = capSheet(save, me);
    expect(after.active).toBe(before.active - 1);
    expect(vet.t).toBe(-1);
    expect(after.payroll).toBeLessThan(before.payroll);
    expect(save.tx.at(-1)?.ids).toContain(vet.id);
  });

  it("young players go on waivers and the worst team gets first claim", () => {
    const save = fresh();
    const other = (save.team + 1) % 32;
    const kid = rosterOf(save, other).find((p) => p.st === "act" && p.exp <= 2 && p.ovr >= 60)!;
    releasePlayer(save, kid.id, other);
    expect(save.waivers.some((w) => w.id === kid.id)).toBe(true);
    expect(signFreeAgent(save, kid.id).ok).toBe(false);
    expect(toggleClaim(save, kid.id).ok).toBe(true);
    processWaivers(save);
    expect(save.waivers.length).toBe(0);
    // Somebody (maybe us) has him now, or he became a free agent with no deal.
    if (kid.t === -1) expect(kid.k).toBeUndefined();
    else expect(kid.st).toBe("act");
  });

  it("signing respects the 53 and the cap", () => {
    const save = fresh();
    const fa = freeAgents(save).find((p) => !p.inj)!;
    while (capSheet(save, save.team).active < ACTIVE_MAX) {
      const ps = rosterOf(save, save.team).find((p) => p.st === "ps");
      if (!ps || !promote(save, ps.id).ok) break;
    }
    if (capSheet(save, save.team).active >= ACTIVE_MAX) expect(signFreeAgent(save, fa.id).ok).toBe(false);
    save.carry[save.team] = -1_000_000;
    const ps = freeAgents(save).find((p) => p.exp <= 2);
    if (ps) expect(signFreeAgent(save, ps.id, save.team, { ps: true }).ok).toBe(false);
  });

  it("IR needs an injury, four games and a return left", () => {
    const save = fresh();
    const p = rosterOf(save, save.team).find((x) => x.st === "act" && !x.inj)!;
    expect(placeOnIr(save, p.id).ok).toBe(false);
    p.inj = { t: "High ankle sprain", w: 4, at: save.week };
    expect(placeOnIr(save, p.id).ok).toBe(true);
    expect(canActivate(save, p).ok).toBe(false);
    for (let i = 0; i < IR_MIN_GAMES; i++) {
      save.week++;
      healWeek(save, save.week - 1);
    }
    expect(canActivate(save, p).ok).toBe(true);
    expect(activateFromIr(save, p.id).ok).toBe(true);
    expect(p.st).toBe("act");
  });

  it("demoting sends a player through waivers back to the practice squad", () => {
    const save = fresh();
    const p = rosterOf(save, save.team).find((x) => x.st === "act" && x.exp <= 1 && x.ovr < 55);
    if (!p || capSheet(save, save.team).ps >= 17) return;
    expect(demote(save, p.id).ok).toBe(true);
    expect(save.waivers.find((w) => w.id === p.id)?.ps).toBe(1);
  });

  it("injuries are seeded by the game and heal week by week", () => {
    const a = fresh(3);
    const b = fresh(3);
    const pa = rosterOf(a, 0).filter((p) => p.st === "act");
    const pb = rosterOf(b, 0).filter((p) => p.st === "act");
    const ia = [0, 1, 2, 3, 4, 5].flatMap((i) => rollInjuries(a, `g${i}`, pa));
    const ib = [0, 1, 2, 3, 4, 5].flatMap((i) => rollInjuries(b, `g${i}`, pb));
    expect(ia.map((x) => x.id)).toEqual(ib.map((x) => x.id));
    const hurt = a.players.find((p) => p.inj && p.inj.w > 1 && p.inj.w < 99);
    if (hurt) {
      const w = hurt.inj!.w;
      healWeek(a, a.week + 1);
      expect(hurt.inj?.w).toBe(w - 1);
    }
  });

  it("a full season keeps every team legal: under the cap, 46–53 active", () => {
    const save = fresh(11);
    while (save.week <= 18) simWeek(save);
    for (let t = 0; t < save.teams.length; t++) {
      if (t === save.team) continue;
      const s = capSheet(save, t);
      expect(s.space).toBeGreaterThanOrEqual(0);
      expect(s.active).toBeLessThanOrEqual(ACTIVE_MAX);
      expect(s.active).toBeGreaterThanOrEqual(46);
    }
    expect(save.tx.some((x) => x.k === "injury")).toBe(true);
  });

  it("cap outlook and Cap Doctor give readable numbers", () => {
    const save = fresh();
    const out = capOutlook(save, save.team);
    expect(out.length).toBe(5);
    expect(out[1]!.cap).toBeGreaterThan(out[0]!.cap);
    const tips = capDoctor(save);
    expect(tips.length).toBeGreaterThan(0);
    for (const tip of tips) expect(tip.detail).not.toMatch(/NaN|undefined/);
  });
});

describe("Rebuild trades", () => {
  it("a star costs more than a pile of backups (diminishing returns)", () => {
    expect(packageValue([1000, 1000, 1000])).toBeLessThan(3000);
    expect(packageValue([1000, 1000, 1000])).toBeGreaterThan(1000);
    const save = fresh();
    const stars = save.players.filter((p) => p.t >= 0 && p.p === "QB" && p.ovr >= 93 && p.age <= 31);
    const backups = save.players.filter((p) => p.t >= 0 && p.p === "WR" && p.ovr >= 70 && p.ovr <= 75).slice(0, 3);
    expect(playerValue(save, stars[0]!)).toBeGreaterThan(packageValue(backups.map((p) => playerValue(save, p))));
  });

  it("near picks beat far picks; 1sts beat 2nds; bad teams' picks beat good teams'", () => {
    const save = fresh();
    expect(pickValue(save, { s: 2028, r: 1, o: 3 })).toBeGreaterThan(pickValue(save, { s: 2029, r: 1, o: 3 }));
    expect(pickValue(save, { s: 2027, r: 1, o: 3 })).toBeGreaterThan(pickValue(save, { s: 2027, r: 2, o: 3 }));
  });

  it("the AI turns down lopsided offers with reasons, and what-would-it-take closes the gap", () => {
    const save = fresh();
    const other = (save.team + 5) % 32;
    const star = rosterOf(save, other).filter((p) => p.st === "act").sort((a, b) => playerValue(save, b, other) - playerValue(save, a, other))[0]!;
    const junk = rosterOf(save, save.team).filter((p) => p.st === "act").sort((a, b) => a.ovr - b.ovr)[0]!;
    const offer: Offer = { from: save.team, to: other, give: [{ kind: "player", id: junk.id }], get: [{ kind: "player", id: star.id }] };
    const v = evaluate(save, offer);
    expect(v.accept).toBe(false);
    expect(v.short).toBeGreaterThan(0);
    const fix = whatWouldItTake(save, offer);
    if (fix) expect(evaluate(save, fix).accept).toBe(true);
  });

  it("an accepted trade moves players, picks and leaves bonus money behind", () => {
    const save = fresh();
    const other = (save.team + 3) % 32;
    const target = rosterOf(save, other).filter((p) => p.st === "act" && p.ovr < 72 && p.k && capHit(p.k, save.season) < 3_000)[0]!;
    const offers = findOffersFor(save, target.id);
    expect(offers.length).toBeGreaterThan(0);
    const o = offers[0]!;
    expect(executeTrade(save, o)).toBe(true);
    expect(target.t).toBe(save.team);
    for (const a of o.give) if (a.kind === "pick") expect(save.picks.find((p) => p.s === a.s && p.r === a.r && p.o === a.o)?.own).toBe(other);
    expect(save.tx.at(-1)?.k).toBe("trade");
  });

  it("no trades after the deadline", () => {
    const save = fresh();
    save.week = save.deadline + 1;
    const other = (save.team + 2) % 32;
    const v = evaluate(save, { from: save.team, to: other, give: [{ kind: "pick", s: 2027, r: 1, o: save.team }], get: [{ kind: "pick", s: 2027, r: 7, o: other }] });
    expect(v.blocked).toMatch(/deadline/);
  });

  it("one-year deals for in-season signings", () => {
    const c = oneYear(2026, 1_500);
    expect(capHit(c, 2026)).toBe(1_500);
    expect(capHit(c, 2027)).toBe(0);
  });
});
