/** Nobody who talks to him is a real person, his coaches are his team's, and gear he has earned opens and is said once. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport } from "./contract";
import { act, newCareer, reply, simGame, type Kit } from "./core";
import { EARNED, gearFor, newGear } from "./gear-open";
import { castOf } from "./story/engine";
import type { NflWorld } from "./nfl/world/state";
import type { HoopsWorld } from "./nba/world/state";

const kits = {} as Record<CareerSport, Kit>;
const real = {} as Record<CareerSport, Set<string>>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league")]);
  const { setPack } = await import("./nfl/world/world");
  const hoops = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
  const ball = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
  bset.givePack(hoops);
  setPack(ball);
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
  const names = (x: unknown, out = new Set<string>()): Set<string> => {
    if (Array.isArray(x)) for (const y of x) names(y, out);
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) if (k === "n" && typeof v === "string" && / /.test(v)) out.add(v); else names(v, out);
    return out;
  };
  real.nba = names({ p: hoops.players, c: hoops.coaches });
  real.nfl = names(ball.players);
}, 60_000);

const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
const fresh = (sport: CareerSport, seed: number) => {
  const k = kits[sport], pos = sport === "nba" ? "SF" : "WR";
  return newCareer(k, sport, 0, { first: "New", last: "Man", num: "1", town: "Town", origin: k.world.origins[0]!.id, build: k.engine.tables[pos]!.starters[0]!.build, look, gear: {} }, 2026, seed, 0);
};
/** One thing on, the way a person who takes the first answer goes on; toward the pros. */
function step(k: Kit, s0: CareerSave): CareerSave | null {
  let s = s0;
  while (s.story.queue[0]) s = reply(k, s, s.story.queue[0].id, s.story.queue[0].choices?.[0]?.id);
  const t = k.world.now(s.world, s.player).todos[0];
  if (!t) return null;
  if (t.kind === "game") return simGame(k, s, t.id).save;
  const open = t.options?.filter((o) => !o.locked) ?? [];
  const o = open.find((x) => x.id === "declare") ?? open[0];
  return act(k, s, t.id, { ...(o ? { option: o.id } : {}), ...(t.kind === "drill" || t.kind === "combine" ? { score: 60 } : {}) }).save;
}

describe("the people who talk to him", () => {
  it.each(["nba", "nfl"] as const)("%s: from high school into the pros nobody is a real person, and his college coaches stay in college", (sport) => {
    const k = kits[sport];
    let s: CareerSave | null = fresh(sport, 31);
    let college = "", pros = 0;
    for (let i = 0; i < 900 && s && pros < 25; i++) {
      const stage = k.world.now(s.world, s.player).stage;
      const people = k.world.people(s.world), cast = castOf(s.story, { people });
      if (i % 4 === 0 || stage === "pro") for (const [role, name] of Object.entries(cast)) expect(real[sport].has(name), `${sport} ${stage} ${role}: ${name}`).toBe(false);
      if (stage === "college") college = cast.coach;
      if (stage === "pro") {
        pros++;
        const team = k.world.now(s.world, s.player).team;
        if (team && team.ab !== "FA") expect(cast.coach, "his college coach came along").not.toBe(college);
        if (sport === "nfl" && team && team.ab !== "FA") for (const r of ["coach", "posCoach", "gm", "owner"]) expect(people.find((p) => p.role === r)?.note, `${r} of the ${team.name}`).toContain(team.name);
      }
      s = step(k, s);
    }
    expect(college).not.toBe("");
    expect(pros).toBeGreaterThan(5);
  }, 120_000);

  it("a football career from before, with a real player's name kept as his mentor, has the story's own man", () => {
    const k = kits.nfl, s = fresh("nfl", 5), w = s.world as NflWorld;
    w.cast.push({ role: "mentor", name: "Somebody Real", note: "QB, 11 seasons in the league" });
    expect(castOf(s.story, { people: k.world.people(w) }).mentor).toBe(s.story.cast.mentor);
  });

  it("basketball: a career from before keeps its coach when nothing changed, and nobody is said to be fired", () => {
    const k = kits.nba;
    let s: CareerSave | null = fresh("nba", 31);
    for (let i = 0; i < 900 && s && k.world.now(s.world, s.player).stage !== "pro"; i++) s = step(k, s);
    for (let i = 0; i < 6 && s; i++) s = step(k, s);
    const pro = (s!.world as HoopsWorld).pro!;
    if (pro.cn) pro.cn = [pro.cn[0], pro.cn[1]];
    const was = s!.facts.filter((f) => f.k === "coach.fired").length;
    const next = step(k, s!)!;
    expect(next.facts.filter((f) => f.k === "coach.fired").length).toBe(was);
  }, 120_000);
});

describe("gear he has to earn", () => {
  it("every lock says something that can happen", () => {
    for (const sport of ["nba", "nfl"] as const) {
      const locks = kits[sport].world.gear.flatMap((g) => (g.options ?? []).flatMap((o) => (o.locked ? [o.locked] : [])));
      expect(locks.length).toBeGreaterThan(0);
      for (const l of locks) expect(EARNED[l], l).toBeTypeOf("function");
    }
  });
  it("opens when it's earned and not before", () => {
    const list = kits.nfl.world.gear, lock = (facts: { k: string; v?: string }[], slot: string, id: string) => gearFor(list, facts).find((g) => g.k === slot)!.options!.find((o) => o.id === id)!.locked;
    expect(lock([], "helmet", "vintage")).toBeTruthy();
    expect(lock([{ k: "game.rival", v: "lost" }], "helmet", "vintage")).toBeTruthy();
    expect(lock([{ k: "game.rival", v: "won" }], "helmet", "vintage")).toBeUndefined();
    expect(lock([{ k: "award", v: "rpow" }], "gloves", "gold")).toBeTruthy();
    expect(lock([{ k: "award", v: "poy" }], "gloves", "gold")).toBeUndefined();
    expect(gearFor(kits.nba.world.gear, [{ k: "award", v: "npoy" }]).find((g) => g.k === "band")!.options!.every((o) => !o.locked)).toBe(true);
  });
  it("is said once, also to a career that earned it long ago", () => {
    const k = kits.nfl;
    let s = fresh("nfl", 5);
    delete s.gearTold;
    s = { ...s, facts: [...s.facts, { k: "sponsor", v: "Vantor", s: 2026, at: 1 }, { k: "title", v: "conf", s: 2026, at: 1 }] };
    while (s.story.queue[0]) s = reply(k, s, s.story.queue[0].id, s.story.queue[0].choices?.[0]?.id);
    const go = (x: CareerSave) => { const t = k.world.now(x.world, x.player).todos[0]!; return t.kind === "game" ? simGame(k, x, t.id) : act(k, x, t.id, { ...(t.options?.[0] ? { option: t.options[0].id } : {}), score: 60 }); };
    const a = go(s), b = go(a.save);
    expect(a.notes.filter((n) => n.startsWith("New to wear")).join()).toMatch(/Chrome \(helmet finish\).*Vantor speed cleats/);
    expect(b.notes.some((n) => n.startsWith("New to wear"))).toBe(false);
    expect(newGear(k.world.gear, b.save.facts, b.save.gearTold ?? [])).toBeNull();
  });
});
