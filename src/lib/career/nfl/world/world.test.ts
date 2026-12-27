import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CareerPlayer, Step } from "../../contract";
import { collegeSchedule, playoffField, schoolStrengths, top25 } from "./league";
import { combineGrade, combineNumbers, combineZ, draftGrade, gradeParts, pickFromGrade } from "./draft";
import { FOOTBALL_GEAR } from "./gear";
import { SCHOOLS, confAt, schoolsIn } from "./schools";
import type { NflWorld } from "./state";
import { testPlayer } from "./testkit";
import { footballWorld as W, setPack } from "./world";

/** Plays the world forward with the simplest choices, like a person tapping the first option. */
function drive(w: NflWorld, p: CareerPlayer, until: (w: NflWorld) => boolean, pick: (id: string, opts: string[]) => string | undefined = (_id, o) => o[0], max = 400) {
  const facts: Step<NflWorld>["facts"] = [];
  for (let i = 0; i < max && !until(w); i++) {
    const t = W.now(w, p).todos[0];
    if (!t) break;
    let s: Step<NflWorld>;
    if (t.kind === "game") s = W.played(w, p, t.id, W.sim(W.ask(w, p, t.id, "sim")));
    else {
      const option = pick(t.id, (t.options ?? []).filter((o) => !o.locked).map((o) => o.id));
      s = W.act(w, p, t.id, option ? { option } : {});
    }
    facts.push(...s.facts);
    w = s.world;
    if (s.player?.age) p = { ...p, age: s.player.age };
  }
  return { w, p, facts };
}

const fresh = (ovr = 58, origin = "bluechip") => {
  const p = { ...testPlayer("WR", ovr, { seed: 5, ceil: 30 }), origin };
  return { p, w: W.create({ player: p, seed: 42, year: 2023 }) };
};

describe("football world: high school", () => {
  it("five games, stars that move, offers, a top three and signing day, then college", () => {
    const { p, w } = fresh();
    expect(W.now(w, p).stage).toBe("hs");
    expect(W.now(w, p).season).toBe(2023);
    const r = drive(w, p, (x) => x.stage !== "hs");
    expect(r.w.stage).toBe("college");
    expect(r.w.hs?.run.games.every((g) => g.res)).toBe(true);
    expect(r.w.hs?.run.games).toHaveLength(5);
    expect(r.w.hs?.offers.length).toBeGreaterThan(0);
    expect(r.w.hs?.starsLine.length).toBe(6);
    expect(r.facts.some((f) => f.k === "commit")).toBe(true);
    expect(r.w.col?.run.year).toBe(2024);
    expect(r.p.age).toBe(18);
  });

  it("the top three is named on one page: three picks and one button, each done as if picked alone", () => {
    const { p, w } = fresh();
    const r = drive(w, p, (x) => W.now(x, p).todos[0]?.id === "hs:top3");
    const t = W.now(r.w, r.p).todos[0]!;
    const n = Math.min(3, r.w.hs!.offers.length);
    expect(n).toBeGreaterThan(1);
    expect(t.many).toEqual({ n, go: "These are my three" });
    const mine = t.options!.slice(0, n).map((o) => o.id);
    let x = r.w;
    for (const option of mine) x = W.act(x, r.p, "hs:top3", { option }).world;
    expect(x.hs!.top3).toEqual(mine);
    expect(W.now(x, r.p).todos[0]!.id).toBe("hs:sign");
  });
  it("a blue-chip kid draws better offers than a small-town unknown", () => {
    const a = drive(fresh(58, "bluechip").w, fresh(58, "bluechip").p, (x) => !!x.hs?.top3?.length);
    const b = drive(fresh(58, "smalltown").w, fresh(58, "smalltown").p, (x) => !!x.hs?.top3?.length);
    const best = (w: NflWorld) => Math.max(...(w.hs?.offers ?? []).map((ab) => SCHOOLS.find((s) => s.ab === ab)?.p ?? 0));
    expect(best(a.w)).toBeGreaterThan(best(b.w));
  });

  it("is pure: acting doesn't change the world it was handed, and the same act gives the same world", () => {
    const { p, w } = fresh();
    const before = JSON.stringify(w);
    const t = W.now(w, p).todos[0];
    const s1 = W.act(w, p, t?.id ?? "", { option: "film" });
    const s2 = W.act(w, p, t?.id ?? "", { option: "film" });
    expect(JSON.stringify(w)).toBe(before);
    expect(JSON.stringify(s1.world)).toBe(JSON.stringify(s2.world));
  });
});

describe("football world: the college season", () => {
  it("every school plays at most once a week, about twelve games, mostly in conference", () => {
    for (const year of [2024, 2026]) {
      const sched = collegeSchedule(7, year);
      expect(sched).toHaveLength(12);
      const games: Record<string, number> = {};
      for (const week of sched) {
        const seen = new Set<string>();
        for (const [h, a] of week) {
          expect(seen.has(h) || seen.has(a)).toBe(false);
          seen.add(h);
          seen.add(a);
          games[h] = (games[h] ?? 0) + 1;
          games[a] = (games[a] ?? 0) + 1;
        }
      }
      const counts = Object.values(games);
      expect(Math.min(...counts)).toBeGreaterThanOrEqual(9);
      expect(Math.max(...counts)).toBeLessThanOrEqual(12);
    }
  });

  it("conferences move with the year: Boise State is Mountain West in 2025, Pac-12 in 2026", () => {
    expect(confAt("BOIS", 2025)).toBe("mw");
    expect(confAt("BOIS", 2026)).toBe("p12");
    expect(confAt("SAC", 2025)).toBeNull();
    expect(schoolsIn(2024).length).toBeLessThan(schoolsIn(2026).length);
  });

  it("a playoff field of twelve, a top 25, a full year with awards and the offseason choice", () => {
    const { p, w } = fresh(64);
    let r = drive(w, p, (x) => x.stage === "college");
    r = drive(r.w, r.p, (x) => x.col?.phase === "offseason");
    const col = r.w.col;
    expect(col?.phase).toBe("offseason");
    expect(col?.field).toHaveLength(12);
    expect(new Set(col?.field).size).toBe(12);
    expect(top25(col?.table ?? {}, col?.strength ?? {}, 2024)).toHaveLength(25);
    expect(r.w.hist.map((h) => h.stage)).toEqual(["hs", "college"]);
    const next = W.now(r.w, r.p).todos[0];
    expect(next?.id).toBe("c:next");
    // Football: no declaring after one year.
    expect(next?.options?.find((o) => o.id === "declare")?.locked).toBeTruthy();
  });

  it("the field takes conference champions", () => {
    const str = schoolStrengths(1, 2026);
    const table = Object.fromEntries(SCHOOLS.map((s, i) => [s.ab, { w: 12 - (i % 12), l: i % 12, cw: 0, cl: 0, pf: 300, pa: 200, sos: 700 }]));
    const field = playoffField(["UNLV", "TOL", "JMU", "LIB", "TLSA"], table, str, 2026);
    expect(field).toHaveLength(12);
    expect(["UNLV", "TOL", "JMU", "LIB", "TLSA"].filter((c) => field.includes(c)).length).toBe(5);
  });
});

describe("football world: draft grade and combine", () => {
  it("combine numbers sit inside real ranges and grade them", () => {
    const p = testPlayer("CB", 74, { seed: 2 });
    p.now = { ...p.now, spd: 92, acc: 90, agi: 90, str: 60 };
    const nums = combineNumbers(p, 9);
    expect(nums.forty).toBeGreaterThan(4.2);
    expect(nums.forty).toBeLessThan(4.6);
    expect(nums.vert).toBeGreaterThan(30);
    expect(nums.vert).toBeLessThan(44);
    expect(combineGrade(combineZ("CB", nums)).score).toBeGreaterThan(50);
    const slow = { ...p, now: { ...p.now, spd: 70, acc: 66, agi: 64 } };
    expect(combineGrade(combineZ("CB", combineNumbers(slow, 9))).letter).toMatch(/[DF]/);
  });

  it("a better prospect grades higher and goes earlier", () => {
    const w = fresh().w;
    const lo = draftGrade(gradeParts(w, testPlayer("EDGE", 62, { age: 21 }), 0));
    const hi = draftGrade(gradeParts(w, testPlayer("EDGE", 78, { age: 21 }), 0));
    expect(hi).toBeGreaterThan(lo);
    expect(pickFromGrade(95)).toBe(1);
    expect(pickFromGrade(40)).toBeNull();
    for (let g = 47; g < 95; g++) expect(pickFromGrade(g + 1) ?? 999).toBeLessThanOrEqual(pickFromGrade(g) ?? 999);
  });
});

describe("football world: gear", () => {
  it("every slot key is unique, every pick slot has unique options", () => {
    const keys = FOOTBALL_GEAR.map((g) => g.k);
    expect(new Set(keys).size).toBe(keys.length);
    for (const g of FOOTBALL_GEAR) {
      if (g.kind === "pick") {
        expect(g.options?.length).toBeGreaterThan(1);
        expect(new Set(g.options?.map((o) => o.id)).size).toBe(g.options?.length);
      }
    }
    for (const k of ["helmet", "mask", "visor", "mouth", "neck", "eyeBlack", "towel", "warmer", "gloves", "sleeveL", "bicepL", "wristL", "elbowL", "spats", "backPlate", "fit", "pants", "legSleeveL", "socks", "cleats"]) expect(keys).toContain(k);
  });
});

describe("football world: the draft and the pro league (today's real league)", () => {
  it(
    "a career started in 2023 is drafted in 2027 into the real league, from its real class, and plays its first week",
    () => {
      setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
      const { p, w } = fresh(66);
      // Three college years, then declare.
      const r = drive(w, p, (x) => x.stage === "pro", (id, o) => (id === "c:next" ? (o.includes("declare") ? "declare" : "stay") : o[0]), 1200);
      expect(r.w.stage).toBe("pro");
      const league = r.w.pro?.league;
      expect(league?.season).toBe(2027);
      expect(W.now(r.w, r.p).season).toBe(2027);
      expect(r.w.night?.length).toBeGreaterThan(200);
      // The real 2027 class is in it.
      const real = league?.players.filter((x) => x.dy === 2027 && x.dp > 0).length ?? 0;
      expect(real).toBeGreaterThan(200);
      const me = league?.players.find((x) => x.id.startsWith("me-"));
      expect(me).toBeTruthy();
      const draftFact = r.facts.find((f) => f.k === "draft.pick" || f.k === "draft.undrafted");
      expect(draftFact).toBeTruthy();
      // One pro week.
      const t = W.now(r.w, r.p).todos;
      expect(t.length).toBeGreaterThan(0);
      const after = drive(r.w, r.p, (x) => (x.pro?.league.week ?? 1) > (league?.week ?? 1), undefined, 10);
      expect(after.w.pro?.league.week).toBeGreaterThan(league?.week ?? 1);
      expect(JSON.stringify(after.w).length).toBeLessThan(3_200_000);
    },
    240_000,
  );
});

describe("football world: recruiting and draft realism", () => {
  it("offers grow with stars and stay in real ranges (a two-star a handful, a five-star around twenty)", async () => {
    const { interestOf, OFFER_AT } = await import("./hs");
    const median = (stars: number) => {
      const c = Array.from({ length: 15 }, (_, seed) => schoolsIn(2024).filter((s) => interestOf(seed + 1, s.ab, "WR", 2023, stars, 6) >= OFFER_AT).length).sort((a, b) => a - b);
      return c[7] ?? 0;
    };
    const two = median(2);
    const three = median(3);
    const five = median(5);
    expect(two).toBeGreaterThanOrEqual(2);
    expect(two).toBeLessThanOrEqual(14);
    expect(three).toBeGreaterThan(two);
    expect(five).toBeGreaterThanOrEqual(three);
    expect(five).toBeLessThanOrEqual(35);
  });

  it("scouts can't grade a ceiling he hasn't shown: a prospect is never seen more than about eighteen above what he is", async () => {
    const { asProspect, gradeParts } = await import("./draft");
    const w = fresh().w;
    const p = testPlayer("RB", 62, { age: 21, ceil: 35 });
    const none = asProspect(p, { ...gradeParts(w, p, 0), prod: 0 }, 2027, 50);
    const lots = asProspect(p, { ...gradeParts(w, p, 0), prod: 90 }, 2027, 50);
    expect(none.pot - none.ovr).toBeLessThanOrEqual(18);
    expect(lots.pot - lots.ovr).toBeLessThanOrEqual(18);
    expect(lots.pot).toBeGreaterThan(none.pot);
  });
});
