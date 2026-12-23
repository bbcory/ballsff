import { beforeAll, describe, expect, it } from "vitest";
import { ORIGINS as SHARED, type CareerSave } from "../../contract";
import type { Kit } from "../../core";
import { EVENTS } from "./draft";
import { GEAR, GEAR_DEFAULT } from "./gear";
import { kit } from "./kit";
import { stars } from "./league";
import { isReal, NAME_LISTS } from "./people";
import { CONFS, SCHOOLS } from "./schools";
import { momentsOf, simGame, zeroLine } from "./sim";
import type { HoopsWorld } from "./state";
import { begin, readPack, run, stageOf, step, testKit } from "./testkit";
import { DRILLS } from "./week";

let k: Kit;
const pack = readPack();
const W = (s: CareerSave) => s.world as HoopsWorld;
beforeAll(() => {
  k = testKit();
});

describe("schools", () => {
  it("covers Division I with clean data", () => {
    expect(SCHOOLS.length).toBeGreaterThan(340);
    expect(new Set(SCHOOLS.map((s) => s.name)).size).toBe(SCHOOLS.length);
    for (const s of SCHOOLS) {
      expect(s.c).toMatch(/^#[0-9a-f]{6}$/i);
      expect(s.c2).toMatch(/^#[0-9a-f]{6}$/i);
      expect(CONFS[s.conf]).toBeTruthy();
    }
  });
});

describe("lists the screens read", () => {
  it("uses the shared backgrounds", () => {
    expect(kit.origins.map((o) => o.id).sort()).toEqual(SHARED.map((o) => o.id).sort());
  });
  it("has a default for every gear slot, and every default is on its list", () => {
    for (const g of GEAR) {
      const d = GEAR_DEFAULT[g.k];
      expect(d, g.k).toBeTruthy();
      if (g.kind === "pick") expect(g.options!.map((o) => o.id)).toContain(d);
    }
  });
  it("has ten drills", () => expect(DRILLS.length).toBe(10));
  it("names every combine event", () => expect(Object.values(EVENTS).every((e) => e.name && e.note)).toBe(true));
});

describe("sim results", () => {
  const avg = (level: "hs" | "college" | "pro") => {
    let s = begin(k, { seed: 5, now: level === "hs" ? 52 : level === "college" ? 64 : 80, ceil: 90 });
    if (level !== "hs") s = run(k, s, (x) => stageOf(k, x) === "college");
    const todo = () => kit.now(W(s), s.player).todos.find((t) => t.kind === "game")!.id;
    s = run(k, s, (x) => kit.now(W(x), x.player).todos.some((t) => t.kind === "game"));
    const base = kit.ask(W(s), s.player, todo(), "sim");
    const n = 60;
    const t = zeroLine() as Record<string, number>;
    let pts = 0;
    for (let i = 0; i < n; i++) {
      const r = simGame({ ...base, seed: i * 97 + 3 });
      pts += r.score[0] + r.score[1];
      for (const [key, v] of Object.entries(r.stats)) t[key] = (t[key] ?? 0) + v;
      expect(r.stats["min"]!).toBeLessThanOrEqual(level === "hs" ? 45 : 65);
      expect(r.score[0]).not.toBe(r.score[1]);
      expect(r.grade).toBeGreaterThanOrEqual(0);
      expect(r.grade).toBeLessThanOrEqual(99);
      expect(r.stats["fgm"]!).toBeLessThanOrEqual(r.stats["fga"]!);
      expect(r.stats["pts"]).toBe(2 * r.stats["fgm"]! + r.stats["tpm"]! + r.stats["ftm"]!);
    }
    return { team: pts / n / 2, fg: t["fgm"]! / t["fga"]!, tp: t["tpm"]! / Math.max(1, t["tpa"]!) };
  };
  it("high school scores like high school", () => {
    const a = avg("hs");
    expect(a.team).toBeGreaterThan(44);
    expect(a.team).toBeLessThan(72);
  });
  it("college scores like college", () => {
    const a = avg("college");
    expect(a.team).toBeGreaterThan(64);
    expect(a.team).toBeLessThan(84);
    expect(a.fg).toBeGreaterThan(0.34);
    expect(a.fg).toBeLessThan(0.58);
  });
  it("files a triple-double and a bad shooting night", () => {
    expect(momentsOf({ ...zeroLine(), pts: 22, reb: 11, ast: 10 }, true, [80, 70])[0]!.k).toBe("triple");
    expect(momentsOf({ ...zeroLine(), pts: 6, fgm: 2, fga: 15 }, false, [60, 70]).some((m) => m.k === "dud")).toBe(true);
  });
});

describe("careers take place today", () => {
  it("starts in the real league and leaves it exactly as it stands", () => {
    const s = begin(k);
    const w = W(s);
    expect(w.season).toBe(pack.season - 1);
    expect(w.lg.season).toBe(pack.season);
    expect(w.lg.day).toBe(pack.day);
    const real = new Set(pack.prospects.map((p) => p.n));
    const mine = w.lg.players.filter((p) => p.pr);
    expect(mine.length).toBe(pack.prospects.length);
    expect(mine.every((p) => real.has(p.n))).toBe(true);
  });

  it("drafts him in 2027 at the earliest, in the real class, into the real league", { timeout: 120_000 }, () => {
    const names = new Set(pack.prospects.map((p) => p.n));
    const pros = new Set(pack.players.map((p) => p.n));
    let games = 0;
    let s = begin(k, { seed: 3, pos: "C", now: 60, ceil: 90, origin: "bluechip" });
    s = run(k, s, (x) => stageOf(k, x) === "pro", { stay: 1 }, (x) => {
      const w = W(x);
      if (w.stage !== "college" || !w.col) return;
      games++;
      // Nobody real plays high school or college ball in a career.
      expect(w.col.squad.filter((m) => names.has(m.n) || pros.has(m.n)).map((m) => m.n)).toEqual([]);
    });
    expect(games).toBeGreaterThan(20);
    const w = W(s);
    expect(w.season).toBe(2028);
    expect(w.lg.season).toBe(2028);
    const night = kit.draftNight(w)!;
    expect(night.length).toBeGreaterThanOrEqual(58);
    const others = night.filter((d) => !d.me);
    expect(others.filter((d) => names.has(d.name)).length).toBe(others.length);
    // The clubs he joins are the ones in the pack, with their own players still on them.
    const kept = w.lg.players.filter((p) => p.t >= 0 && pros.has(p.n)).length;
    expect(kept).toBeGreaterThan(330);
    expect(kit.history(w).map((l) => l.season)).toEqual([2026, 2027]);
  });

  it("plays made-up stars in college while the class is real", () => {
    const names = new Set(pack.prospects.map((p) => p.n));
    const list = stars(W(begin(k)).lg);
    expect(list.length).toBeGreaterThan(30);
    expect(list.some((x) => names.has(x.n))).toBe(false);
  });
});

describe("the rules every step keeps", () => {
  it("never changes the world it was given, and repeats itself exactly", () => {
    let s = begin(k, { seed: 21 });
    for (let i = 0; i < 14; i++) {
      const before = JSON.stringify(s.world);
      const a = step(k, s);
      const b = step(k, s);
      expect(JSON.stringify(s.world)).toBe(before);
      expect(JSON.stringify(a.world)).toBe(JSON.stringify(b.world));
      s = a;
    }
  });
  it("files one result per game", { timeout: 60_000 }, () => {
    const s = run(k, begin(k, { seed: 8 }), (x) => W(x).stage === "college" && (W(x).col?.gp ?? 0) >= 6);
    const w = W(s);
    const n = s.facts.filter((f) => f.k === "game.win" || f.k === "game.loss").length;
    const sat = w.col!.games.filter((g) => g.res).length - w.col!.gp;
    expect(n - 5 - w.col!.gp).toBeGreaterThanOrEqual(0);
    expect(n - 5 - w.col!.gp).toBeLessThanOrEqual(sat);
  });
  it("says no to something that isn't on the table", () => {
    const s = begin(k);
    const r = kit.act(W(s), s.player, "decide", { option: "declare" });
    expect(r.world).toBe(s.world);
    expect(r.facts).toEqual([]);
  });
  it("never puts a real player or coach in the cast", { timeout: 120_000 }, () => {
    const real = new Set([...pack.players, ...pack.prospects, ...pack.coaches].map((p) => p.n));
    const bad: string[] = [];
    run(k, begin(k, { seed: 14, now: 62, ceil: 90 }), (x) => stageOf(k, x) === "pro" && (x.world as HoopsWorld).pro!.ph === "season", { stay: 1 }, (x) => {
      for (const p of kit.people(W(x))) if (real.has(p.name)) bad.push(`${p.role} ${p.name}`);
    });
    expect(bad).toEqual([]);
  });
  it("can't make up a name that belongs to a real player or coach", () => {
    const real = new Set([...pack.players, ...pack.prospects, ...pack.coaches].map((p) => p.n));
    const hits = NAME_LISTS.FIRST.flatMap((a) => NAME_LISTS.LAST.map((b) => `${a} ${b}`)).filter((n) => real.has(n) && !isReal(n));
    expect(hits).toEqual([]);
  });
});

describe("a whole career", () => {
  it("gets from high school to retirement", { timeout: 240_000 }, () => {
    let big = 0;
    const s = run(k, begin(k, { seed: 9, pos: "PG", now: 60, ceil: 86 }), (x) => stageOf(k, x) === "retired", { stay: 1, skip: true }, (x) => {
      big = Math.max(big, JSON.stringify(x.world).length);
    });
    const h = kit.history(W(s));
    const years = h.map((l) => l.season);
    expect(years[0]).toBe(2026);
    // One line a year, in order, with no year moved or missing.
    expect(years).toEqual(years.map((_, i) => 2026 + i));
    expect(h.filter((l) => l.stage === "pro").length).toBeGreaterThan(3);
    expect(s.facts.some((f) => f.k === "retire")).toBe(true);
    expect(s.facts.some((f) => f.k === "hof")).toBe(true);
    expect(big).toBeLessThan(1_500_000);
    for (const l of h) {
      expect(l.gp).toBeLessThanOrEqual(82);
      if (l.gp) expect((l.stats["pts"] ?? 0) / l.gp).toBeLessThan(45);
    }
  });
});
