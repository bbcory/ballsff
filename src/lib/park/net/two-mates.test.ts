import { describe, expect, it } from "vitest";
import { playMates } from "../../../../scripts/park/two-mates";

describe("TWO ON TWO for two friends on two pretend phones", () => {
  it("plays a drive to its end, both phones say the same of it, and the friend's phone plays exactly the first one's downs", () => {
    for (const [seed, ms] of [[3, 30], [3, 100], [5, 100], [8, 150]] as const) {
      const r = playMates({ seed, ms, lost: 0.03 });
      expect(r.over, `seed ${seed}, ${ms} ms`).toBe(true);
      expect(r.same, `seed ${seed}, ${ms} ms`).toBe(true);
      expect(r.downs).toBeGreaterThan(0);
      expect(r.checked).toBeGreaterThan(5);
      expect(r.wrong, `seed ${seed}, ${ms} ms`).toBe(0);
      expect(r.left, `seed ${seed}, ${ms} ms`).toBe(0);
    }
  }, 120_000);
  it("the second receiver is the friend's: his stick moves him on the phone that runs the down, and his press counts on the step his screen showed", () => {
    let steered = 0, presses = 0, old = 0, his = 0;
    for (const seed of [3, 4, 5, 6]) {
      const r = playMates({ seed, ms: 100, lost: 0.03 });
      (steered += r.steered), (presses += r.ages.length), (old += r.old), (his += r.his);
      // (At 100 ms each way his picture is a fifth of a second behind; a press is that old when it arrives, and is put back there.)
      expect(Math.max(0, ...r.ages)).toBeLessThanOrEqual(30);
      expect(r.behindMost).toBeLessThan(40);
    }
    expect(steered).toBeGreaterThan(500);
    expect(his).toBeGreaterThan(0);
    expect(presses).toBeGreaterThan(0);
    expect(old).toBe(0);
  }, 120_000);
  it("a drive that is stopped and one that is picked off end the same on both phones, with every down in between", () => {
    // (Whichever of these drives end so: that hangs on how the passer and the corners play.)
    const all = ([1, 2, 3, 4, 5, 6] as const).flatMap((seed) => (["slow", "still"] as const).map((how) => playMates({ seed, ms: 100, lost: 0.03, how })));
    for (const r of all) expect([r.same, r.wrong]).toEqual([true, 0]);
    const stopped = all.filter((r) => r.drive[0].over === "stopped");
    expect(stopped.length).toBeGreaterThan(0);
    for (const r of stopped) expect(r.downs).toBe(4);
    expect(all.some((r) => r.drive[0].over === "picked")).toBe(true);
  }, 120_000);
  it("the friend's phone is put away for five seconds: the game stands, and goes on to the same end when it is back", () => {
    const frames: number[] = [];
    const r = playMates({ seed: 4, ms: 100, lost: 0.03, away: [200, 500], each: (phones) => void frames.push(phones[0]!.sim?.part === "host" ? phones[0]!.sim.rows.length : -1) });
    expect(r.over && r.same).toBe(true);
    expect(r.wrong).toBe(0);
    // (Two seconds unheard and it stands: no step from then until he is back.)
    expect(frames[499]).toBe(frames[340]);
    // (Then it goes on: this down's steps, or already the next one's, which count from the start.)
    expect(new Set(frames.slice(505, 561)).size).toBeGreaterThan(20);
  }, 60_000);
  it("the friend's field is still loading for four seconds: nothing is snapped until he can see it, and he is not taken to be gone", () => {
    let early = 0, waited = false;
    const r = playMates({ seed: 4, ms: 100, lost: 0.03, each: (phones, now) => {
      phones[1]!.game.dark = now < 4000;
      if (now >= 4000) return;
      const s = phones[0]!.sim;
      if (s?.part === "host") early = Math.max(early, s.rows.length);
      if (now > 1000) waited ||= phones[0]!.game.view().waiting;
    } });
    expect([early <= 20, waited, r.over, r.same, r.wrong]).toEqual([true, true, true, true, 0]);
  }, 60_000);
  it("a friend's phone that says for ever that its field is loading holds nobody longer than a minute", () => {
    let from = -1;
    const r = playMates({ seed: 4, ms: 100, lost: 0.03, each: (phones, now) => {
      phones[1]!.game.dark = true;
      if (from < 0 && phones[0]!.sim?.part === "host" && phones[0]!.sim.rows.length > 5) from = now;
    } });
    expect(from).toBeGreaterThan(55_000);
    expect(from).toBeLessThan(63_000);
    expect([r.over, r.same]).toEqual([true, true]);
  }, 120_000);
  it("a friend who leaves while his field is still loading: the other plays with the computer, as at any other moment", () => {
    let alone = -1, words = true;
    const r = playMates({ seed: 4, ms: 100, lost: 0.03, how: "slow", bye: [150, 1], each: (phones, now) => {
      phones[1]!.game.dark = true;
      const g = phones[0]!.game;
      if (g.alone && alone < 0) alone = now;
      if (g.alone && g.view().waiting) words = false;
    } });
    expect(alone).toBeGreaterThan(0);
    // (Said after 150 pictures, two and a half seconds.)
    expect(alone).toBeLessThan(3200);
    expect([words, r.drive[0].over !== null]).toEqual([true, true]);
  }, 60_000);
  it("one leaves for good in the middle of a down: the other plays the drive to its end with the computer as the second receiver", () => {
    for (const who of [0, 1] as const) {
      const stays = 1 - who;
      let alone = -1, steered = 0, downs = 0, last: unknown = null;
      const r = playMates({
        seed: 4, ms: 100, lost: 0.03, how: "slow", bye: [150, who],
        each: (phones, now) => {
          const p = phones[stays]!, s = p.sim;
          if (p.game.alone && alone < 0) alone = now;
          if (!p.game.alone || !s) return;
          expect(s.part).toBe("host");
          expect(p.game.view().waiting).toBe(false);
          if (s !== last) (last = s), downs++;
          // (His stick is nobody's any more, and still the second receiver runs: the computer has him.)
          if (s.phase === "live" && !s.end && (s.far[0] || s.far[1])) steered++;
        },
      });
      // (Told within a moment of his leaving, at 100 ms each way.)
      expect(alone).toBeGreaterThan(0);
      expect(alone).toBeLessThan((150 / 60) * 1000 + 600);
      expect(r.drive[stays]!.over, `seat ${stays} stays`).toBeTruthy();
      expect(steered).toBe(0);
      expect(downs).toBeGreaterThan(1);
    }
  }, 120_000);
  it("a friend who is simply not heard any more is taken to be gone after twenty seconds, not before", () => {
    let at = -1;
    playMates({ seed: 4, ms: 100, lost: 0, how: "slow", away: [150, 99999], most: 60 * 40, each: (phones, now) => void (phones[0]!.game.alone && at < 0 && (at = now)) });
    expect(at).toBeGreaterThan(2500 + 19_000);
    expect(at).toBeLessThan(2500 + 21_500);
  }, 120_000);
  it("on a perfect line the friend's phone is three steps behind and nothing is ever played again for nothing", () => {
    const r = playMates({ seed: 3, ms: 0, lost: 0 });
    expect(r.over && r.same).toBe(true);
    expect(r.wrong).toBe(0);
    expect(r.behindMost).toBeLessThanOrEqual(6);
  }, 60_000);
});

describe("the maker's game counts: fifteen seconds gone", () => {
  it.each([["the friend", 1], ["the maker", 0]] as const)("%s is put away: nobody takes the game over, the maker's drive never goes back, and both end the same", (_, who) => {
    let most = 0, dropped = 0, alone = false;
    const r = playMates({ seed: 4, ms: 100, lost: 0.03, who, away: [600, 1500], each: (phones) => {
      const d = phones[0]!.game.view();
      alone ||= d.alone || phones[1]!.game.view().alone;
      const n = d.drive.n * 1000 + d.drive.tds * 10 + d.drive.down;
      if (n < most) dropped++;
      most = Math.max(most, n);
    } });
    expect([alone, dropped, r.over, r.same, r.wrong]).toEqual([false, 0, true, true, 0]);
  }, 120_000);
});

describe("a drive that ended while the two were apart", () => {
  it("the line down half a minute and more: once it is back both phones have the maker's end, whoever's line it was", () => {
    for (const seed of [4, 5, 6])
      for (const who of [[0], [1]]) {
        let apart: string | null = null, maker: string | null = null;
        const r = playMates({ seed, ms: 100, lost: 0.03, cut: [300, 6000, who], most: 60 * 200, each: (phones, now) => {
          const [m, f] = [phones[0]!.game, phones[1]!.game];
          if (now < (5990 / 60) * 1000) (apart = m.alone && f.alone ? "apart" : apart), (maker = m.drive.over ? JSON.stringify(m.drive) : null);
        } });
        const note = `seed ${seed}, line ${who}`;
        expect([apart, maker !== null], note).toEqual(["apart", true]);
        expect([r.over, r.same, JSON.stringify(r.drive[0])], note).toEqual([true, true, maker]);
      }
  }, 120_000);
});

describe("a maker really gone joins the friend's game", () => {
  it("put away for twenty-five seconds: the friend goes on, and when the maker is back the two play the friend's drive, he running it", () => {
    for (const seed of [4, 5]) {
      let alone = false, shared: number[] | null = null;
      const r = playMates({ seed, ms: 100, lost: 0.03, who: 0, away: [200, 1700], each: (phones) => {
        const [m, f] = [phones[0]!.game, phones[1]!.game];
        alone ||= f.view().alone;
        if (!f.view().alone && alone && !m.view().alone) shared = [m.seat, f.seat];
      } });
      expect([alone, shared, r.over, r.same, r.wrong], `seed ${seed}`).toEqual([true, [1, 0], true, true, 0]);
    }
  }, 120_000);
});
