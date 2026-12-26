import { describe, expect, it } from "vitest";
import { AHEAD, CONTACT, DOWN, ducks, frameAt, GAP, twoFor, type TwoEnd } from "./two-up";

const H = 3;
const end = (who: string, foe: string, x: number, y: number, ends: string, more: Partial<TwoEnd> = {}): TwoEnd => ({ who, t: 1, body: { x, y, dir: 0 }, stance: "jump", ends, foe: { id: foe, far: 1, hands: true, up: true }, by: null, ...more });
const at = (e: TwoEnd, b: readonly [number, number]) => [e.body.x + b[0], e.body.y + b[1]] as const;

describe("two men up for one ball", () => {
  it("the one who takes it is over the other, whoever of them it is", () => {
    const [r, c] = [end("wr", "cb", 0, 0, "caught"), end("cb", "wr", -0.9, 0, "robbed")];
    expect(twoFor(r, c, H)!.map((s) => [s.who, s.id])).toEqual([["wr", "twOver"], ["cb", "twUnder"]]);
    expect(twoFor(c, r, H)!.map((s) => s.who)).toEqual(["wr", "cb"]);
    expect(twoFor({ ...r, ends: "robbed" }, { ...c, ends: "caught" }, H)!.map((s) => s.who)).toEqual(["cb", "wr"]);
  });
  it("the one who knocks it away is over the other as well, with a hand of his own for it", () => {
    for (const ends of ["robbed", "short", "bobbled"]) expect(twoFor(end("wr", "cb", 0, 0, ends), end("cb", "wr", -0.9, 0, "knocked"), H)!.map((s) => [s.who, s.id])).toEqual([["cb", "twKnock"], ["wr", "twUnder"]]);
  });
  it("mossed: the loser who goes down for it falls on his back, one way or the other, and only where it is asked for", () => {
    const falls: string[] = [];
    for (let i = 0; i < 6; i++) {
      const [w, l] = twoFor(end("wr", "cb", 0, 0, "caught", { press: i / 60 }), end("cb", "wr", -0.9, 0, "robbed", { press: i / 60, after: "down" }), H, undefined, true)!;
      expect(w.id.startsWith("tw")).toBe(true);
      falls.push(l.id);
    }
    expect(falls).toEqual(["mossBack", "mossSit", "mossBack", "mossSit", "mossBack", "mossSit"]);
    // (Knocked away, nobody has been mossed.)
    expect(twoFor(end("wr", "cb", 0, 0, "robbed", { after: "down" }), end("cb", "wr", -0.9, 0, "knocked"), H, undefined, true)![1].id).not.toContain("moss");
    // (Feel A: as it always was.)
    expect(twoFor(end("wr", "cb", 0, 0, "caught"), end("cb", "wr", -0.9, 0, "robbed", { after: "down" }), H)![1].id).toBe("twUnder");
  });
  it("is made for the side the loser is on, and brings them to just touching", () => {
    for (const [x, y, flip] of [[-1, 0.2, false], [0.6, -0.3, true], [-0.4, 0.1, false]] as const) {
      const [r, c] = [end("wr", "cb", 0, 0, "caught"), end("cb", "wr", x, y, "short")], [a, b] = twoFor(r, c, H)!;
      expect([a.flip, b.flip]).toEqual([flip, flip]);
      const [p, q] = [at(r, a.bring), at(c, b.bring)];
      expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeCloseTo(GAP * H);
      expect(p[1]).toBeCloseTo(q[1]);
    }
  });
  it("from behind a man it goes over his back, and he is put right in front", () => {
    const c = end("cb", "wr", 0.2, 1.1, "short"), r = end("wr", "cb", 0, 0, "caught"), [a, b] = twoFor(r, c, H)!;
    expect([a.id, b.id]).toEqual(["twBack", "twFront"]);
    const [p, q] = [at(r, a.bring), at(c, b.bring)];
    expect(q[0] - p[0]).toBeCloseTo(0);
    expect(q[1] - p[1]).toBeCloseTo(AHEAD * H);
    expect(twoFor({ ...r, ends: "robbed" }, { ...c, body: { x: 0, y: -0.8, dir: 0 }, ends: "knocked" }, H)!.map((s) => s.id)).toEqual(["dfBehind", "twFront"]);
  });
  it("never brings anybody further than he may be, and lets it be when they aren't at it together", () => {
    const two = (y: number) => twoFor(end("wr", "cb", 0, 0, "caught"), end("cb", "wr", -0.84, y, "robbed"), H);
    expect(two(1)!.every((s) => Math.hypot(...s.bring) <= 0.6 + 1e-9)).toBe(true);
    expect(two(2.2)).toBeNull();
  });
  it("facing each other, the loser's near side is the other one", () => {
    expect(twoFor(end("wr", "cb", 0, 0, "caught"), end("cb", "wr", -0.9, 0, "robbed", { body: { x: -0.9, y: 0, dir: Math.PI } }), H)!.map((s) => s.flip)).toEqual([false, true]);
  });
  it("is nothing for a man on his feet, or when nobody takes it", () => {
    expect(twoFor(end("wr", "cb", 0, 0, "caught"), end("cb", "wr", -0.9, 0, "robbed", { stance: "run" }), H)).toBeNull();
    expect(twoFor(end("wr", "cb", 0, 0, "short"), end("cb", "wr", -0.9, 0, "short"), H)).toBeNull();
  });
  it("a man on his feet ducks under one who goes over him, and looks after him to the side he is on", () => {
    const up = (x: number, h = 1.2) => ({ body: { x, y: 0.3, up: h }, stance: "jump" }), him = { x: 0, y: 0, dir: 0, speed: 1 };
    expect([ducks(up(0.5), him, H)?.flip, ducks(up(-0.5), him, H)?.flip]).toEqual([true, false]);
    expect([ducks(up(2), him, H), ducks(up(0.5, 0.4), him, H), ducks(up(0.5), { ...him, speed: 6 }, H)]).toEqual([null, null, null]);
  });
  it("pressed very late, he comes in partway and is never hurried past what an arm can do", () => {
    for (const lead of [0.02, 0.06, 0.1, 0.2]) {
      for (const [id, most] of [["twOver", 2], ["dfCross", 1.4]] as const) {
        for (let t = lead; t > 1 / 60; t -= 1 / 60) expect(frameAt(t - 1 / 60, lead, id) - frameAt(t, lead, id)).toBeLessThanOrEqual(most / 2 + 1e-9);
      }
    }
    expect(frameAt(0.06, 0.06)).toBeCloseTo(4.4);
    expect(frameAt(0, 0.06)).toBe(CONTACT);
  });
  it("lands him when the game does, early in his jump or late, and goes on at real speed from there", () => {
    for (const down of [0.2, 0.3, 0.45]) {
      expect(frameAt(-down, 0.2, "", down)).toBeCloseTo(DOWN);
      expect(frameAt(-down - 0.1, 0.2, "", down)).toBeCloseTo(DOWN + 3);
      let was = frameAt(0, 0.2, "", down);
      for (let t = 1 / 60; t < 1; t += 1 / 60) {
        const f = frameAt(-t, 0.2, "", down);
        expect(f).toBeGreaterThan(was);
        expect(f - was).toBeLessThanOrEqual(0.8 + 1e-9);
        was = f;
      }
    }
  });
  it("both are at the same frame at the contact, whenever they pressed, and run on at real speed", () => {
    for (const lead of [0.15, 0.27, 0.45]) {
      expect(frameAt(lead, lead)).toBeCloseTo(0);
      expect(frameAt(0, lead)).toBe(CONTACT);
      expect(frameAt(-0.3, lead)).toBeCloseTo(17);
    }
  });
});
