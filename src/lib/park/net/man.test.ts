import { describe, expect, it } from "vitest";
import { GROWN, PARK_PAR, parkOverall, parkSquad } from "@/lib/park/game/squad";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { MAN, manIn, manOut, ownMen } from "./man";

const standIn = () => parkSquad()[0]!;
const said = (change: (m: Record<string, unknown>) => void = () => undefined) => {
  const m = JSON.parse(JSON.stringify(manOut(standIn()))) as Record<string, unknown>;
  change(m);
  return m;
};

describe("a person's own player, told to the other phones", () => {
  it("goes over and comes back the same player, under the person's name and the seat's id, without the career's extras", () => {
    const mine = {
      ...standIn(),
      wt: 201.4,
      look: { hair: { style: "afro" as const, color: "#17120F" }, build: { arms: 1.1 } },
      cx: { f: {} } as never,
    };
    const card = manOut(mine);
    expect(JSON.stringify(card).length).toBeLessThan(900);
    const back = manIn(JSON.parse(JSON.stringify(card)), "you", "Sam")!;
    expect(back.id).toBe("you");
    expect(back.n).toBe("Sam");
    expect(back.a).toEqual(mine.a);
    expect(back.td).toEqual(mine.td);
    expect([back.j, back.p, back.ht, back.wt]).toEqual([mine.j, mine.p, mine.ht, 201]);
    expect(back.look).toEqual({ hair: { style: "afro", color: "#17120f" }, build: { arms: 1.1 } });
    expect(back.cx).toBeUndefined();
  });

  it("ratings or a size no Park player has: no man at all (he plays as the stand-in)", () => {
    const bad: ((m: Record<string, unknown>) => void)[] = [
      (m) => ((m["a"] as Record<string, number>)["iq"] = 100),
      (m) => ((m["a"] as Record<string, number>)["iq"] = 24),
      (m) => ((m["a"] as Record<string, number>)["iq"] = 80.5),
      (m) => ((m["a"] as Record<string, unknown>)["iq"] = "99"),
      (m) => delete (m["a"] as Record<string, number>)["iq"],
      (m) => ((m["a"] as Record<string, number>)["extra"] = 99),
      // Every rating allowed by itself, the whole far too good.
      (m) =>
        Object.keys(m["a"] as object).forEach((k) => ((m["a"] as Record<string, number>)[k] = 99)),
      (m) =>
        Object.keys(m["a"] as object).forEach((k) => ((m["a"] as Record<string, number>)[k] = 30)),
      (m) => ((m["td"] as Record<string, number>)["us"] = 140),
      (m) => (m["ht"] = 120),
      (m) => (m["ht"] = 40),
      (m) => (m["wt"] = 900),
      (m) => (m["p"] = "QB"),
      (m) => (m["j"] = "100"),
      (m) => (m["j"] = "<b>"),
      (m) => delete m["td"],
      (m) =>
        (m["look"] = {
          features: Object.fromEntries(
            Array.from({ length: 900 }, (_, k) => [`f${k}`, 0.123456789]),
          ),
        }),
    ];
    for (const change of bad) expect(manIn(said(change), "you", "Sam")).toBeNull();
    for (const v of [null, undefined, 7, "man", [], [1, 2], { a: null }, { __proto__: { a: 1 } }])
      expect(manIn(v, "you", "Sam")).toBeNull();
    // The best the Park makes of anybody is let in, one better is not.
    expect(PARK_PAR + GROWN.most).toBe(85);
    expect(parkOverall(manIn(said(), "you", "Sam")!)).toBe(PARK_PAR);
    expect(JSON.stringify(said()).length).toBeLessThan(MAN.text);
  });

  it("an odd piece of the look is only left out", () => {
    const m = said((x) => {
      x["look"] = {
        skin: "red",
        hair: { style: "mohawk-of-doom", color: "#AABBCC" },
        face: { style: "beard", color: "javascript:alert(1)" },
        band: { kind: "wide", color: "#00ff00" },
        goggles: "yes",
        sleeve: "both",
        tattoos: "everywhere",
        shoe: null,
        sock: "#123456",
        hand: "left",
        build: { arms: 9, legs: 1, wings: 2 },
        features: { jaw: 5, nose: -0.25, "bad key": 1 },
        script: "<script>",
      };
    });
    expect(manIn(m, "you", "Sam")!.look).toEqual({
      hair: { color: "#aabbcc" },
      face: { style: "beard" },
      band: { kind: "wide", color: "#00ff00" },
      sleeve: "both",
      shoe: null,
      sock: "#123456",
      hand: "left",
      build: { arms: 1.4, legs: 1 },
      features: { jaw: 1, nose: -0.25 },
    });
  });

  it("a computer team's man is better than the Park lets a person be, and is refused", () => {
    const best = PARK_TEAMS.flatMap((t) => t.players).sort(
      (x, y) => parkOverall(y) - parkOverall(x),
    )[0]!;
    expect(parkOverall(best)).toBeGreaterThan(PARK_PAR + GROWN.most);
    expect(manIn(JSON.parse(JSON.stringify(manOut(best))), "you", "Sam")).toBeNull();
  });

  it("a team of the friends' game: each person as himself where his phone told a player that passes, the stand-in otherwise", () => {
    const base = parkSquad();
    const mine = { ...base[2]!, j: "33", ht: 82, look: { hair: { style: "afro" as const } } };
    const team = ownMen(base, [
      JSON.parse(JSON.stringify(manOut(mine))),
      { j: "1", a: "nonsense" },
      undefined,
    ]);
    // The seat's id and name stay (clothes and the name over his head go by them); the man is his own.
    expect(team.map((p) => p.id)).toEqual(base.map((p) => p.id));
    expect(team[0]!.n).toBe(base[0]!.n);
    expect([team[0]!.j, team[0]!.ht, team[0]!.p]).toEqual(["33", 82, mine.p]);
    expect(team[0]!.a).toEqual(mine.a);
    expect(team[0]!.look).toEqual({ hair: { style: "afro" } });
    expect(team[1]).toBe(base[1]);
    expect(team[2]).toBe(base[2]);
  });
});
