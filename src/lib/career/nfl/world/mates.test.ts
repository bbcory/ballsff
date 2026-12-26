import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CareerPlayer, Step } from "../../contract";
import type { NflWorld } from "./state";
import { testPlayer } from "./testkit";
import { footballWorld as W, setPack } from "./world";

/** Plays the world forward with the simplest choices, every game simmed. */
function drive(w: NflWorld, p: CareerPlayer, until: (w: NflWorld) => boolean, max = 400) {
  for (let i = 0; i < max && !until(w); i++) {
    const t = W.now(w, p).todos[0];
    if (!t) break;
    let s: Step<NflWorld>;
    if (t.kind === "game") s = W.played(w, p, t.id, W.sim(W.ask(w, p, t.id, "sim")));
    else {
      const option = (t.options ?? []).filter((o) => !o.locked).map((o) => o.id)[0];
      s = W.act(w, p, t.id, option ? { option } : {});
    }
    w = s.world;
    if (s.player?.age) p = { ...p, age: s.player.age };
  }
  return { w, p };
}
const start = (pos: "QB" | "WR" | "LB" = "QB") => {
  const p = { ...testPlayer(pos, 60, { seed: 5, ceil: 30 }), origin: "bluechip" };
  return { p, w: W.create({ player: p, seed: 42, year: 2023 }) };
};
const sumOf = (rows: { stats: Record<string, number> }[], k: string) => rows.reduce((t, r) => t + (r.stats[k] ?? 0), 0);

describe("football world: box scores and teammates", () => {
  it("high school: every game leaves a box score, and his teammates' season is the sum of them", () => {
    const { p, w } = start("QB");
    const a = drive(w, p, (x) => (x.hs?.run.games.filter((g) => g.res).length ?? 0) >= 3);
    const v = W.season(a.w, a.p);
    const done = v.schedule.filter((g) => g.result);
    expect(done).toHaveLength(3);
    expect(done.every((g) => g.box && g.box.us.length > 10 && g.box.them.length > 10)).toBe(true);
    const team = v.team ?? [];
    expect(team.find((m) => m.me)?.stats["pyd"]).toBe(v.stats["pyd"]);
    // The same names every week: a top receiver who has caught passes in all three games.
    const top = team.filter((m) => !m.me).sort((x, y) => (y.stats["recyd"] ?? 0) - (x.stats["recyd"] ?? 0))[0];
    expect(top?.gp).toBe(3);
    expect(top?.name.length).toBeGreaterThan(3);
    // He threw every catch his teammates made (and a few of theirs threw none).
    expect(sumOf(team, "rec")).toBe(sumOf(team, "cmp"));
    expect(sumOf(team, "recyd")).toBe(sumOf(team, "pyd"));
    for (const k of ["rec", "recyd", "car", "ryd", "tkl"]) expect(sumOf(team, k), k).toBe(done.reduce((t, g) => t + sumOf(g.box?.us ?? [], k), 0));
  });

  it("the high school team goes in the book when he leaves, and college starts a fresh one", () => {
    const { p, w } = start("WR");
    const a = drive(w, p, (x) => x.stage !== "hs");
    const squads = W.squads?.(a.w) ?? [];
    expect(squads).toHaveLength(1);
    expect(squads[0]?.stage).toBe("hs");
    expect(squads[0]?.season).toBe(2023);
    expect(squads[0]?.record).toMatch(/^\d-\d$/);
    expect(squads[0]?.mates.find((m) => m.me)?.gp).toBe(5);
    expect(squads[0]?.mates.length).toBeGreaterThan(18);
    expect(W.season(a.w, a.p).team ?? []).toEqual([]);
  });

  it("college: class years and overalls on his teammates, a box for every game he was in, the season filed at its end", () => {
    const { p, w } = start("LB");
    const a = drive(w, p, (x) => x.stage === "college" && (x.col?.run.games.filter((g) => g.res).length ?? 0) >= 4);
    const v = W.season(a.w, a.p);
    const team = v.team ?? [];
    expect(team.length).toBeGreaterThan(18);
    expect(team.filter((m) => !m.me).every((m) => m.year && (m.ovr ?? 0) > 30)).toBe(true);
    const played = (a.w.col?.run.games ?? []).filter((g) => g.res && g.res.line !== "Did not play");
    expect(played.length).toBeGreaterThan(0);
    expect(v.schedule.filter((g) => g.box).length).toBe(played.length);
    const b = drive(a.w, a.p, (x) => (x.squads?.length ?? 0) >= 2);
    const col = b.w.squads?.[1];
    expect(col?.stage).toBe("college");
    expect(col?.season).toBe(2024);
    expect(col?.mates.some((m) => m.me)).toBe(played.length > 0);
    // Last season's box scores are gone; the totals are what's kept.
    expect(Object.keys(b.w.col?.run.boxes ?? {}).length).toBeLessThanOrEqual((b.w.col?.run.games ?? []).filter((g) => g.res).length);
  });
});

describe("football world: box scores in the pros", () => {
  it("his game's box score replaces the league's own version of it for everyone in it", () => {
    setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
    const { p, w } = start("WR");
    const a = drive(w, p, (x) => x.stage === "pro" && (x.pro?.league.week ?? 0) >= 4 && Object.keys(x.pro?.boxes ?? {}).length >= 2, 900);
    expect(a.w.stage).toBe("pro");
    const pro = a.w.pro as NonNullable<NflWorld["pro"]>;
    const v = W.season(a.w, a.p);
    const boxes = v.schedule.filter((g) => g.box).map((g) => g.box as NonNullable<typeof g.box>);
    expect(boxes.length).toBeGreaterThanOrEqual(2);
    const team = v.team ?? [];
    expect(team.length).toBeGreaterThan(15);
    // A teammate who was on the team for every one of those games: his season is the sum of the box scores.
    const mate = team.filter((m) => !m.me && boxes.every((b) => b.us.some((l) => l.id === m.id)) && m.gp === boxes.length).sort((x, y) => (y.stats["tkl"] ?? 0) - (x.stats["tkl"] ?? 0))[0];
    expect(mate).toBeTruthy();
    for (const k of ["tkl", "recyd", "ryd", "pyd"]) expect(mate?.stats[k] ?? 0, `${mate?.name} ${k}`).toBe(boxes.reduce((t, b) => t + (b.us.find((l) => l.id === mate?.id)?.stats[k] ?? 0), 0));
    expect(Object.keys(pro.boxes ?? {}).length).toBe(boxes.length);
    setPack(null);
  }, 180_000);
});
