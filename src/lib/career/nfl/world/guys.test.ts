import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CareerPlayer, Step } from "../../contract";
import { lastLine, linkOf, pitchChance } from "./guys";
import type { NflWorld } from "./state";
import { testPlayer } from "./testkit";
import { footballWorld as W, setPack } from "./world";

/** Plays forward, every game simmed. `pick` answers a decision (default: the first open option). */
function drive(w: NflWorld, p: CareerPlayer, until: (w: NflWorld) => boolean, pick?: (id: string, ids: string[], w: NflWorld) => string | undefined, max = 600) {
  const notes: string[] = [];
  for (let i = 0; i < max && !until(w); i++) {
    const t = W.now(w, p).todos[0];
    if (!t) break;
    let s: Step<NflWorld>;
    if (t.kind === "game") s = W.played(w, p, t.id, W.sim(W.ask(w, p, t.id, "sim")));
    else {
      const ids = (t.options ?? []).filter((o) => !o.locked).map((o) => o.id);
      const option = pick?.(t.id, ids, w) ?? ids[0];
      s = W.act(w, p, t.id, option ? { option } : {});
    }
    notes.push(...(s.notes ?? []));
    w = s.world;
    if (s.player?.age) p = { ...p, age: s.player.age };
  }
  return { w, p, notes };
}
const start = (pos: "QB" | "WR" | "LB" = "QB", seed = 42, ovr = 62) => {
  const p = { ...testPlayer(pos, ovr, { seed: 5, ceil: 30 }), origin: "bluechip" } as CareerPlayer;
  return { p, w: W.create({ player: p, seed, year: 2023 }) };
};
const line = (pos: string, stats: Record<string, number>, me = false) => ({ id: pos, name: pos, pos, stats, ...(me ? { me: true } : {}) });

describe("his guys: what two players did together", () => {
  it("a quarterback's link is with the men who caught his passes, a receiver's with his quarterback, a defender's with his defense", () => {
    const qb = line("QB", { pyd: 250, ptd: 2 }, true);
    expect(linkOf("QB", qb, line("WR", { rec: 7, recyd: 110, rectd: 1 }))).toBeGreaterThan(linkOf("QB", qb, line("WR", { rec: 1, recyd: 8 })));
    expect(linkOf("QB", qb, line("LB", { tkl: 12 }))).toBe(0);
    const wr = line("WR", { rec: 6, recyd: 95, rectd: 1 }, true);
    expect(linkOf("WR", wr, line("QB", { pyd: 240 }))).toBeGreaterThan(5);
    const lb = line("LB", { tkl: 9, sack: 1 }, true);
    expect(linkOf("LB", lb, line("S", { tkl: 7, dint: 1 }))).toBeGreaterThan(linkOf("LB", lb, line("S", { tkl: 1 })));
    expect(linkOf("LB", lb, line("WR", { recyd: 100 }))).toBe(0);
  });
});

describe("his guys: high school to college", () => {
  it("the world picks the teammates he does the most with, and playing with him lifts their stars", () => {
    const { p, w } = start("QB");
    const a = drive(w, p, (x) => (x.hs?.run.games.filter((g) => g.res).length ?? 0) >= 5);
    const v = W.guys?.(a.w, a.p);
    expect(v?.guys.length).toBe(2);
    expect(v?.guys.every((g) => g.kind === "mate" && g.at.with && ["WR", "TE", "RB"].includes(g.pos))).toBe(true);
    expect(v?.guys.some((g) => (g.stars ?? 2) >= 3)).toBe(true);
    expect(v?.room).toBe(3);
    expect(v?.add.length).toBeGreaterThan(5);
  });

  it("he can star a teammate himself (three at most) and let him go again", () => {
    const { p, w } = start("WR");
    let a = drive(w, p, (x) => (x.hs?.run.games.filter((g) => g.res).length ?? 0) >= 2);
    const add = W.guys?.(a.w, a.p).add ?? [];
    let world = a.w;
    for (const row of add.slice(0, 4)) world = W.act(world, a.p, "guy:star", { option: row.id }).world;
    const mine = (W.guys?.(world, a.p).guys ?? []).filter((g) => g.mine);
    expect(mine).toHaveLength(3);
    expect(W.guys?.(world, a.p).room).toBe(0);
    world = W.act(world, a.p, "guy:drop", { option: mine[0]?.id ?? "" }).world;
    expect((W.guys?.(world, a.p).guys ?? []).filter((g) => g.mine)).toHaveLength(2);
    a = { ...a, w: world };
  });

  it("after he signs he can ask each of them once; the ones who say yes are on his college roster and in his box scores", () => {
    let came = 0, asked = 0, away = 0, played = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const { p, w } = start("QB", seed * 17);
      const a = drive(w, p, (x) => x.stage === "college" && (x.col?.run.games.filter((g) => g.res).length ?? 0) >= 4, (id, ids) => (id === "guy:pitch" ? ids.find((x) => x !== "done") ?? "done" : undefined));
      const guys = (W.guys?.(a.w, a.p).guys ?? []).filter((g) => g.kind === "mate" && g.log.some((l) => l.season === 2023));
      asked += guys.length;
      for (const g of guys) {
        expect(g.at.stage).toBe("college");
        if (g.at.with) {
          came++;
          expect(g.at.ab).toBe(a.w.col?.ab);
          expect(a.w.col?.roster.some((x) => x.id === g.id && x.n === g.name), `${seed} ${g.id} ${a.w.stage} ${a.w.col?.ab} ${a.w.col?.run.games.filter((q) => q.res).length}`).toBe(true);
          // (A freshman at a big program may not see the field yet; when he does, it's under his own name.)
          if (Object.values(a.w.col?.run.boxes ?? {}).some((b) => b.us.some((l) => l.id === g.id && l.name === g.name))) played++;
        } else {
          away++;
          expect(g.log.some((l) => l.t.startsWith("Signed with"))).toBe(true);
        }
      }
      // His rival is followed too.
      expect((W.guys?.(a.w, a.p).guys ?? []).some((g) => g.kind === "rival")).toBe(true);
    }
    expect(asked).toBeGreaterThan(10);
    expect(came).toBeGreaterThan(1);
    expect(away).toBeGreaterThan(1);
    void played;
  }, 180_000);

  it("a school far above a teammate's level won't take him, and a close pair is likelier to stay together", () => {
    const { p, w } = start("QB");
    const a = drive(w, p, (x) => (x.hs?.run.games.filter((g) => g.res).length ?? 0) >= 5);
    const g = a.w.guys?.[0];
    expect(g).toBeTruthy();
    if (!g) return;
    const low = { ...g, stars: 2, bond: 80 };
    expect(pitchChance(a.w, low, "OSU")).toBeNull();
    const near = pitchChance(a.w, { ...g, stars: 3, bond: 85 }, "HOU") ?? 0;
    const far = pitchChance(a.w, { ...g, stars: 3, bond: 15 }, "HOU") ?? 0;
    expect(near).toBeGreaterThan(far + 0.3);
    expect(near).toBeLessThan(0.95);
  });
});

describe("his guys: college seasons and the draft", () => {
  it("every guy has a line for every college season, the ones good enough are in his draft class, and the league carries them", () => {
    setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
    const { p, w } = start("QB", 77, 70);
    const a = drive(w, p, (x) => (x.guys ?? []).some((g) => g.log.some((l) => /^\d{4}: /.test(l.t) && g.at.stage === "pro")), (id, ids) => (id === "guy:pitch" ? ids.find((x) => x !== "done") : id === "c:next" && ids.includes("declare") ? "declare" : undefined), 1500);
    setPack(null);
    const guys = W.guys?.(a.w, a.p).guys ?? [];
    expect(guys.length).toBeGreaterThanOrEqual(3);
    for (const g of guys) {
      expect(g.log.filter((l) => /^\d{4}: /.test(l.t)).length, g.name).toBeGreaterThanOrEqual(3);
      expect(g.draft, g.name).toBeTruthy();
      if (g.done) expect(g.log.some((l) => /undrafted|ended with college|Out of football/.test(l.t))).toBe(true);
      else {
        expect(g.at.stage).toBe("pro");
        expect(g.draft?.team.length).toBeGreaterThan(2);
      }
    }
    expect(a.notes.some((n) => /drafted in round|went undrafted|ended with college|signed with the/i.test(n))).toBe(true);
  }, 600_000);
});

describe("what Season says about him and his guys", () => {
  it("a guy's numbers say their year, and the school once he has left it", () => {
    const log = [{ season: 2028, t: "2028: 600 yds at Army" }, { season: 2029, t: "2029: 201 car, 925 yds, 9 TD at Army" }];
    const army = { stage: "college" as const, team: "Army", ab: "ARMY", with: false };
    const pro = { stage: "pro" as const, team: "Seattle Seahawks", ab: "SEA", with: false };
    const draft = { year: 2030, round: 6, pick: 171, team: "Seattle Seahawks" };
    const g = { line: "201 car, 925 yds, 9 TD", log };
    expect(lastLine({ ...g, at: army }, "TCU")).toBe("2029: 201 car, 925 yds, 9 TD");
    expect(lastLine({ ...g, at: pro, draft }, "TCU")).toBe("2029 at Army: 201 car, 925 yds, 9 TD");
    // Somebody from his own college team: the log doesn't name the school, his own is it.
    expect(lastLine({ line: "Didn't see the field", log: [{ season: 2029, t: "2029: Didn't see the field" }], at: pro, draft }, "TCU")).toBe("2029 at TCU: didn't see the field");
    // Once he has a pro season, that one.
    expect(lastLine({ line: "88 car, 401 yds", log: [...log, { season: 2030, t: "2030: 88 car, 401 yds, Seattle Seahawks" }], at: pro, draft }, "TCU")).toBe("2030: 88 car, 401 yds");
    expect(lastLine({ log: [], at: army }, "")).toBeUndefined();
  });
  it("nobody is on his high school schedule twice, and the two guys the world picks don't get the same words", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { w } = start("QB", seed);
      const names = w.hs!.run.games.map((g) => g.vs.name);
      expect(new Set(names).size, names.join()).toBe(names.length);
    }
    const { p, w } = start("QB");
    const a = drive(w, p, (x) => (x.hs?.run.games.filter((g) => g.res).length ?? 0) >= 5);
    const words = W.guys!(a.w, a.p).guys.map((g) => g.log[0]!.t);
    expect(new Set(words).size).toBe(2);
    expect(words.every((t) => t.includes(`for the ${a.w.hs!.team.name}`))).toBe(true);
    expect(W.season(a.w, a.p).tableName).toBe("Colleges after you");
  });
  it("he is always on his own depth chart, with his place, in college and the pros", () => {
    setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
    const { p, w } = start("WR", 21, 61);
    let seen = 0;
    let deep = 0;
    const look = (x: NflWorld, q: CareerPlayer) => {
      if (x.stage !== "college" && x.stage !== "pro") return;
      const s = W.season(x, q);
      if (!s.depth.length) return;
      seen++;
      const me = s.depth.filter((r) => r.me);
      expect(me.length).toBe(1);
      expect(me[0]!.name).toBe(`${q.first} ${q.last}`);
      expect(me[0]!.ovr).toBeGreaterThan(20);
      expect(s.spot).toBeTruthy();
      const at = me[0]!.at;
      if (at !== undefined) deep++, expect(at === 0 || at > s.depth.length - 1).toBe(true);
      if (at) expect(s.spot).toContain(`You're ${at}`);
    };
    const a = drive(w, p, (x) => (look(x, p), x.stage === "pro" && (x.pro?.league.week ?? 0) >= 5), (id, ids) => ids.find((o) => o === "declare") ?? ids[0], 900);
    expect(a.w.stage).toBe("pro");
    expect(seen).toBeGreaterThan(20);
    expect(deep).toBeGreaterThan(0);
  }, 600_000);
});
