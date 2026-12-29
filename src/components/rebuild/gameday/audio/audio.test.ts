import { beforeEach, describe, expect, it } from "vitest";
import type { Ev, HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { LEAP } from "@/lib/rebuild/play/air";
import { dice, make, MAKERS, PEAK, RATE, RISE, RUSH, TAKES, type SoundId } from "./bodies";
import { Ear, type Cue } from "./ear";
import { FootEar } from "./foot";
import { HoopEar } from "./hoops";
import { echo } from "./room";
import { everySound } from "./switches";

// (The rules of every sound are still looked at, on or off. What ships is looked at in core.test.ts.)
beforeEach(() => everySound(true));
const ids = (c: Cue[]) => c.map((x) => x.id);
/** Runs time on and asks an ear for everything it let through. */
const from = (ear: Ear, say: (t: number) => void, T: number, step = 1 / 60) => {
  const all: Cue[] = [];
  for (let t = 0; t < T; t += step) {
    ear.now = t;
    say(t);
    all.push(...ear.take());
  }
  return all;
};

describe("made sounds", () => {
  it("are all there, sound, end in silence, and every take differs", () => {
    for (const id of Object.keys(MAKERS) as SoundId[]) {
      const takes = Array.from({ length: Math.min(2, TAKES[id]) }, (_, k) => make(id, k));
      for (const o of takes) {
        let top = 0;
        for (const v of o) top = Math.max(top, Number.isFinite(v) ? Math.abs(v) : 99);
        expect(top, id).toBeCloseTo(PEAK, 3);
        if (id !== "murmur") expect(Math.abs(o[o.length - 1]!), id).toBeLessThan(0.03);
      }
      if (takes[1])
        expect(
          takes[0]!.some((v, i) => Math.abs(v - (takes[1]![i] ?? 0)) > 0.02),
          id,
        ).toBe(true);
    }
  });
  it("a take is the same every time it is made", () =>
    expect(make("rim", 1)).toEqual(make("rim", 1)));
  it("a phone's speaker can play them: most of each is over 200 Hz", () => {
    for (const id of [
      "woodHard",
      "stoneHard",
      "pads",
      "padsHard",
      "kick",
      "rim",
      "fallWood",
    ] as const) {
      const o = make(id);
      // (One pole at 200 Hz: what is left over it.)
      const k = 1 - Math.exp((-2 * Math.PI * 200) / RATE);
      let [low, all, over] = [0, 0, 0];
      for (const v of o) {
        low += (v - low) * k;
        all += v * v;
        over += (v - low) ** 2;
      }
      expect(over / all, id).toBeGreaterThan(0.5);
    }
  });
  it("there is no echo outdoors, and indoors it dies away", () => {
    expect(echo("cage", 48000)).toBeNull();
    const e = echo("arena", 48000)!;
    const part = (a: number, b: number) =>
      e.subarray(e.length * a, e.length * b).reduce((s, v) => s + v * v, 0);
    expect(part(0, 0.3)).toBeGreaterThan(part(0.6, 0.9) * 50);
  });
});

describe("what may be heard", () => {
  it("two of a kind never fall together, nor the same take twice running", () => {
    const ear = new Ear("arena", dice(3));
    const c = from(ear, () => ear.say("woodHard", 0.4), 4);
    expect(c.length).toBeGreaterThan(20);
    for (let i = 1; i < c.length; i++) {
      expect(c[i]!.at - c[i - 1]!.at).toBeGreaterThan(0.085);
      expect(c[i]!.take).not.toBe(c[i - 1]!.take);
    }
  });
  it("a far thing is quieter, and is heard from its side", () => {
    const ear = new Ear("arena", () => 0.5);
    ear.say("rim", 0.4, { pan: -0.8, near: 0.4 });
    ear.now = 1;
    ear.say("rim", 0.4, { pan: 0.5, near: 1 });
    const [far, near] = ear.take();
    expect(far!.vol).toBeLessThan(near!.vol * 0.5);
    expect(far!.pan).toBeLessThan(0);
    expect(near!.pan).toBeGreaterThan(0);
  });
  it("a whistle goes the moment it is asked for, whatever else is heard then, and silences nothing", () => {
    const ear = new Ear("arena", dice(5));
    ear.say("pads", 0.5);
    ear.say("whistle", 0.1);
    ear.say("hands", 0.14);
    const c = ear.take();
    expect(ids(c)).toEqual(["pads", "whistle", "hands"]);
    expect(c[1]!.at).toBe(c[0]!.at);
  });
  it("the crowd answers one thing at a time; only a bigger one talks over it", () => {
    const ear = new Ear("arena", dice(6));
    ear.crowd("cheer");
    ear.now = 0.4;
    ear.crowd("clap");
    ear.crowd("cheer");
    ear.crowd("roar");
    expect(ids(ear.take())).toEqual(["cheer", "roar"]);
  });
  it("nobody cheers in an empty gym", () => {
    const ear = new Ear("empty", dice(6));
    ear.crowd("roar");
    expect(ear.take()).toEqual([]);
  });
});

describe("the five the street answers by name", () => {
  const play = (word: string, kind: string, yards: number, venue: "lot" | "stadium" = "lot") => {
    const ear = new FootEar(venue, dice(3));
    const s = {
      result: { kind, yards, note: "" },
      byId: new Map(),
      ball: { x: 26, y: 20, held: null },
      qb: null,
      ents: [],
    } as unknown as PlaySim;
    ear.event(word, s, false, null);
    return ids(ear.take());
  };
  it("a sack and a deep one come down have their own at the Lot; a short one and a full stadium have the usual", () => {
    expect(play("sack", "sack", -6)).toContain("sackOhh");
    expect(play("pass", "pass", 31)).toContain("bombWhoa");
    expect(play("td", "pass", 40)).toContain("bombWhoa");
    expect(play("pass", "pass", 8)).not.toContain("bombWhoa");
    expect(play("run", "run", 40)).not.toContain("bombWhoa");
    expect(play("sack", "sack", -6, "stadium")).not.toContain("sackOhh");
  });
  it("never the same take twice running, and all five make a sound", () => {
    for (const id of ["sackOhh", "bombWhoa", "blockNo", "anklesOoh", "posterRoar"] as const) {
      expect(TAKES[id], id).toBeGreaterThan(2);
      const ear = new Ear("cage", dice(4));
      const takes: number[] = [];
      for (let k = 0; k < 40; k++) {
        ear.now = k * 4;
        ear.say(id, 0.5);
        takes.push(ear.take()[0]!.take);
      }
      for (let i = 1; i < takes.length; i++) expect(takes[i], id).not.toBe(takes[i - 1]);
    }
  });
});

describe("two on two", () => {
  const men = {
    wr: { id: "wr", x: 20, y: 20, side: "o" as const },
    mate: { id: "mate", x: 30, y: 20, side: "o" as const },
    cb: { id: "cb", x: 20, y: 21, side: "d" as const },
  };
  const man = (id: string) => men[id as "wr"];
  const down = (arm: string, air = 1.8) => {
    const ear = new FootEar("lot", dice(5));
    [ear.practice, ear.feel, ear.watched] = ["wr", "B", true];
    const w = {
      t: 0,
      held: null,
      dead: false,
      ball: null as null | {
        x: number;
        y: number;
        loose: boolean;
        aim: { x: number; y: number; t: number };
      },
    };
    const q = { arm, x: 25, y: -5, has: true, pre: true };
    const see = (now: number) => {
      ear.now = w.t = now;
      ear.quarterback({ ...q }, w);
      return ear.take();
    };
    expect(see(0)).toEqual([]);
    q.pre = false;
    const hike = see(0.3);
    q.has = false;
    w.ball = { x: 25, y: -5, loose: false, aim: { x: 30, y: 20, t: 2 + air } };
    return { ear, w, hike, thrown: see(2) };
  };
  it("hike at the snap, his own ball as it leaves him, and a breath only for one that hangs", () => {
    expect(ids(down("old").hike)).toEqual(["hike"]);
    expect(ids(down("loud", 0.7).thrown)).toEqual(["throwHard"]);
    expect(ids(down("old").thrown)).toEqual(["throwSoft", "breath"]);
    expect(down("loud").thrown[0]!.vol).toBeGreaterThan(down("old").thrown[0]!.vol * 1.3);
    expect(down("old").hike[0]!.rate).toBeLessThan(down("young").hike[0]!.rate * 0.85);
  });
  it("his mate's catch is gloves, not a miss; the corner's is still one", () => {
    const catches = (who: string, how: string) => {
      const { ear, w } = down("calm");
      ear.now = 3;
      ear.air(`hands:${who}:${how}:1`, man, w.ball, 3);
      return ids(ear.take());
    };
    expect(catches("mate", "snap")).toEqual(["catchTwo"]);
    expect(catches("cb", "pick")).toEqual(["catchTwo", "miss"]);
  });
});

describe("basketball", () => {
  const man = (i: number, o = {}) => ({
    i,
    team: i < 5 ? 0 : 1,
    side: i < 5 ? 0 : 1,
    x: 25,
    y: 20,
    z: 0,
    vx: 0,
    vy: 0,
    mv: 0,
    mk: 0,
    ...o,
  });
  const sim = (o = {}) =>
    ({
      n: 100,
      q: 1,
      game: true,
      mode: "half",
      park: null,
      score: [0, 0],
      ball: { state: "held", holder: 0, x: 25, y: 20 },
      ents: Array.from({ length: 10 }, (_, i) => man(i)),
      ...o,
    }) as unknown as HoopSim;
  const hear = (ev: object, s = sim(), venue: "arena" | "cage" = "arena") => {
    const ear = new HoopEar(venue, dice(2));
    ear.events(s, [{ n: 100, ...ev } as Ev]);
    return ids(ear.take());
  };
  it("a pass, a gather, a trip and a move make no noise of their own", () => {
    for (const k of ["pass", "gather", "trip", "move", "flip", "reach", "play", "cover", "hot"])
      expect(hear({ k, e: 0, to: 1, kind: "jumper" }), k).toEqual([]);
  });
  it("the whistle is for a foul, a charge and a ball thrown away; the horn for the clock", () => {
    expect(hear({ k: "foul", on: 0, by: 5, shots: 2 })).toEqual(["whistle"]);
    expect(hear({ k: "charge", e: 0, by: 5 })).toContain("whistle");
    expect(hear({ k: "clock", lost: true })).toEqual(["whistle"]);
    expect(hear({ k: "clock" })).toEqual(["horn"]);
  });
  it("no whistle for a bump that is played on; one for a foul that stops play or sends him to the line", () => {
    const bump = { k: "foul", on: 0, by: 5, shots: 0 };
    expect(hear(bump, sim({ phase: "live" }))).toEqual([]);
    expect(hear(bump, sim({ phase: "dead" }))).toEqual(["whistle"]);
    expect(hear({ ...bump, shots: 1 }, sim({ phase: "live" }))).toEqual(["whistle"]);
  });
  it("nobody has a whistle or a horn at a street court", () => {
    for (const ev of [
      { k: "foul", on: 0, by: 5, shots: 2 },
      { k: "charge", e: 0, by: 5 },
      { k: "clock", lost: true },
    ])
      expect(hear(ev, sim({ park: {} }), "cage")).not.toContain("whistle");
    expect(hear({ k: "clock" }, sim({ park: {} }), "cage")).toEqual([]);
  });
  describe("the park's court rules", () => {
    const gold = (n: number, full: number) => ({ shot: { gold: { n, full, mid: 0, con: 0.7 } } });
    const court = (
      evs: object[],
      o: { me?: object; foe?: object; venue?: "cage" | "arena" } = {},
    ) => {
      const s = sim({ park: { rules: {}, check: null }, phase: "live" });
      Object.assign(s.ents[0]!, { man: 5 }, o.me);
      Object.assign(s.ents[5]!, { man: 0 }, o.foe);
      const ear = new HoopEar(o.venue ?? "cage", dice(2));
      ear.frame(s, 0, -1, 1 / 60);
      ear.take();
      ear.events(
        s,
        evs.map((e) => ({ n: 100, ...e }) as Ev),
      );
      return ids(ear.take());
    };
    const shot = (o: object) => ({
      k: "release",
      e: 0,
      err: 0,
      auto: false,
      con: 0,
      gold: false,
      ...o,
    });
    it("his own shot in the gold has a small sound of its own; nobody else's has, nor one swatted as he let go", () => {
      expect(court([shot({ gold: true })])).toEqual(["gold"]);
      expect(court([shot({ gold: true, auto: true })])).toEqual([]);
      expect(court([shot({ gold: true, e: 5, auto: true })])).toEqual([]);
      expect(court([shot({ gold: true }), { k: "block", e: 0, by: 5 }])).not.toContain("gold");
      expect(court([shot({})])).toEqual([]);
    });
    it("a man on him is heard only when he cost him the gold", () => {
      expect(court([shot({ err: 2, con: 0.7 })], { me: gold(1, 5) })).toEqual(["contest"]);
      expect(court([shot({ err: 6, con: 0.7 })], { me: gold(1, 5) })).toEqual([]);
      expect(court([shot({ err: 2 })], { me: gold(5, 5) })).toEqual([]);
    });
    it("his own hand in a man's face is heard when he went up in time, and not when he only stood there", () => {
      const his = shot({ e: 5, con: 0.8, auto: true });
      expect(court([his], { me: { jump: 14 } })).toEqual(["contest"]);
      expect(court([his])).toEqual([]);
      expect(court([{ ...his, con: 0.4 }], { me: { jump: 14 } })).toEqual([]);
      expect(court([his], { me: { jump: 14 }, foe: { man: 3 } })).toEqual([]);
    });
    it("over the line somebody says out; where there is a referee he blows", () => {
      expect(court([{ k: "line", e: 0, to: 1 }])).toEqual(["out"]);
      expect(court([{ k: "line", e: 0, to: 1 }], { venue: "arena" })).toEqual(["whistle"]);
    });
    /** A whole check of `T` steps: what is heard, and how long after it began. */
    const check = (T: number, n = 100, run = false, tap = T) => {
      const s = sim({ n, park: { rules: run ? { run: "loser" } : {}, check: {} }, phase: "live" });
      const ear = new HoopEar("cage", dice(2));
      let k = 0;
      ear.events(s, [{ k: "check", n, e: 0, by: 5, T } as Ev]);
      return from(
        ear,
        () => {
          s.n = n + k;
          if (k++ >= tap) (s.park as { check: unknown }).check = null;
          ear.frame(s, 0, -1, 1 / 60);
        },
        1.6,
      ).filter((c) => c.id !== "gate");
    };
    it("the check is heard as it is seen: over and back, and the last thing is the ball smacked in his hands, once, by the moment it is live", () => {
      const ways = new Set<string>();
      for (let n = 100; n < 160; n++) {
        const c = check(56, n);
        ways.add(ids(c).join());
        expect(ids(c).filter((x) => x === "live").length).toBe(1);
        expect(c.at(-1)!.id).toBe("live");
        expect(c.at(-1)!.at).toBeGreaterThan(0.65);
        expect(c.at(-1)!.at).toBeLessThan(56 / 60 + 0.001);
      }
      expect(ways).toEqual(new Set(["hands,live", "stoneSoft,stoneHard,live"]));
    });
    it("tapped away, or one on one where nobody hands it over: only that it is live, the moment it is", () => {
      expect(ids(check(10))).toEqual(["live"]);
      const one = check(40, 100, true);
      expect(ids(one)).toEqual(["live"]);
      expect(one[0]!.at).toBeCloseTo(40 / 60, 1);
      const cut = check(56, 100, false, 5);
      expect(ids(cut)).toEqual(["live"]);
      expect(cut[0]!.at).toBeLessThan(0.12);
    });
    it("the gold is quieter than the basket it makes, and gone at once", () => {
      const o = make("gold");
      const sum = (a: number, b: number) =>
        o.slice(a * RATE, b * RATE).reduce((x, v) => x + v * v, 0);
      expect(sum(0, 0.08)).toBeGreaterThan(sum(0.08, 0.2) * 50);
    });
  });
  it("a drive stopped on his chest, a hand up on time once, and the floor under a man dunked on or broken", () => {
    const ear = new HoopEar("cage", dice(2));
    const park = (o: object = {}) => {
      const s = sim({ park: { rules: { court: true }, check: null }, ...o });
      Object.assign(s.ents[0]!, { man: 5 });
      Object.assign(s.ents[5]!, { man: 0 });
      return s;
    };
    const heard = (s: HoopSim, evs: object[], at = 0) => {
      ear.now = at;
      ear.events(
        s,
        evs.map((e) => ({ n: 100, ...e }) as Ev),
      );
      return ids(ear.take());
    };
    ear.frame(park(), 0, -1, 1 / 60);
    ear.take();
    expect(heard(park(), [{ k: "wall", e: 5, by: 0 }], 10)).toEqual(["chest", "shoe", "shout"]);
    expect(heard(park(), [{ k: "hand", e: 5, by: 0 }], 20)).toEqual(["contest"]);
    const shot = { k: "release", e: 5, err: 0, auto: true, con: 0.8, gold: false };
    Object.assign(sim().ents[0]!, { jump: 14 });
    const s = park();
    Object.assign(s.ents[0]!, { jump: 14 });
    expect(heard(s, [shot], 20.4)).toEqual([]);
    expect(heard(park(), [{ k: "hand", e: 5, by: 3 }], 30)).toEqual([]);
    const dunk = { k: "make", e: 0, pts: 2, swish: false, kind: "dunk", grade: "good", over: 5 };
    const down = (check: object | null) =>
      heard(park({ park: { rules: { court: true }, check } }), [dunk], 40).includes("fallStreet");
    expect(down({ top: 0, gets: 1 })).toBe(true);
    expect(down({ top: 5, gets: 1 })).toBe(false);
    expect(down(null)).toBe(false);
    const broken = heard(
      park(),
      [{ k: "down", e: 5, by: 0, how: "ankles", dx: 0, dy: 1, T: 60 }],
      60,
    );
    expect(broken[0]).toBe("fallStreet");
  });
  it("rim and board are heard as hard as they shake in the picture, the board when the ball is on it there, and rattle only after a hard one", () => {
    const hit = (h: { rim: number; board: number }, ev?: object) => {
      const ear = new HoopEar("cage", () => 0.5);
      ear.struck({ rim: 0, board: 0 });
      if (ev) ear.events(sim({ park: {} }), [{ n: 100, ...ev } as Ev]);
      ear.struck(h);
      return ear.take();
    };
    const miss = { k: "miss", e: 0, air: false, kind: "jumper" };
    const [soft, hard] = [hit({ rim: 0.35, board: 0 }, miss), hit({ rim: 1.8, board: 0 }, miss)];
    expect(ids(soft)).toEqual(["rim"]);
    expect(ids(hard)).toEqual(["rim", "shiver"]);
    expect(hard[0]!.vol).toBeGreaterThan(soft[0]!.vol * 1.6);
    expect(ids(hit({ rim: 0, board: 0 }, { k: "glass", e: 0, to: 1, hit: 12 }))).toEqual([]);
    expect(ids(hit({ rim: 0, board: 0.5 }))).toEqual(["glass"]);
    expect(ids(hit({ rim: 0, board: 1 }))).toEqual(["glass", "shiver"]);
  });
  it("the ball sounds like what it lands on and how hard; his own is louder than another's", () => {
    const one = (v: number, venue: "arena" | "cage", me: number, o = {}) => {
      const ear = new HoopEar(venue, () => 0.5);
      const s = sim();
      Object.assign(s.ents[0]!, { vy: v, ...o });
      ear.bounce(s, me);
      return ear.take()[0]!;
    };
    expect(one(0, "arena", 0).id).toBe("woodSoft");
    expect(one(18, "arena", 0).id).toBe("woodHard");
    expect(one(18, "cage", 0).id).toBe("stoneHard");
    expect(one(5, "arena", 0, { mv: 5, mk: 1 }).id).toBe("woodCross");
    expect(one(18, "arena", 0).vol).toBeGreaterThan(one(18, "arena", 3).vol * 1.4);
  });
  it("another man's dribble is heard only at his own man's feet, a pass only into his own hands", () => {
    const from5 = (y: number) => {
      const s = sim({ ball: { state: "held", holder: 5, x: 25, y } });
      s.ents[5]!.y = y;
      const ear = new HoopEar("arena", dice(2));
      ear.bounce(s, 0);
      ear.events(s, [{ k: "catch", n: 100, e: 5 } as Ev]);
      return ids(ear.take()).length;
    };
    expect(from5(24)).toBe(1);
    expect(from5(40)).toBe(0);
    const ear = new HoopEar("arena", dice(2));
    ear.bounce(sim(), 0);
    ear.events(sim(), [{ k: "catch", n: 100, e: 0 } as Ev]);
    expect(ids(ear.take())).toContain("hands");
  });
  it("the Cage's net and fence are chain, the Shore's net is cord", () => {
    const make = { k: "make", e: 0, pts: 2, swish: true, kind: "jumper", grade: "good" };
    expect(hear(make, sim({ park: {} }), "cage")).toContain("chainNet");
    expect(hear({ ...make, kind: "dunk", swish: false }, sim({ park: {} }), "cage")).toContain(
      "chainFence",
    );
    const ear = new HoopEar("shore", dice(2));
    ear.events(sim({ park: {} }), [{ n: 100, ...make } as unknown as Ev]);
    expect(ids(ear.take())).toContain("swish");
  });
  it("a man put down is heard on the boards, one who only gets spun round isn't", () => {
    expect(hear({ k: "down", e: 5, by: 0, how: "flat", dx: 0, dy: 1, T: 60 })).toContain(
      "fallWood",
    );
    expect(hear({ k: "down", e: 5, by: 0, how: "spun", dx: 0, dy: 1, T: 60 })).not.toContain(
      "fallWood",
    );
  });
  it("a dunk in the Cage: the rim, then the fence, then the people, each with its moment; so a fall and what they say to it", () => {
    const gaps = (ev: object) => {
      const ear = new HoopEar("cage", dice(2));
      ear.events(sim({ park: {} }), [{ n: 100, ...ev } as Ev]);
      const c = ear.take().sort((x, y) => x.at - y.at);
      return { ids: ids(c), least: Math.min(...c.slice(1).map((x, i) => x.at - c[i]!.at)) };
    };
    const dunk = gaps({ k: "make", e: 0, pts: 2, swish: false, kind: "dunk", grade: "good" });
    expect(dunk.ids).toEqual(["jam", "chainNet", "chainFence"]);
    const down = gaps({ k: "down", e: 5, by: 0, how: "ankles", dx: 0, dy: 1, T: 60 });
    expect(down.ids).toEqual(["fallStreet", "anklesOoh"]);
    expect(down.least).toBeGreaterThan(0.1);
  });
  describe("one on one at the Cage", () => {
    const court = (score: [number, number]) =>
      sim({ park: { rules: { to: 7, by: 1, run: {} } }, score });
    const at = (n: number, ...es: [[number, number], object][]) => {
      const ear = new HoopEar("cage", dice(4));
      ear.frame(court([0, 0]), 0, -1, 1 / 60);
      ear.take();
      const c = es.flatMap(([score, ev], i) => {
        ear.now = 1 + i * n;
        ear.events(court(score), [{ n: Math.round(ear.now * 60), ...ev } as unknown as Ev]);
        return ear.take();
      });
      return c.map((x) => x.id);
    };
    const his = { k: "make", e: 0, pts: 2, swish: true, kind: "jumper", grade: "good" };
    it("winning is everybody at the fence, losing is a sigh, and neither sounds like the other", () => {
      expect(at(5, [[7, 3], { k: "final" }])).toEqual(["posterRoar", "wild", "fenceHands"]);
      expect(at(5, [[3, 7], { k: "final" }])).toEqual(["fenceAww"]);
    });
    it("one more basket and it is over: heard once for each of them, not before, and not when it is over", () => {
      expect(at(5, [[5, 2], his])).not.toContain("gamePoint");
      expect(at(5, [[6, 2], his])).toContain("gamePoint");
      expect(at(5, [[7, 2], his])).not.toContain("gamePoint");
      const both = at(5, [[6, 2], his], [[6, 5], { ...his, e: 5 }], [[6, 6], { ...his, e: 5 }]);
      expect(both.filter((x) => x === "gamePoint").length).toBe(2);
      // (To 21 by two: at 20 to 20 one more isn't enough.)
      const ear = new HoopEar("cage", dice(4));
      ear.events(sim({ park: { rules: { to: 21, by: 2 } }, score: [20, 20] }), [
        { n: 9, ...his } as unknown as Ev,
      ]);
      expect(ids(ear.take())).not.toContain("gamePoint");
    });
    it("the next man comes in by the gate: once, as his game begins, and only one on one", () => {
      const first = (s: HoopSim) => {
        const ear = new HoopEar("cage", dice(4));
        for (let k = 0; k < 3; k++) ((ear.now = k), ear.frame(s, 0, -1, 1 / 60));
        return ids(ear.take());
      };
      const run = { to: 7, by: 1, run: {} };
      expect(first(sim({ n: 1, park: { rules: run } }))).toEqual(["gate"]);
      expect(first(sim({ n: 1, park: { rules: { to: 21, by: 2 } } }))).toEqual([]);
      // (A game the phone had cut off goes on: he is there already.)
      expect(first(sim({ n: 2000, park: { rules: run }, score: [3, 2] }))).toEqual([]);
    });
    it("his own dribble on one spot is heard the same every time, and louder as he goes", () => {
      const ear = new HoopEar("cage", dice(4));
      const s = court([0, 0]);
      const bounce = (vx: number) => {
        Object.assign(s.ents[s.ball.holder]!, { vx, vy: 0, mv: 0 });
        ear.now += 0.6;
        ear.bounce(s, s.ball.holder);
        return ear.take()[0]!.vol;
      };
      // (His own sounds the same every time: the same cause.)
      const still = Array.from({ length: 12 }, () => bounce(0));
      expect(still[11]!).toBe(still[0]!);
      expect(bounce(12)).toBeGreaterThan(still[0]!);
    });
    it("a ball taken off him gets no applause, and his own steals only now and then", () => {
      const steal = (by: number) => ({ k: "steal", e: by ? 0 : 5, by, how: "strip" });
      expect(at(5, [[1, 1], steal(5)])).toEqual(["taken"]);
      expect(
        at(5, [[1, 1], steal(0)], [[1, 1], steal(0)]).filter((x) => x === "shout").length,
      ).toBe(1);
    });
  });
  describe("what kind of basket it was", () => {
    const put = (n: number, how = "flat") => ({
      k: "down",
      n,
      e: 5,
      by: 0,
      how,
      dx: 0,
      dy: 1,
      T: 60,
    });
    const let_ = (n: number, err: number) => ({ k: "release", n, e: 0, err });
    const make = (n: number, o: object) => ({
      k: "make",
      n,
      e: 0,
      pts: 2,
      swish: true,
      kind: "jumper",
      grade: "perfect",
      ...o,
    });
    const dunk = (n: number, o = {}) => make(n, { kind: "dunk", swish: false, over: 5, ...o });
    const at = (venue: "cage" | "shore" | "arena", ...evs: { n: number }[]) => {
      const ear = new HoopEar(venue, dice(4));
      return evs.flatMap((e) => {
        ear.now = e.n / 60;
        const s = sim(venue === "arena" ? {} : { park: {} });
        // (He is on his way up for it as the man goes down.)
        if ((e as { how?: string }).how === "flat")
          Object.assign(s.ents[0]!, { shot: { kind: "dunk" } });
        ear.events(s, [e as unknown as Ev]);
        return ear.take();
      });
    };
    it("each has its own: glass and net, round the iron, the net by itself, crisp with a low note", () => {
      expect(ids(at("cage", make(100, { kind: "layup" })))).toEqual(["glass", "chainNet"]);
      expect(ids(at("cage", make(100, { swish: false })))).toEqual(["rolls", "chainNet"]);
      expect(ids(at("cage", let_(60, 1), make(100, {})))).toEqual(["chainNet"]);
      expect(ids(at("shore", let_(60, 1), make(100, {})))).toEqual(["swish"]);
      expect(ids(at("cage", let_(60, 0), make(100, {})))[0]).toBe("chainPerfect");
      expect(ids(at("shore", let_(60, 0), make(100, {})))[0]).toBe("netPerfect");
      expect(ids(at("arena", let_(60, 0), make(100, { kind: "ft", pts: 1 })))).not.toContain(
        "netPerfect",
      );
    });
    it("a three is more than a two", () =>
      expect(at("cage", make(100, { pts: 3 }))[0]!.vol).toBeGreaterThan(
        at("cage", make(100, {}))[0]!.vol * 1.1,
      ));
    it("from far out a perfect one is as strong as from near, an ordinary one isn't", () => {
      const far = (call: string, near: number) => {
        const ear = new HoopEar("cage", dice(4));
        ear.see = () => ({ pan: 0, near });
        ear.events(sim({ park: {} }), [make(100, { pts: 3, call }) as unknown as Ev]);
        return ear.take()[0]!.vol;
      };
      expect(far("perfect", 0.6)).toBeCloseTo(far("perfect", 1), 5);
      expect(far("jumper", 0.6)).toBeLessThan(far("jumper", 1) * 0.7);
    });
    it("the fence goes wild only for a man put on the floor, whatever the game calls it", () => {
      expect(ids(at("cage", dunk(200)))).toEqual(["jam", "chainNet", "chainFence"]);
      expect(ids(at("cage", put(185, "stumble"), dunk(200)))).not.toContain("posterRoar");
      expect(ids(at("cage", put(20), dunk(200)))).not.toContain("posterRoar");
      const c = at("cage", put(185), dunk(200));
      expect(ids(c)).toEqual(["fallStreet", "jam", "chainNet", "posterRoar"]);
      expect(c[1]!.vol).toBeGreaterThan(at("cage", dunk(200))[0]!.vol * 1.2);
      expect(ids(at("shore", put(185), dunk(200)))).not.toContain("fenceHands");
      expect(ids(at("arena", put(185), dunk(200)))).toContain("posterRoar");
    });
    it("nobody at the fence says anything to two points; one of them does to a perfect one, and not to the next", () => {
      expect(ids(at("cage", make(100, { pts: 3, grade: "good" })))).toEqual(["chainNet"]);
      const c = ids(
        at(
          "cage",
          let_(60, 0),
          make(100, {}),
          let_(260, 0),
          make(300, {}),
          let_(1300, 0),
          make(1400, {}),
        ),
      );
      expect(c.filter((x) => x === "shout").length).toBe(2);
      expect(c.filter((x) => x === "chainPerfect").length).toBe(3);
    });
    it("what the game says it was goes before what is worked out here", () =>
      expect(ids(at("cage", make(100, { call: "over", kind: "dunk" })))).toContain("posterRoar"));
  });
  it("a shoe never squeaks beside something else", () => {
    const ear = new Ear("arena", dice(2));
    ear.say("hands", 0.2);
    expect(ear.say("squeak", 0.07)).toBe(false);
    ear.now = 0.5;
    expect(ear.say("squeak", 0.07)).toBe(true);
  });
  it("a free throw is heard once, even when two words come for it", () => {
    const ear = new HoopEar("arena", dice(2));
    ear.events(sim(), [
      { k: "make", n: 100, e: 0, pts: 1, swish: true, kind: "ft", grade: "good" },
      { k: "ft", n: 100, e: 0, made: true, left: 0 },
    ] as unknown as Ev[]);
    expect(ids(ear.take()).filter((x) => x === "swish" || x === "rimNet").length).toBe(1);
  });
  it("three taps at the end of his own shot clock, none for theirs", () => {
    const ear = new HoopEar("arena", dice(2));
    const taps = (his: boolean) => from(ear, (t) => ear.count(5 - Math.floor(t), his), 5).length;
    expect(taps(true)).toBe(3);
    ear.now = 99;
    expect(taps(false)).toBe(0);
  });
  it("a ball stripped and a pass picked off sound different, louder when it is his own man, and no dribble goes on under them", () => {
    const steal = (e: number, how: "strip" | "pass", me = 0) => {
      const ear = new HoopEar("cage", dice(2));
      const ents = [0, 1, 2].map((i) => ({
        i,
        x: 20,
        y: 20,
        vx: 0,
        vy: 0,
        z: 0,
        mv: 0,
        team: i,
        side: i,
      }));
      const s = {
        ents,
        mode: "half",
        park: {},
        score: [0, 0],
        q: 1,
        n: 0,
        ball: { state: "held", holder: 1 },
      } as unknown as HoopSim;
      ear.frame(s, me, -1, 1 / 60);
      ear.events(s, [{ k: "steal", n: 1, e, by: 1 - e, how }] as Ev[]);
      return ear.take().filter((c) => !c.id.startsWith("fence"));
    };
    expect(ids(steal(0, "strip"))).toEqual(["taken"]);
    expect(ids(steal(0, "pass"))).toEqual(["pickedOff"]);
    expect(steal(0, "strip")[0]!.vol).toBeGreaterThan(steal(0, "strip", 2)[0]!.vol * 1.3);
    expect(steal(1, "strip")[0]!.vol).toBeGreaterThan(0.5);
    const ear = new HoopEar("cage", dice(2));
    const ents = [0, 1].map((i) => ({
      i,
      x: 20,
      y: 20,
      vx: 0,
      vy: 0,
      z: 0,
      mv: 0,
      team: i,
      side: i,
    }));
    const s = {
      ents,
      mode: "game",
      park: {},
      score: [0, 0],
      q: 1,
      n: 0,
      ball: { state: "held", holder: 1 },
    } as unknown as HoopSim;
    ear.now = 5;
    ear.events(s, [{ k: "steal", n: 1, e: 0, by: 1, how: "strip" }] as Ev[]);
    ear.now = 5.15;
    ear.bounce(s, 0);
    expect(ids(ear.take())).toEqual(["taken"]);
    ear.now = 5.5;
    ear.bounce(s, 0);
    expect(ids(ear.take())).toEqual(["stoneSoft"]);
  });
});

describe("football", () => {
  const men = [
    { id: "rb", x: 26, y: 5, vx: 0, vy: 7 },
    { id: "lb", x: 26, y: 6, vx: 0, vy: -4 },
    { id: "wr", x: 45, y: 20, vx: 0, vy: 0 },
  ];
  const down = (o: object, more: object[] = []) => {
    const ents = [...men, ...more];
    return {
      phase: "done",
      ents,
      byId: new Map(ents.map((e) => [(e as { id: string }).id, e])),
      qb: ents[0],
      ball: { x: 26, y: 5, held: "rb" },
      result: { kind: "run", yards: 5, by: "lb", target: "rb", td: false, note: "", ...o },
    } as unknown as PlaySim;
  };
  const hear = (e: string, s: PlaySim, onD = false) => {
    const ear = new FootEar("stadium", dice(2));
    ear.event(e, s, onD, "rb");
    return ear.take();
  };
  it("an incompletion is a ball on the grass, and no whistle", () => {
    expect(ids(hear("inc", down({ kind: "inc", yards: 0 })))).toEqual(["ballTurf"]);
    expect(ids(hear("away", down({ kind: "away", yards: 0 })))).toEqual(["ballTurf"]);
  });
  it("a tackle in the open: the hit as the play is dead, then the ground, and no whistle", () => {
    const c = hear("run", down({}));
    expect(ids(c).filter((x) => x !== "cheer").length).toBe(2);
    const at = (id: string) => c.find((x) => x.id.startsWith(id))!.at;
    expect(at("turf")).toBeGreaterThan(at("pads") + 0.2);
    expect(ids(c)).not.toContain("whistle");
  });
  it("an ordinary down is not blown: in a pile, for a short gain, out of bounds, a touchdown; a turnover is, a moment later", () => {
    const pile = [{ id: "dl", x: 26.5, y: 5, vx: 0, vy: 0 }];
    for (const s of [down({}, pile), down({ yards: 2 }), down({ note: "Out of bounds" })])
      expect(ids(hear("run", s))).not.toContain("whistle");
    expect(ids(hear("td", down({ td: true, yards: 30 })))).not.toContain("whistle");
    for (const k of ["int", "fum"] as const) {
      const w = hear(k, down({ kind: k, yards: 0 })).find((x) => x.id === "whistle")!;
      expect(w.at).toBeGreaterThan(0.4);
    }
  });
  it("a perfect press, a switch and a missed one are not beeps", () => {
    for (const e of [
      "star:rb",
      "perfect",
      "snag:perfect",
      "play:perfect",
      "switch",
      "whiff",
      "snag:early",
      "read:right",
      "throw:touch",
    ])
      expect(ids(hear(e, down({}))), e).toEqual([]);
  });
  it("receiver against corner: hands at the line, the plant, a drop; never a chime", () => {
    const one = (e: string) => ids(hear(e, down({})));
    expect(one("oo:line:by:1:2")).toEqual(["hands", "scuff"]);
    expect(one("oo:line:jammed:0:0")).toEqual(["padsSoft"]);
    expect(one("oo:break:open:-1:2")).toEqual(["cleat", "scuff"]);
    expect(one("oo:break:covered:1:0")).toEqual(["cleat"]);
    expect(one("oo:trip:1")).toEqual(["scuff"]);
    expect(one("oo:catch:0:1:0")).toEqual(["hands"]);
    const ear = new FootEar("stadium", dice(2));
    for (const e of ["oo:catch:1:1:2", "catch"]) ear.event(e, down({}), false, "rb");
    expect(ids(ear.take())).toEqual(["leather"]);
    expect(hear("oo:break:open:-1:2", down({}))[0]!.vol).toBeGreaterThan(
      hear("oo:break:covered:1:0", down({}))[0]!.vol,
    );
  });
  it("his steps are heard only flat out, away with the ball", () => {
    const run = (vy: number, gap = 8) => {
      const s = down({});
      Object.assign(s, { phase: "run", result: null });
      for (const e of s.ents) Object.assign(e, { side: e.id === "lb" ? "d" : "o" });
      Object.assign(s.byId.get("lb")!, { y: 5 - gap });
      Object.assign(s.byId.get("rb")!, { top: 9, vy });
      const ear = new FootEar("stadium", dice(2));
      return from(ear, (t) => ear.frame(s, "rb", Math.floor(t * 7) % 2 ? 1 : 2, 1 / 60), 2).length;
    };
    expect(run(6)).toBe(0);
    expect(run(9)).toBeGreaterThan(5);
    // (Somebody on his heels: that is a chase, and full of other things to hear.)
    expect(run(9, 2)).toBe(0);
  });
  it("on the lot, out of bounds is into the fence; in the stadium it is only grass", () => {
    const at = (venue: "lot" | "stadium", e: string, o: object) => {
      const ear = new FootEar(venue, dice(2));
      ear.event(e, down({ note: "Out of bounds", ...o }), false, "rb");
      return ids(ear.take());
    };
    expect(at("lot", "run", {})).toContain("chainFence");
    expect(at("lot", "inc", { kind: "inc" })).toEqual(["chainFence"]);
    expect(at("stadium", "run", {})).not.toContain("chainFence");
    expect(at("lot", "run", { note: "" })).not.toContain("chainFence");
    expect(at("lot", "run", { note: "" })).not.toContain("whistle");
  });
  it("held up just after the lines have met is still heard, and a rusher's move is not the receiver's", () => {
    const ear = new FootEar("stadium", dice(2));
    ear.event("snap", down({}), false, "rb");
    ear.now = 0.32;
    ear.event("oo:line:jammed:1:0", down({}), false, "rb");
    expect(ids(ear.take())).toEqual(["leather", "line", "padsSoft"]);
    expect(hear("shed", down({}))).toEqual([]);
    expect(ids(hear("shed", down({}), true))).toEqual(["padsSoft"]);
  });
  describe("the ball in the air", () => {
    const men: Record<string, { x: number; y: number; side: "o" | "d" }> = {
      wr: { x: 20, y: 20, side: "o" },
      cb: { x: 20.5, y: 20, side: "d" },
      far: { x: 5, y: 2, side: "d" },
    };
    const at = (venue: "lot" | "stadium", ...es: string[]) => {
      const ear = new FootEar(venue, dice(2));
      return from(
        ear,
        (t) => {
          const e = es[Math.round(t / 0.4)];
          if (e && Math.abs(t - Math.round(t / 0.4) * 0.4) < 0.001)
            for (const x of e.split(" ")) ear.air(x, (id) => men[id], men["wr"]!);
        },
        es.length * 0.4,
        0.4,
      );
    };
    it("he goes up and it snaps into his hands: louder than anything else up there; at his chest it is only a catch", () => {
      const c = at("lot", "up:wr:jump", "hands:wr:snap");
      expect(ids(c)).toEqual(["upStone", "snapIn"]);
      expect(ids(at("lot", "hands:wr:snap"))).toEqual(["catchTwo"]);
      for (const e of [
        "up:cb:jump",
        "hands:cb:swat",
        "hands:wr:bobble",
        "bump:wr:cb:2",
        "hands:cb:snap",
        "land:wr:fall",
      ])
        expect(at("lot", e)[0]!.vol, e).toBeLessThan(c[1]!.vol * 0.8);
    });
    it("at the top of his jump it snaps harder than near it; on his feet it never does; nothing touched, nothing heard", () => {
      const snap = (e: string) => at("lot", "up:wr:jump", e).find((c) => c.id === "snapIn")!.vol;
      expect(snap("hands:wr:snap:2")).toBeGreaterThan(snap("hands:wr:snap:1") * 1.4);
      expect(ids(at("lot", "hands:wr:snap:1"))).toEqual(["catchTwo"]);
      expect(ids(at("lot", "hands:wr:nothing"))).toEqual([]);
    });
    it("taken over a man who went up too: ohh, a breath after the ball; nobody there, nobody says it", () => {
      const c = at("stadium", "up:wr:jump up:cb:jump", "hands:wr:snap");
      expect(ids(c)).toContain("ohh");
      expect(
        c.find((x) => x.id === "ohh")!.at - c.find((x) => x.id === "snapIn")!.at,
      ).toBeGreaterThan(0.15);
      expect(ids(at("lot", "up:wr:jump up:cb:jump", "hands:wr:snap"))).toContain("fenceOhh");
      expect(ids(at("stadium", "up:wr:jump up:far:jump", "hands:wr:snap"))).not.toContain("ohh");
      expect(
        ids(at("stadium", "up:wr:jump up:cb:jump", "land:cb:clean", "hands:wr:snap")),
      ).not.toContain("ohh");
    });
    it("they don't gasp at every catch: only at the top of the jump, right on him, and not again for a while", () => {
      const over = (e: string) => ["up:wr:jump up:cb:jump", e, "land:wr:clean land:cb:clean"];
      const ohhs = (...es: string[]) =>
        ids(at("lot", ...es)).filter((x) => x === "fenceOhh").length;
      expect(ohhs(...over("hands:wr:snap:2"))).toBe(1);
      expect(ohhs(...over("hands:wr:snap:1"))).toBe(0);
      expect(ohhs(...Array.from({ length: 8 }, () => over("hands:wr:snap:2")).flat())).toBe(1);
      expect(ohhs(...Array.from({ length: 24 }, () => over("hands:wr:snap:2")).flat())).toBe(2);
    });
    it("nothing small plays beside the snap", () =>
      expect(ids(at("stadium", "up:wr:jump", "hands:wr:snap land:cb:clean"))).toEqual([
        "upGrass",
        "snapIn",
      ]));
    it("not quite: a bobble, fingertips, a swat, through his hands", () => {
      expect(ids(at("lot", "hands:wr:bobble"))).toEqual(["bobble"]);
      expect(ids(at("lot", "hands:wr:off"))).toEqual(["hands"]);
      expect(ids(at("lot", "hands:cb:swat"))).toEqual(["swatAway"]);
      expect(ids(at("lot", "hands:wr:through"))).toEqual([]);
    });
    it("a dive slides on what is under him, a jump comes down on feet or on his back", () => {
      expect(ids(at("stadium", "up:wr:dive", "land:wr:fall"))).toEqual(["upGrass", "slideGrass"]);
      expect(ids(at("lot", "up:wr:dive", "land:wr:fall"))).toEqual(["upStone", "slideStone"]);
      expect(ids(at("lot", "up:wr:jump", "land:wr:clean"))).toEqual(["upStone", "landStone"]);
      expect(ids(at("lot", "up:wr:jump", "land:wr:fall"))).toEqual(["upStone", "fallStone"]);
    });
    describe("catch practice", () => {
      const fly = (
        T: number,
        o: { words?: [number, string][]; loose?: boolean; run?: boolean; hold?: number } = {},
      ) => {
        const ear = new FootEar("stadium", dice(5));
        ear.practice = "wr";
        const m = {
          id: "wr",
          x: 20,
          y: 20,
          side: "o" as const,
          vx: 0,
          vy: o.run ? 9 : 0,
          top: 9,
          up: 0,
          down: 0,
        };
        const all = { ...men, wr: m };
        const w = {
          t: 0,
          held: null as string | null,
          dead: false,
          ball: { x: 20, y: 20, loose: !!o.loose, aim: { x: 20, y: 20, t: 2 } },
        };
        const stops: [number, SoundId][] = [];
        const cues = from(
          ear,
          (t) => {
            for (const [at, e] of o.words ?? [])
              if (t >= at && t < at + 1 / 60) ear.air(e, (id) => all[id as "wr"], w.ball, t);
            if (o.hold !== undefined && t >= o.hold) w.held = "wr";
            w.t = t;
            ear.coming(w, m, Math.floor(t * 6) % 2 ? 1 : 2);
            for (const id of ear.stops()) stops.push([t, id]);
          },
          T,
        );
        return { cues, stops };
      };
      it("the ball is heard once, in its last half second, and is fullest when it is time to jump", () => {
        const { cues } = fly(3);
        expect(ids(cues)).toEqual(["ballIn"]);
        expect(cues[0]!.at).toBeCloseTo(2 - RUSH.len, 1);
        expect(RUSH.len - RUSH.top).toBeCloseTo(LEAP.jump.peak, 2);
        for (let k = 0; k < TAKES.ballIn; k++) {
          const o = make("ballIn", k);
          const loud = (a: number, b: number) => {
            let s = 0;
            for (let i = Math.round(a * RATE); i < b * RATE; i++) s += o[i]! ** 2;
            return s / (b - a);
          };
          const mid = loud(RUSH.top - 0.05, RUSH.top + 0.05);
          expect(mid).toBeGreaterThan(loud(0, 0.1) * 4);
          expect(mid).toBeGreaterThan(loud(0.4, 0.5) * 4);
        }
      });
      it("not for a ball that is off somebody's hands, and it stops when somebody has a hand on it", () => {
        expect(ids(fly(3, { loose: true }).cues)).toEqual([]);
        expect(fly(2, { words: [[1.8, "hands:cb:swat"]] }).stops.map(([, id]) => id)).toEqual([
          "ballIn",
          "fenceRise",
        ]);
        expect(fly(2, { words: [[1.8, "hands:wr:nothing"]] }).stops).toEqual([]);
      });
      it("running on with it a few steps are heard, not all; standing, none", () => {
        const o = { words: [[1.9, "hands:wr:snap:1"]] as [number, string][], hold: 1.9 };
        expect(ids(fly(6, { ...o, run: true }).cues).filter((x) => x === "cleat").length).toBe(4);
        expect(ids(fly(6, o).cues)).toEqual(["ballIn", "catchTwo"]);
      });
      describe("the catch that hits (feels B and C)", () => {
        const play = (
          feel: "A" | "B" | "C",
          es: [number, string][],
          o: { hit?: { perfect?: boolean; over?: boolean }; td?: number } = {},
        ) => {
          const ear = new FootEar("stadium", dice(5));
          [ear.practice, ear.feel, ear.called] = ["wr", feel, o.hit ?? null];
          return from(
            ear,
            (now) => {
              for (const [at, e] of es)
                if (now >= at && now < at + 1 / 60) ear.air(e, (id) => men[id], null, now);
              if (o.td !== undefined && now >= o.td && now < o.td + 1 / 60) ear.touchdown();
            },
            5,
          );
        };
        const over: [number, string][] = [
          [0.8, "up:wr:jump"],
          [0.8, "up:cb:jump"],
          [1, "hands:wr:snap:2"],
        ];
        it("a catch thumps the very moment it is touched, a perfect one more; in A nothing has changed", () => {
          for (const feel of ["B", "C"] as const) {
            const c = play(feel, [[1, "hands:wr:snap:1"]]);
            expect(ids(c)).toEqual(["thump"]);
            expect(c[0]!.at).toBeLessThan(1.02);
            expect(ids(play(feel, [[1, "hands:wr:snap:2"]]))).toEqual(["thumpBest", "cheer"]);
          }
          expect(ids(play("A", [[1, "hands:wr:snap:1"]]))).toEqual(["catchTwo"]);
          expect(ids(play("A", over))).toEqual(["upGrass", "snapIn"]);
        });
        it("the thump is there from its first thousandths of a second, weighs more than the quiet one, and a perfect one more still", () => {
          const sum = (o: Float32Array) => o.slice(0, 0.2 * RATE).reduce((a, v) => a + v * v, 0);
          for (let k = 0; k < TAKES.thump; k++) {
            const [o, best] = [make("thump", k), make("thumpBest", k)];
            for (const x of [o, best])
              expect(x.slice(0, 0.004 * RATE).some((v) => Math.abs(v) > 0.4)).toBe(true);
            expect(sum(o)).toBeGreaterThan(sum(make("snapIn", k)) * 2);
            // (The crack in front is the same; what is more is the body behind it.)
            const body = (x: Float32Array) => sum(x.slice(0.06 * RATE));
            expect(body(best)).toBeGreaterThan(body(o) * 2);
          }
        });
        it("over a corner: the thump, two bodies, then the people", () => {
          const c = play("B", over);
          expect(ids(c)).toEqual(["upGrass", "thumpBest", "bodies", "ohh"]);
          expect(c[2]!.at - c[1]!.at).toBeLessThan(0.08);
          expect(c[3]!.at - c[1]!.at).toBeGreaterThan(0.1);
        });
        it("the picture's own word goes before what is guessed here", () => {
          expect(ids(play("B", over, { hit: { perfect: false, over: false } }))).toEqual([
            "upGrass",
            "thump",
          ]);
          expect(ids(play("B", [[1, "hands:wr:snap:1"]], { hit: { over: true } }))).toEqual([
            "thump",
            "bodies",
            "ohh",
          ]);
        });
        describe("his running", () => {
          // Runs up the field at full speed; at `at` the thumb goes `deg` round and he is turned `takes` seconds later. A step every 0.13 s of the picture.
          const run = (
            feel: "A" | "B" | "C",
            deg: number,
            takes: number,
            speed = 1,
            before = ["hands:wr:snap:1"],
          ) => {
            const ear = new FootEar("stadium", dice(5));
            [ear.practice, ear.feel] = ["wr", feel];
            // (He has it already, unless it is said otherwise.)
            ear.now = -1;
            for (const e of before) ear.air(e, (id) => men[id], null);
            ear.take();
            const w = { t: 0, held: null, dead: false, ball: null };
            const [sx, sy] = [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
            return from(
              ear,
              (t) => {
                const k = Math.max(0, Math.min(1, (t - 1) / takes));
                ear.coming(
                  w,
                  {
                    id: "wr",
                    top: 9,
                    up: 0,
                    down: 0,
                    vx: 9 * speed * sx * k,
                    vy: 9 * speed * (1 - k + sy * k),
                    stick: t >= 1 ? [sx, sy] : [0, 1],
                  },
                  Math.floor(t / 0.26) % 2 ? 1 : 2,
                );
              },
              2.5,
            );
          };
          it("he plants once for a hard turn, in the very picture the thumb asks for it, and not for a bend", () => {
            for (const [feel, takes] of [
              ["B", 0.22],
              ["C", 0.1],
            ] as const) {
              const c = run(feel, 120, takes).filter((x) => x.id === "plantGrass");
              expect(c.length).toBe(1);
              expect(c[0]!.at - 1).toBeLessThan(0.02);
            }
            expect(ids(run("B", 30, 0.2))).not.toContain("plantGrass");
            expect(ids(run("A", 120, 0.2))).toEqual([]);
          });
          it("steps at full speed, none at a jog, and all of it far under the catch", () => {
            expect(ids(run("B", 0, 0.2)).filter((x) => x === "stride").length).toBeGreaterThan(7);
            expect(ids(run("B", 0, 0.2, 0.6))).toEqual([]);
            for (const c of run("C", 170, 0.1)) expect(c.vol).toBeLessThan(0.22);
          });
          it("only while he runs with the ball: not before he has it, nor when his run is over", () => {
            expect(ids(run("B", 0, 0.2, 1, []))).toEqual([]);
            expect(ids(run("B", 0, 0.2, 1, ["hands:cb:pick:2"]))).toEqual([]);
            expect(ids(run("B", 0, 0.2, 1, ["hands:wr:snap:1", "ran:wr:tackled"]))).toEqual([]);
            // (With the corner in his lunge the turn is the answer to it: twice as strong.)
            const plant = (before: string[]) => {
              const ear = new FootEar("stadium", dice(5));
              [ear.practice, ear.feel, ear.now] = ["wr", "B", 5];
              for (const e of before) ear.air(e, (id) => men[id], null);
              ear.now = 5.2;
              ear.coming(
                { t: 0, held: null, dead: false, ball: null },
                { id: "wr", top: 9, up: 0, down: 0, vx: 0, vy: 9, stick: [1, 0] },
                1,
              );
              return ear.take().find((c) => c.id === "plantGrass")!.vol;
            };
            expect(plant(["lunge:cb"])).toBeGreaterThan(plant([]) * 1.4);
            // (A hard turn is his thumb's, ball or no ball.)
            expect(ids(run("B", 120, 0.2, 1, []))).toEqual(["plantGrass"]);
          });
        });
        describe("the ball on its way, with a corner on him", () => {
          const fly = (
            air: number,
            o: { watched?: boolean; feel?: "A" | "B"; hand?: number } = {},
          ) => {
            const ear = new FootEar("lot", dice(5));
            [ear.practice, ear.feel, ear.watched] = ["wr", o.feel ?? "B", o.watched ?? true];
            const m = { id: "wr", vx: 0, vy: 0, top: 9, up: 0, down: 0 };
            const w = {
              t: 0,
              held: null as string | null,
              dead: false,
              ball: { x: 20, y: 20, loose: false, aim: { x: 20, y: 20, t: air } },
            };
            const stops: SoundId[] = [];
            const c = from(
              ear,
              (t) => {
                w.t = t;
                if (o.hand !== undefined && t >= o.hand && !w.held)
                  ((w.held = "cb"), ear.air("hands:cb:pick:2", (id) => men[id], w.ball, t));
                ear.coming(w, m, 1);
                stops.push(...ear.stops());
              },
              air,
            );
            return { c, stops };
          };
          it("they rise, and are still 0.4 s before it is there, however long it flies", () => {
            for (const air of [1.05, 1.55, 2.18, 2.65]) {
              const c = fly(air).c.find((x) => x.id === "fenceRise")!;
              const ends = c.at + (RISE - (c.from ?? 0)) / c.rate;
              expect(ends, String(air)).toBeCloseTo(air - 0.42, 1);
              expect(c.at).toBeGreaterThanOrEqual(0);
            }
          });
          it("nobody rises for a ball he catches alone, nor in the quiet feel; and a hand on it ends it", () => {
            expect(ids(fly(2, { watched: false }).c)).not.toContain("fenceRise");
            expect(ids(fly(2, { feel: "A" }).c)).not.toContain("fenceRise");
            expect(fly(2, { hand: 1.2 }).stops).toContain("fenceRise");
          });
          it("it does get louder to its end, and then there is nothing", () => {
            for (let k = 0; k < TAKES.fenceRise; k++) {
              const o = make("fenceRise", k);
              const loud = (a: number, b: number) =>
                o.slice(a * RATE, b * RATE).reduce((s, v) => s + v * v, 0) / (b - a);
              expect(loud(1.6, 2.1)).toBeGreaterThan(loud(0.2, 0.7) * 4);
              expect(Math.abs(o[o.length - 1]!)).toBeLessThan(0.02);
            }
          });
          it("a plain catch breaks the silence: the glove, then one voice", () => {
            const ear = new FootEar("lot", dice(5));
            [ear.practice, ear.feel, ear.watched, ear.now] = ["wr", "B", true, 5];
            ear.air("hands:wr:snap:1", (id) => men[id], null, 5);
            expect(ids(ear.take())).toEqual(["thump", "shout"]);
          });
        });
        it("a touchdown is heard also right after a catch over somebody", () =>
          expect(ids(play("C", over, { td: 2.2 }))).toEqual([
            "upGrass",
            "thumpBest",
            "bodies",
            "ohh",
            "posterRoar",
            "roar",
          ]));
        it("a touchdown with the catch still in the air: they finish their ohh first, and go up with the word", () => {
          const c = play("B", over, { td: 1.05 });
          expect(ids(c)).toEqual(["upGrass", "thumpBest", "bodies", "ohh", "posterRoar", "roar"]);
          expect(c[5]!.at - c[1]!.at).toBeCloseTo(0.5, 1);
          expect(c[5]!.at).toBeGreaterThan(c[3]!.at + 0.25);
          // (A plain catch has no word: then nothing is waited for.)
          const plain = play("B", [[1, "hands:wr:snap:1"]], { td: 1.05 });
          expect(ids(plain)).toEqual(["thump", "posterRoar", "roar"]);
          expect(plain[2]!.at).toBeLessThan(1.2);
        });
        it("a ball that is still in the air off somebody's hands isn't missed yet", () => {
          const ear = new FootEar("stadium", dice(5));
          [ear.practice, ear.feel, ear.now] = ["wr", "B", 5];
          const b = { x: 20, y: 20, loose: true };
          ear.air("hands:cb:swat", (id) => men[id], b, 5);
          ear.now = 5.3;
          ear.air("hands:wr:nothing", (id) => men[id], b, 5.3);
          ear.now = 5.8;
          ear.air("hands:wr:snap:1", (id) => men[id], b, 5.8);
          expect(ids(ear.take())).toEqual(["swatAway", "thump"]);
        });
        describe("the corner's lunge", () => {
          it("is heard the moment it is said, far over a step, and the cut that answers it: a foot in the ground, then he slips", () => {
            const c = play("B", [
              [1, "lunge:cb"],
              [1.2, "cut:wr:cb"],
            ]);
            expect(ids(c)).toEqual(["lungeGrass", "plantGrass", "slipGrass"]);
            expect(c[0]!.at).toBeLessThan(1.02);
            expect(c[0]!.vol).toBeGreaterThan(0.4);
            expect(c[2]!.at - c[1]!.at).toBeLessThan(0.08);
            expect(
              ids(
                play("A", [
                  [1, "lunge:cb"],
                  [1.2, "cut:wr:cb"],
                ]),
              ),
            ).toEqual([]);
          });
          it("half of all it has is out in its first tenth of a second: there are only three to answer it in", () => {
            for (const id of ["lungeGrass", "lungeStone"] as const)
              for (let k = 0; k < TAKES[id]; k++) {
                const o = make(id, k);
                const sum = (a: number, b: number) =>
                  o.slice(a * RATE, b * RATE).reduce((s, v) => s + v * v, 0);
                expect(sum(0, 0.1), `${id} ${k}`).toBeGreaterThan(sum(0.1, 0.34));
                expect(o.slice(0, 0.01 * RATE).some((v) => Math.abs(v) > 0.35)).toBe(true);
              }
          });
        });
        describe("the run after it, as it is seen", () => {
          /** `falls`: from when on a man is on the ground in the picture. */
          const run = (
            es: [number, string][],
            o: {
              falls?: Record<string, number>;
              move?: [number, string, boolean];
              watched?: boolean;
              foe?: number;
            } = {},
          ) => {
            const ear = new FootEar("lot", dice(5));
            [ear.practice, ear.feel, ear.watched, ear.now] = ["wr", "B", o.watched ?? true, -3];
            const all: Record<string, object> = {
              ...men,
              wr: { ...men["wr"], vx: 0, vy: 9 },
              cb: { ...men["cb"], vx: 0, vy: o.foe ?? 8 },
            };
            const man = (id: string) => all[id] as (typeof men)["wr"];
            ear.air("hands:wr:snap:1", man, null);
            ear.take();
            const two = [
              { id: "wr", x: 20, y: 20 },
              { id: "cb", x: 20, y: 21 },
            ];
            return from(
              ear,
              (t) => {
                for (const [at, e] of es) if (t >= at && t < at + 1 / 60) ear.air(e, man, null, t);
                const m = o.move;
                ear.after(
                  m && t >= m[0] ? { kind: m[1], at: m[0], won: m[2] } : null,
                  two,
                  o.falls ? (id) => (t >= (o.falls![id] ?? 99) ? 0.1 : 0.5) : undefined,
                );
              },
              3,
            );
          };
          const down: [number, string][] = [
            [1, "tackle:wr:cb"],
            [1, "ran:wr:tackled"],
          ];
          it("a tackle: the hit, then the ground when he is on it in the picture, once for the two of them", () => {
            const c = run(down, { falls: { wr: 1.5, cb: 1.45 } });
            expect(ids(c)).toEqual(["pads", "downStone"]);
            expect(c[1]!.at).toBeCloseTo(1.5, 1);
            expect(ids(run(down))).toEqual(["pads"]);
          });
          it("head on it is harder; by the ankle there are no pads in it, and the other one lies there first", () => {
            expect(ids(run(down, { foe: -5 }))).toEqual(["padsHard"]);
            const low = run([[0.7, "lunge:cb:low"], ...down], { falls: { cb: 1.05, wr: 1.6 } });
            expect(ids(low)).toEqual(["lungeStone", "padsSoft", "slideStone", "downStone"]);
          });
          it("left standing: they draw a breath, not at every one, and nobody does where nobody watches", () => {
            const cut = (at: number): [number, string] => [at, "cut:wr:cb"];
            expect(ids(run([cut(1)]))).toEqual(["plantStone", "slipStone", "breath"]);
            expect(ids(run([cut(1), cut(2.2)])).filter((x) => x === "breath").length).toBe(1);
            expect(ids(run([cut(1)], { watched: false }))).not.toContain("breath");
          });
          it("over a low one: a breath, and the other one on the ground; held off: a hand in his pads; a move that beat nobody: nothing", () => {
            expect(ids(run([], { move: [1, "hurdle", true], falls: { cb: 1.1 } })).sort()).toEqual([
              "breath",
              "slideStone",
            ]);
            expect(ids(run([], { move: [1, "stiff", true] }))).toEqual(["stiff"]);
            for (const k of ["juke", "spin", "hurdle", "stiff"])
              expect(ids(run([], { move: [1, k, false] })), k).toEqual([]);
          });
          it("he himself on the ground without a tackle has a sound already (a dive), and gets no second one", () =>
            expect(ids(run([], { falls: { wr: 1 } }))).toEqual([]));
        });
        it("tackled: one hit at the word, and no fall that nobody sees", () => {
          const c = play("B", [
            [1, "tackle:wr:cb"],
            [1, "ran:wr:tackled"],
          ]);
          expect(ids(c)).toEqual(["pads"]);
          expect(c[0]!.at).toBeLessThan(1.02);
          expect(ids(play("A", [[1, "tackle:wr:cb"]]))).toEqual([]);
        });
        it("three lunges in a run are three times heard", () =>
          expect(
            ids(
              play("C", [
                [1, "lunge:cb"],
                [2.1, "lunge:cb"],
                [3.2, "lunge:cb"],
              ]),
            ),
          ).toEqual(Array(3).fill("lungeGrass")));
        it("not his: one dull nothing a ball, however it went", () => {
          expect(
            ids(
              play("B", [
                [1, "hands:wr:nothing"],
                [1.8, "ball:ground"],
              ]),
            ),
          ).toEqual(["miss", "ballTurf"]);
          expect(
            ids(
              play("B", [
                [1, "hands:cb:swat"],
                [1.8, "ball:ground"],
              ]),
            ),
          ).toEqual(["swatAway", "miss", "ballTurf"]);
          expect(ids(play("B", [[1, "hands:cb:pick:2"]]))).toEqual(["catchTwo", "miss"]);
          expect(
            ids(
              play("B", [
                [1, "hands:wr:snap:1"],
                [1.3, "hands:wr:nothing"],
              ]),
            ),
          ).toEqual(["thump"]);
          expect(ids(play("A", [[1, "hands:wr:nothing"]]))).toEqual([]);
        });
      });
      it("up early he is down right after the catch: both are heard", () => {
        const { cues } = fly(2.6, {
          words: [
            [1.55, "up:wr:jump"],
            [2.04, "hands:wr:snap:1"],
            [2.18, "land:wr:clean"],
          ],
        });
        expect(ids(cues)).toEqual(["ballIn", "upGrass", "snapIn", "landGrass"]);
      });
      it("one hand sounds like one hand; getting up has its sound when he starts to", () => {
        const ear = new FootEar("stadium", dice(5));
        const m = { ...men["wr"]!, contact: { hands: "left" as const }, ground: { from: 7.2 } };
        ear.air("hands:wr:snap:1", () => m, null, 7);
        ear.air("rise:wr", () => m, null, 7);
        const c = ear.take();
        expect(ids(c)).toEqual(["catchOne", "getUpGrass"]);
        expect(c[1]!.at).toBeCloseTo(0.2);
      });
      it("only him: no people, nobody else's feet, no bodies but in the air; a stumble isn't a clean landing", () => {
        const says = (...es: string[]) => {
          const ear = new FootEar("stadium", dice(5));
          ear.practice = "wr";
          for (const e of es) {
            ear.now += 0.5;
            ear.air(e, (id) => men[id], null);
          }
          return ids(ear.take());
        };
        expect(
          says("bump:wr:cb:2", "up:cb:jump", "bump:wr:cb:1", "land:cb:clean", "rise:cb"),
        ).toEqual(["bump"]);
        expect(says("up:wr:jump", "up:cb:jump", "hands:wr:snap:2")).toEqual(["upGrass", "snapIn"]);
        expect(says("up:cb:jump", "hands:cb:pick:2")).toEqual(["snapIn"]);
        expect(says("land:wr:clean")).toEqual(["landGrass"]);
        expect(says("land:wr:stumble")).toEqual(["landGrass", "scuff"]);
        expect(says("land:wr:fall")).toEqual(["turf"]);
      });
    });
    it("in a down the words are the same, and the old catch doesn't double it", () => {
      const ear = new FootEar("lot", dice(2));
      for (const e of ["up:wr:jump", "catch", "hands:wr:snap", "catch"])
        ear.event(e, down({}), false, "wr");
      expect(ids(ear.take())).toEqual(["upStone", "snapIn"]);
      const other = new FootEar("lot", dice(2));
      for (const e of ["air:up:wr:jump", "air:hands:wr:snap"])
        other.event(e, down({}), false, "wr");
      expect(ids(other.take())).toEqual(["upStone", "snapIn"]);
    });
  });
});
