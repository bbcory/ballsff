import { describe, expect, it } from "vitest";
import cheer from "@/components/rebuild/athlete/packs/nfl-cheer";
import { BEATEN, beatenBy, bringDown, danceOf, gangDown, goesOn, keepIn, onHisWay, lotBeaten, lotDown, DANCES, LAID, LOW, LUNGES, MORE, RUN_DOWN, SHORT, outOfTheWay, SHORT_OF, shortOf, toSide , getUp } from "./run-after";

describe("after the catch", () => {
  it("brings him down from where the corner is, never the same way twice running", () => {
    for (const from of [Math.PI, 2.5, -2.5]) expect(SHORT.behind.map((x) => x.id as string)).toContain(bringDown(from, undefined).id);
    for (const from of [1.4, -1.2]) expect(SHORT.side.map((x) => x.id as string)).toContain(bringDown(from, undefined).id);
    for (const from of [0, 0.6, -0.6]) expect(SHORT.front.map((x) => x.id as string)).toContain(bringDown(from, undefined).id);
    let last: string | undefined;
    for (let i = 0; i < 10; i++) {
      const id = bringDown(i % 3 ? Math.PI : 1.3, last).id;
      expect(id).not.toBe(last);
      last = id;
    }
  });
  it("has four for the side, where most come from, and shows them all", () => {
    const seen = new Set<string>();
    let last: string | undefined;
    for (let i = 0; i < 12; i++) seen.add((last = bringDown(1.4, last, i).id));
    expect(seen.size).toBe(SHORT.side.length);
  });
  it("out of his dive the corner is never on his feet beside him, and no way comes twice running", () => {
    let last: string | undefined;
    for (let i = 0; i < 24; i++) {
      const from = [Math.PI, 1.4, -1.4][i % 3]!, id = bringDown(from, last, i, false, true).id;
      expect((Math.abs(from) > 2.2 ? LAID.behind : LAID.side).map((x) => x.id as string)).toContain(id);
      expect(id).not.toBe(last);
      last = id;
    }
  });
  it("on his feet he has three new ways and never the same twice running", () => {
    let last: string | undefined;
    const seen = new Set<string>();
    for (let i = 0; i < 24; i++) {
      const from = i % 3 ? Math.PI : -1.3, id = bringDown(from, last, i, false, "stands").id;
      expect((i % 3 ? RUN_DOWN.behind : RUN_DOWN.side).map((x) => x.id as string)).toContain(id);
      expect(id).not.toBe(last);
      seen.add((last = id));
    }
    for (const id of ["lyWrap", "lyRide", "lyWheel"]) expect(seen).toContain(id);
  });
  it("the low lunge takes him by the feet or the legs", () => {
    let last: string | undefined;
    for (let i = 0; i < 12; i++) {
      const from = i % 2 ? Math.PI : 1.3, id = bringDown(from, last, i, false, "low").id;
      expect((i % 2 ? LOW.behind : LOW.side).map((x) => x.id as string)).toContain(id);
      expect(id).not.toBe(last);
      last = id;
    }
    expect(["ovLunge", "ovGrab", "lnLow", "ovSlide", ""].map((x) => LUNGES.test(x))).toEqual([true, true, true, false, false]);
  });
  it("a dive that got nothing ends in another way each time", () => {
    let last: string | undefined;
    const seen = new Set<string>();
    for (let i = 0; i < 9; i++) {
      const id = beatenBy(i, last);
      expect(id).not.toBe(last);
      seen.add((last = id));
    }
    expect(seen.size).toBe(BEATEN.any.length);
    for (let i = 0; i < 6; i++) {
      expect(BEATEN.juke as readonly string[]).toContain(beatenBy(i, "lsRoll", "juke1L"));
      expect(beatenBy(i, "lsRound", "spin2R")).toBe("lsRoll");
    }
  });
  it("two who come from two sides have him together, never twice running", () => {
    expect([gangDown(2.8, undefined)?.id, gangDown(-1.2, undefined)?.id, gangDown(0.2, undefined)?.id]).toEqual(["tkGang3", "tkGang1", "tkGang1"]);
    expect(gangDown(1, "tkGang1")).toBeNull();
  });
  it("at the Lot: two men together, never the same twice, as far as he was fast, and never past a line he didn't reach", () => {
    const h = { from: 2.6, runner: 9, tall: 2.8, lines: [-3, 30], help: false, hard: false, said: "tkBack1" };
    expect(lotDown({ ...h, help: true }, undefined, 0)?.id).toBe("lyTwo");
    expect(lotDown({ ...h, help: true }, "lyTwo", 0)?.id).not.toBe("lyTwo");
    expect(lotDown({ ...h, hard: true }, undefined, 0)).toBeNull();
    expect(lotDown({ ...h, said: "sack1" }, undefined, 0)).toBeNull();
    expect([lotDown(h, undefined, 0)!.share, lotDown({ ...h, runner: 1 }, undefined, 0)!.share]).toEqual([1, 0.3]);
    for (const left of [0.5, 1.5, 2.5, 4, 6]) for (const from of [2.6, -1.3]) for (let n = 0; n < 4; n++) {
      const t = lotDown({ ...h, from, lines: [left, 30] }, undefined, n)!;
      if (/^ly/.test(t.id)) expect(t.share * goesOn(t.id) * 2.8 + 0.5 * 2.8, `${t.id} ${left}`).toBeLessThan(left);
    }
    let last: string | undefined;
    for (let i = 0; i < 24; i++) {
      const id = lotDown({ ...h, from: i % 2 ? 1.4 : -2.8, help: i % 3 === 0 }, last, i)!.id;
      expect(id).not.toBe(last);
      last = id;
    }
    expect([onHisWay(0), onHisWay(40)]).toEqual([0, 1]);
    // (The quarterback behind a man who is stopped at once: out to his side, further if he has to cross; far off he stays.)
    expect(outOfTheWay(0.3, -1, 1)).toBeCloseTo(2);
    expect(outOfTheWay(-0.3, -1, -1)).toBeCloseTo(-2);
    expect([outOfTheWay(2.5, 0, 1), outOfTheWay(0, -5, 1)]).toEqual([0, 0]);
    // (At the side line: straight at it he has no room, along it all he wants.)
    expect(toSide(0.7, -1.4, 53.3)).toBeLessThan(0.5);
    expect(toSide(0.7, 0.05, 53.3)).toBe(99);
    expect(toSide(50, 0.8, 53.3)).toBeCloseTo(2.9 / Math.sin(0.8));
    expect([lotBeaten("juke3L", 6, 0, undefined), lotBeaten("juke3L", 1, 0, undefined), lotBeaten("truck2", 6, 0, undefined)]).toEqual(["lsFace", null, null]);
  });
  it("near the goal line without a touchdown he is stopped where he was caught", () => {
    expect(shortOf("lyAnkle", 2.8, 20, 2.8, 0, undefined)).toBeNull();
    expect(shortOf("lyAnkle", 2.8, 4, 2.8, 0, undefined)?.id).toBe("tkSling");
    expect(shortOf("lyAnkle", 2.8, 4, 2.8, 0, "tkSling")?.id).toBe("tkHaul");
    expect(SHORT_OF.side.map((x) => x.id as string)).toContain(shortOf("lyWrap", -1.3, 3, 2.8, 1, undefined)?.id);
    // (From in front he is stopped anyway.)
    expect(shortOf("tkFront2", 0.1, 2, 2.8, 0, undefined)).toBeNull();
  });
  it("beside the fence nobody falls through it, and in the open nothing is turned", () => {
    const t = { id: "lyWrap", speed: 1.1, flip: false };
    expect(keepIn(t, 25, 0.3, 2, 53.3)).toEqual({ t, face: 0.3 });
    // (At the right line, the corner inside of him: thrown at the fence.)
    const right = keepIn(t, 52.7, 0, 2, 53.3), left = keepIn({ ...t, flip: true }, 0.6, 0.1, 2, 53.3);
    expect(right.face).toBeLessThan(0);
    expect(left.face).toBeGreaterThan(0.1);
    expect(Math.abs(right.face)).toBeLessThan(0.85);
    expect(keepIn({ ...t, id: "lyBig" }, 52, 0, 2, 53.3).t.id).toBe("lySide");
    expect(keepIn({ ...t, id: "lyBig" }, 30, 0, 2, 53.3).t.id).toBe("lyBig");
    // (Running down the field it is the other hand.)
    expect(Math.sin(keepIn(t, 52.7, Math.PI, 2, 53.3).face)).toBeLessThanOrEqual(1e-9);
  });
  it("falls over the line with the ball out in front of him", () => {
    expect([bringDown(2.8, "tkOver", 3, true).id, bringDown(-1.4, undefined, 0, true).id, bringDown(0.2, undefined, 0, true).id]).toEqual(["tkOver", "tkOver", "tkFwd"]);
  });
  it("is turned over for the other side", () => {
    expect([bringDown(1.3, undefined).flip, bringDown(-1.3, undefined).flip]).toEqual([true, false]);
  });
  it("everybody keeps his own dance", () => {
    expect(danceOf(4711)).toBe(danceOf(4711));
    // (Each touchdown of a go has another one, and the biggest is only for all four.)
    for (let s = 0; s < 40; s++) {
      const go = [1, 2, 3, 4].map((n) => danceOf(s, n));
      expect(new Set(go).size).toBe(4);
      expect(go.indexOf(MORE.all)).toBe(3);
      expect(danceOf(s)).toBe(go[0]);
    }
    for (const id of [...MORE.second, ...MORE.third, MORE.all]) expect(cheer.like).toHaveProperty(id);
    expect(new Set(Array.from({ length: 40 }, (_, i) => danceOf(i))).size).toBe(DANCES.length);
  });
});

describe("getting up after a tackle", () => {
  it("has a way for each case, never the man before's again, and never slower than it was", () => {
    let last: string | undefined;
    const seen: Record<string, number> = {};
    for (let n = 0; n < 120; n++) {
      const belly = n % 2 === 0, hard = n % 5 === 0, swagger = n % 3 === 0;
      const g = getUp(belly, hard, swagger, last, Math.floor(n / 2) + Math.floor(n / 7));
      expect(g.id).not.toBe(last);
      expect(g.secs).toBeLessThanOrEqual(belly ? 0.65 : 0.76);
      (last = g.id), (seen[g.id] = (seen[g.id] ?? 0) + 1);
    }
    expect(Object.keys(seen).length).toBe(6);
  });
});
