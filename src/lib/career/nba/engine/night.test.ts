import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { CareerGame, type GameTune } from "./game";
import { askFor } from "./made-up";
import { heldScore, keepNight, keptNight, nightOf, reopen, type Night } from "./night";
import { finishNight } from "@/components/career/nba/engine/finish";

const kept = new Map<string, string>();
globalThis.localStorage ??= { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } as Storage;

/** Where the night stands, for checking two are the same. */
const stands = (g: CareerGame) => ({ box: g.eng.sides.map((s) => [s.score, s.st.map((r) => [...r])]), left: g.eng.left, per: g.eng.per, grade: [g.grader.total, g.grader.plays, g.grader.notes.length], mine: { ...g.byHand }, now: g.now && { ...g.now }, floor: g.hoop && [g.hoop.print(), g.hoop.gclock, [...g.hoop.score], [...g.hoop.fouls]] });
/** A thumb plays; at the `at`-th step the app is closed and opened again from what was written down. */
function play(tune: GameTune, seed: number, mode: "full" | "moments", at = -1, shift = false) {
  let g = new CareerGame(askFor(mode, seed), tune);
  const rng = makeRng(seed + 5);
  let steps = 0;
  let reopened = false;
  let sims = 0;
  while (g.carry()) {
    if (shift && sims++ === 1) {
      g.simShift();
      continue;
    }
    let t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
    for (;;) {
      t.press();
      steps++;
      if (g.tick()) break;
      if (steps === at) {
        const was = stands(g);
        const kept = JSON.parse(JSON.stringify({ ask: g.ask, tune: g.tune, log: g.log }));
        g = new CareerGame(kept.ask, kept.tune);
        g.again(kept.log);
        // (What was pressed for the step still to come is lost with the app.)
        expect(stands(g)).toEqual(was);
        // (The card he comes back to reads the floor's score, not the one before the stretch.)
        expect(g.nowShows().line.min).toBeLessThanOrEqual(Math.ceil((Math.min(g.eng.per, 4) + 1) * (g.plen / 60)) + 10);
        expect(g.nowShows().score).toEqual([g.hoop!.score[g.side], g.hoop!.score[1 - g.side]]);
        t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
        reopened = true;
      }
    }
    g.settle();
  }
  return { g, steps, reopened };
}

describe("a career game reopened in the middle", () => {
  const all: GameTune = { arcade: true, sharp: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true };
  for (const [name, tune, mode] of [["every shift", all, "full"], ["moments", all, "moments"], ["old look", {}, "moments"]] as const) {
    it(`${name}: stands exactly where it was, and plays on to the end`, () => {
      const whole = play(tune, 7, mode);
      for (const share of [0.15, 0.6, 0.93]) {
        const r = play(tune, 7, mode, Math.floor(whole.steps * share));
        expect(r.reopened).toBe(true);
        expect(r.g.eng.done).toBe(true);
      }
    }, 120_000);
  }

  for (const [name, mode] of [["every shift", "full"], ["moments", "moments"]] as const) {
    it(`${name}: presses that no longer make the same game give way to the saved score, clock and box`, () => {
      const g = new CareerGame(askFor(mode, 7), all);
      const rng = makeRng(12);
      g.carry();
      let t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
      for (let steps = 0, stretches = 0; stretches < 2 || steps < (mode === "full" ? 900 : 90); ) {
        t.press();
        steps++;
        if (!g.tick()) continue;
        g.settle();
        stretches++;
        steps = 0;
        expect(g.carry()).toBe(true);
        t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
      }
      const kept = JSON.parse(JSON.stringify({ of: "x", ask: g.ask, tune: g.tune, log: g.log, stand: g.stand() })) as Night;
      // (As if the rules had moved on: half of what was pressed is not there.)
      for (const e of kept.log) if (e[0] === "steps") e[2].splice(0, Math.ceil(e[2].length / 2));
      const work = reopen(kept, () => new CareerGame(kept.ask, kept.tune));
      let r = work.next();
      while (!r.done) r = work.next();
      const back = r.value!;
      expect(back.log[0]![0]).toBe("stand");
      const was = kept.stand;
      expect([back.hoop!.score[0], back.hoop!.score[1]]).toEqual(was.eng.sides.map((s) => s["score"]));
      expect(back.hoop!.gclock / 60).toBeCloseTo(was.eng.game["left"] as number, 1);
      expect(back.eng.sides.map((s) => s.st)).toEqual(was.eng.sides.map((s) => s["st"]));
      expect(back.grader.total).toBe(was.grade["total"]);
      // And it can be left and reopened again, and plays to the end with every minute counted.
      const twice = new CareerGame(back.ask, back.tune);
      twice.again(JSON.parse(JSON.stringify(back.log)));
      expect(stands(twice)).toEqual(stands(back));
      do {
        t = new WholeThumb(back.hoop!, back.side, rng, "ordinary", "ordinary");
        do t.press();
        while (!back.tick());
        back.settle();
      } while (back.carry());
      expect(back.eng.done).toBe(true);
      for (const s of back.eng.sides) {
        expect(s.st.reduce((a, row) => a + row[2]!, 0)).toBe(s.score);
        expect(Math.round(s.st.reduce((a, row) => a + row[1]!, 0) / 60)).toBe(240 + Math.max(0, back.eng.per - 3) * 25);
      }
    }, 120_000);
  }

  it("a long night is written down as it goes: little is kept, little is played again, and it stands exactly where it was", () => {
    for (const [tune, mode] of [[all, "full"], [{}, "full"]] as const) {
      const g = new CareerGame(askFor(mode, 7), tune);
      const rng = makeRng(12);
      let steps = 0;
      let due = 5000;
      let checked = 0;
      let most = 0;
      let size = 0;
      while (g.carry()) {
        const t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
        do {
          t.press();
          let over = g.tick();
          if (over) break;
          if (++steps >= due) {
            due = steps + 5000;
            const text = JSON.stringify({ log: g.log, stand: g.stand() });
            size = Math.max(size, text.length);
            const kept = JSON.parse(text) as { log: CareerGame["log"] };
            most = Math.max(most, kept.log.reduce((a, e) => a + (e[0] === "steps" ? e[1] : 0), 0));
            const back = new CareerGame(g.ask, g.tune);
            back.again(kept.log);
            expect(stands(back)).toEqual(stands(g));
            // (And goes on the same as the one never left: what is pressed there is pressed here, across the next writing down.)
            if (checked % 3 === 0) {
              for (let i = 0; i < 9000; i++) {
                const had = g.hoop!.inputs.length;
                t.press();
                for (const inp of g.hoop!.inputs.slice(had)) {
                  const same: typeof inp = [back.hoop!.n, inp[1], inp[2], inp[3], inp[4]];
                  back.hoop!.inputs.push(same);
                  back.hoop!.apply(same);
                }
                over = g.tick();
                expect(back.tick()).toBe(over);
                steps++;
                if (over) break;
              }
              expect(stands(back)).toEqual(stands(g));
            }
            checked++;
            if (over) break;
          }
        } while (true);
        g.settle();
      }
      console.log("SNAP", mode, steps, checked, most, size);
      expect(checked).toBeGreaterThan(2);
      expect(most).toBeLessThanOrEqual(4800);
    }
  }, 600_000);

  it("a half-played night that is simmed is finished from where it stands", () => {
    const g = new CareerGame(askFor("full", 7), all);
    const rng = makeRng(12);
    g.carry();
    const t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
    for (let i = 0; i < 6000; i++) {
      t.press();
      if (g.tick()) break;
    }
    const was = g.nowShows();
    keepNight(nightOf(g.ask), g);
    expect(heldScore(g.ask)).toEqual(was.score);
    const done = finishNight(g.ask)!;
    expect(done.result.score[0]).toBeGreaterThanOrEqual(was.score[0]);
    expect(done.result.score[1]).toBeGreaterThanOrEqual(was.score[1]);
    expect(done.result.stats["pts"]).toBeGreaterThanOrEqual(was.line.pts);
  }, 120_000);

  it("a shift that was simmed is simmed the same when reopened", () => {
    const whole = play(all, 8, "full", -1, true);
    const r = play(all, 8, "full", Math.floor(whole.steps * 0.8), true);
    expect(r.reopened).toBe(true);
  }, 120_000);
});

describe("a night kept from before the newer rules", () => {
  const before: GameTune = { arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true };
  const rules = (g: CareerGame) => {
    const o = (g.hoop as unknown as { opts: { lateWise?: boolean; arcade?: { aim?: boolean }; career?: { tough?: number; stopper?: boolean } } }).opts;
    return [!!o.lateWise, !!o.arcade?.aim, o.career?.tough !== undefined, !!(g.eng as unknown as { whole?: boolean }).whole];
  };
  for (const [name, tune, has] of [["a new game", { ...before, sharp: true }, true], ["one kept without the mark", before, false]] as const) {
    it(`${name} ${has ? "has" : "has none of"} them, closed and opened again`, () => {
      const g = new CareerGame(askFor("full", 7), tune);
      expect(g.carry()).toBe(true);
      for (let i = 0; i < 200; i++) g.tick();
      expect(rules(g)).toEqual([has, has, has, has]);
      keepNight(nightOf(g.ask), g);
      const night = JSON.parse(JSON.stringify(keptNight(nightOf(g.ask)))) as Night;
      const work = reopen(night, () => new CareerGame(night.ask, night.tune));
      let r = work.next();
      while (!r.done) r = work.next();
      expect(rules(r.value!)).toEqual([has, has, has, has]);
      // (By its presses, not set down from the score; and what is compared for that has no key the older app never wrote.)
      expect(r.value!.log[0]![0]).not.toBe("stand");
      expect("whole" in (r.value!.stand().eng.game as object)).toBe(has);
    }, 60_000);
  }
});
