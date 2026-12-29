import { describe, expect, it } from "vitest";
import { gearOfOutfit, outfitText, readOutfit } from "@/components/park/clothes/wear";
import { BEARDS, FACE_GROUPS, FRAMES, HAIRS, HEADS } from "@/components/rebuild/athlete/hero-look";
import type { CareerSave } from "../contract";
import { PACK as HOOPS } from "../nba/tale/index";
import { PACK as FOOTBALL } from "../nfl/tale/index";
import { FAR } from "./engine";
import { SHARED } from "./shared";
import { figurePlayer, TALE_FACES } from "./faces";
import { OTHERS, whoIs } from "./who";

const look = TALE_FACES[0]!.look;
const save = (sport: "nba" | "nfl", o: { seed?: number; age?: number; people?: Record<string, { where: string }> } = {}) =>
  ({ seed: o.seed ?? 7, player: { sport, age: o.age ?? 17, look, body: { ht: 76, wt: 200 } }, tale: { people: o.people ?? {} } }) as unknown as CareerSave;
/** Everybody a line of a pack is said by, and everybody it puts on the stage. */
const speakers = (moments: readonly object[]) => {
  const all = new Set<string>();
  const walk = (x: unknown) => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) k === "who" && typeof v === "string" ? all.add(v) : k === "with" && Array.isArray(v) ? v.forEach((y) => typeof y === "string" && all.add(y)) : walk(v);
  };
  walk(moments);
  return [...all];
};
const NOT = ["narrator", "you", "me", "Unknown number"];

describe("who is standing there", () => {
  it("nobody who says something in any scene is without a face", () => {
    for (const [sport, pack] of [["nba", HOOPS], ["nfl", FOOTBALL], ["nba", SHARED], ["nfl", SHARED]] as const) {
      const who = speakers(pack.moments);
      expect(who.length).toBeGreaterThan(4);
      expect(who.filter((w) => !NOT.includes(w) && !FAR.test(w) && !whoIs(save(sport), w, w)), sport).toEqual([]);
    }
    for (const w of NOT) expect(whoIs(save("nba"), w, w)).toBeNull();
  });
  it("everybody is made of parts the game has, and clothes it can keep", () => {
    const sliders = new Set(FACE_GROUPS.flatMap((g) => g.list.map((x) => x.k)));
    for (const f of OTHERS) {
      const l = f.look;
      expect([HEADS.some((x) => x.v === l.head), HAIRS.some((x) => x.v === l.hair.style), BEARDS.some((x) => x.v === l.beard.style), FRAMES.some((x) => x.v === l.frame)], `${f.id} ${l.head} ${l.hair.style} ${l.beard.style} ${l.frame}`).toEqual([true, true, true, true]);
      expect(Object.keys(l.face).filter((k) => !sliders.has(k)), f.id).toEqual([]);
      for (const o of Object.values(f.wear)) expect(readOutfit(outfitText(o)), f.id).toEqual(o);
      expect(figurePlayer(f, gearOfOutfit(f.wear["usual"]!)).gear.home["clTop"]).toBeTruthy();
    }
    expect(new Set(OTHERS.map((f) => f.id)).size).toBe(OTHERS.length);
  });
  it("Mom and Dad are his: his skin, his head, and the one the career has", () => {
    const s = save("nba");
    const [mom, dad] = [whoIs(s, "parent", "Mom")!, whoIs(s, "parent", "Dad")!];
    expect([mom.face.id, dad.face.id, mom.face.look.skin, dad.face.look.head]).toEqual(["mom", "dad", look.skin, look.head]);
    expect(mom.outfit).toBeDefined();
  });
  it("the coach wears his team's color and stays the same man; the reporter goes by the name", () => {
    const s = save("nba", { seed: 12 });
    const c = whoIs(s, "Your coach", "Your coach", undefined, "#7a1c2b")!;
    expect(c.outfit!.topA).toBe("#7a1c2b");
    expect(JSON.stringify(c)).not.toContain("#000001");
    // (One man a stage: high school's, the college's, the club's.)
    const at = (stage: string) => whoIs({ ...s, world: { stage } } as unknown as CareerSave, "Your coach", "Your coach")!.face.id;
    // (Said without a name he is the one this career has, by his name.)
    const has = { ...s, story: { cast: { hsCoach: "Coach Banks", coach: "Coach Hill" } } } as unknown as CareerSave, now = (stage: string) => whoIs({ ...has, world: { stage } } as unknown as CareerSave, "Your coach", "Your coach")!.face.id;
    expect([now("hs"), now("college")]).toEqual([whoIs(has, "coach.hs", "Coach Banks")!.face.id, whoIs(has, "promiser", "Coach Hill")!.face.id]);
    expect(now("hs")).not.toBe(now("college"));
    expect(new Set([at("hs"), at("college"), at("pro")]).size).toBe(3);
    expect([whoIs(s, "writer", "Dana Mercer")!.face.id, whoIs(s, "writer", "Omar Pratt")!.face.id]).toEqual(["writer-her", "writer-him"]);
  });
  it("whoever has a name has a face of his own: by the name and not by the job, the same one every time, in every career", () => {
    const names = ["Mbeki", "Blair", "Greer", "Kirkland", "Lindqvist", "Okonkwo", "Tennant", "Mercer", "Villanueva", "Ruiz", "Ashby", "Denner", "Banks", "Hill", "Moss", "Pratt", "Coles", "Haddad", "Novak", "Sato", "Reyes", "Boone", "Frost", "Vega"];
    const looks = (n: string, id = "coach", seed = 1) => { const l = whoIs(save("nba", { seed }), id, id === "coach" || id === "posCoach" ? `Coach ${n}` : `Omar ${n}`)!.face.look; return JSON.stringify([l.skin, l.head, l.hair, l.beard, l.face]); };
    const all = names.map((n) => looks(n));
    expect(new Set(all).size).toBe(names.length);
    expect(names.map((n) => looks(n, "posCoach", 99))).toEqual(all);
    // (No two who could be taken for one: skin, head and cut together.)
    const near = names.map((n) => JSON.stringify((JSON.parse(looks(n)) as unknown[]).slice(0, 3)));
    expect(new Set(near).size).toBeGreaterThanOrEqual(names.length - 1);
    for (const n of names) for (const id of ["coach", "gm", "owner", "voice", "agent"]) for (const first of ["Omar", "Dana"]) {
      const f = whoIs(save("nba"), id, id === "coach" ? `Coach ${first} ${n}` : `${first} ${n}`)!.face, l = f.look;
      expect([HEADS.some((x) => x.v === l.head), HAIRS.some((x) => x.v === l.hair.style), BEARDS.some((x) => x.v === l.beard.style)], `${f.id} ${l.head} ${l.hair.style} ${l.beard.style}`).toEqual([true, true, true]);
      if (first === "Dana") expect(l.beard.style, f.id).toBe("none");
    }
  });
  it("who sells players or runs a club is no boy: thirty-five or older, and an agent with a man's name is a man", () => {
    const old = (sport: "nba" | "nfl", id: string, name: string) => whoIs(save(sport), id, name)!.face.look.face["age"]!;
    for (const n of ["Bishop", "Reyes", "Boone", "Vega", "Sato", "Hale", "Nash", "Knox"]) for (const id of ["agent", "gm", "owner"]) expect(old("nba", id, `Seth ${n}`), `${id} ${n}`).toBeGreaterThanOrEqual(0.5);
    const three = OTHERS.filter((f) => f.id.startsWith("agent-"));
    expect(three.map((f) => [f.look.face["age"]! >= 0.5, f.look.hair.style === "long"])).toEqual([[true, false], [true, false], [true, false]]);
  });
  it("whoever a story has made by hand is that one under his name, whatever he is called for", () => {
    expect([whoIs(save("nfl"), "posCoach", "Coach Mulgrew")!.face.id, whoIs(save("nfl"), "teammate:Dooley", "Dooley")!.face.id, whoIs(save("nba"), "coach", "Coach Amos")!.face.id]).toEqual(["mulgrew", "Dooley", "amos"]);
  });
  it("players stand there in uniform, in his own team's when they are on it, and the kid grows up", () => {
    const s = save("nfl", { people: { friend: { where: "team" }, tull: { where: "other" } } });
    expect([whoIs(s, "friend", "Gus Pearce")!.outfit, whoIs(s, "friend", "Gus Pearce")!.mate, whoIs(s, "tull", "Emory Tull")!.mate]).toEqual([undefined, true, false]);
    // (In football whoever is in his own clothes isn't drawn in pads.)
    expect([whoIs(s, "friend", "Gus Pearce")!.sport, whoIs(s, "dunn", "Coach Dunn")!.sport, whoIs(s, "friend.mom", "Ms. Pearce")!.sport]).toEqual(["nfl", "nba", "nba"]);
    expect(whoIs(s, "friend", "Gus Pearce")!.face).toMatchObject({ id: "manny", name: "Gus Pearce" });
    expect([whoIs(save("nba", { age: 18 }), "kid", "Eli Boone")!.face.id, whoIs(save("nba", { age: 30 }), "kid", "Eli Boone")!.face.id]).toEqual(["kid", "kid-grown"]);
  });
  it("a mood is another still face, and an unknown one changes nothing", () => {
    const s = save("nfl"), plain = whoIs(s, "tull", "Emory Tull")!;
    expect(whoIs(s, "tull", "Emory Tull", "hurt")!.face.look.face["smile"]).toBe(-0.8);
    expect(whoIs(s, "tull", "Emory Tull", "none such")).toEqual(plain);
  });
});
