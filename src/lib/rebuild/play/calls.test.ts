/** Jump In play calling: the playbook, suggested plays, the defense keying on repeats, and changes at the line. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { autoDepth, lineupFrom } from "../depth";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { fits, keyOn, quickChecks, readDepth, runThreat, suggestLooks, suggestPlays } from "./ai";
import { ALL_LOOKS, ALL_PLAYS, callCode, callFor, CATS, DEF_LOOKS, FIELD_W, flipPlay, FORMS, formOf, hotFor, HOT_ROUTES, motionsFor, readCall, routesOf, SLOTS, spotsOf, type Call, type Play } from "./design";
import { acceptInput, applySnapshot, makeMirror, snapshotOf, type NetInput } from "./net";
import { botStep, PlaySim, replayDown, runBot, type PlayOptions } from "./sim";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const P = (id: string) => ALL_PLAYS.find((p) => p.id === id) as Play;
const opts = (over: Partial<PlayOptions> = {}): PlayOptions => ({ off: L(6), def: L(20), play: P("slants"), look: "man", los: 40, rng: makeRng(9), ...over });
const wire = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe("the playbook", () => {
  it("has real variety in every section and every formation, with unique ids and names", () => {
    expect(ALL_PLAYS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(ALL_PLAYS.map((p) => p.id)).size).toBe(ALL_PLAYS.length);
    expect(new Set(ALL_PLAYS.map((p) => p.name)).size).toBe(ALL_PLAYS.length);
    for (const c of CATS) expect(ALL_PLAYS.filter((p) => p.cat === c.k).length).toBeGreaterThanOrEqual(8);
    for (const f of FORMS) expect(ALL_PLAYS.filter((p) => formOf(p).id === f.id).length).toBeGreaterThanOrEqual(3);
  });

  it("lines everybody up on the field with nobody on top of anybody, both ways round", () => {
    for (const p0 of ALL_PLAYS)
      for (const p of [p0, flipPlay(p0)]) {
        const at = SLOTS.map((s) => spotsOf(p)[s]);
        for (const [x] of at) expect(x > 1 && x < FIELD_W - 1).toBe(true);
        at.forEach((a, i) => at.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(1.2)));
        for (const look of ALL_LOOKS) {
          const s = new PlaySim(opts({ play: p, look }));
          const d = s.ents.filter((e) => e.side === "d");
          expect(d).toHaveLength(11);
          d.forEach((a, i) => d.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y), `${p.id} ${look} ${a.role} ${b.role}`).toBeGreaterThan(0.9)));
        }
      }
  });

  it("every play ends in a real result against every coverage, and flipping twice is the same play", () => {
    let n = 1;
    for (const p of ALL_PLAYS) {
      expect(flipPlay(flipPlay(p))).toEqual({ ...p, flip: false });
      for (const look of ALL_LOOKS) {
        const r = runBot(opts({ play: n % 2 ? p : flipPlay(p), look, rng: makeRng(n++) }));
        expect(Number.isFinite(r.yards)).toBe(true);
        expect(r.note).not.toBe("");
      }
    }
  }, 60_000);

  it("new plays are in the same range as the ones before them: none is free yards, none is useless", () => {
    const avg = (p: Play) => {
      let t = 0;
      for (let k = 0; k < 96; k++) {
        const r = runBot({ off: L(k % 32), def: L((k * 5 + 7) % 32), play: p, look: DEF_LOOKS[k % 4]!, los: 30, rng: makeRng(k * 131 + 7) });
        t += r.kind === "pass" || r.kind === "run" || r.kind === "sack" ? r.yards : 0;
      }
      return t / 96;
    };
    for (const p of ALL_PLAYS.filter((x) => x.form)) {
      const y = avg(p);
      expect(y, p.id).toBeGreaterThan(0.8);
      // (A deep shot against no deep help is a big play when it hits: 18, not 16, since open men catch the ball.)
      expect(y, p.id).toBeLessThan(18);
    }
  }, 60_000);

  it("a sneak on short yardage almost always gets it", () => {
    let got = 0;
    for (let k = 0; k < 60; k++) if (runBot({ off: L(k % 32), def: L((k * 5 + 7) % 32), play: P("sneak"), look: DEF_LOOKS[k % 4]!, los: 50, rng: makeRng(k + 1) }).yards >= 1) got++;
    expect(got).toBeGreaterThan(52);
  });
});

describe("suggested plays", () => {
  const every = function* () {
    for (const look of [null, ...DEF_LOOKS])
      for (let down = 1; down <= 4; down++)
        for (const togo of [1, 2, 4, 8, 15])
          for (const yl of [2, 20, 50, 80, 92, 98]) yield { down, togo: Math.min(togo, 100 - yl), yl, look };
  };

  it("always six different plays that fit, each with a short reason, and a mix of run and pass", () => {
    let i = 0;
    const seen = new Set<string>();
    for (const s of every()) {
      const out = suggestPlays({ ...s, history: [], off: L(6), def: L(20) }, makeRng(++i));
      expect(out).toHaveLength(6);
      expect(new Set(out.map((x) => x.play.id)).size).toBe(6);
      for (const x of out) {
        seen.add(x.play.id);
        expect(fits(x.play, s.togo, s.yl)).toBe(true);
        expect(x.why.length).toBeGreaterThan(8);
        expect(x.why.length, x.why).toBeLessThanOrEqual(64);
        if (100 - s.yl < 22) expect(x.play.cat).not.toBe("deep");
        // A reason that names the marker has to be true.
        const m = /breaks at (\d+), past the marker/.exec(x.why);
        if (m) expect(readDepth(x.play)).toBeGreaterThanOrEqual(s.togo);
      }
      expect(out.some((x) => x.play.kind !== "run")).toBe(true);
      if (s.togo < 12) expect(out.some((x) => x.play.kind === "run")).toBe(true);
    }
    // Across a season of downs most of the book comes up.
    expect(seen.size).toBeGreaterThan(ALL_PLAYS.length * 0.75);
  });

  it("answers what the defense shows and what it has seen", () => {
    const sit = { down: 1, togo: 10, yl: 40, history: [] as string[] };
    expect(suggestPlays({ ...sit, look: "blitz" }, makeRng(1)).filter((x) => x.why.startsWith("Blitz look")).length).toBeGreaterThanOrEqual(2);
    expect(suggestPlays({ ...sit, look: "deep" }, makeRng(1))[0]?.play.kind).toBe("run");
    expect(suggestPlays({ ...sit, history: ["slants", "iz", "slants"] }, makeRng(1)).some((x) => x.play.id === "sluggo")).toBe(true);
    expect(suggestPlays({ ...sit, down: 3, togo: 1 }, makeRng(1))[0]?.play.id).toBe("sneak");
    // A play they're waiting for is never suggested.
    for (let k = 0; k < 40; k++) expect(suggestPlays({ ...sit, history: ["slants", "slants", "slants"] }, makeRng(k)).some((x) => x.play.id === "slants")).toBe(false);
  });

  it("checks at the line are four different plays and never the one already called", () => {
    for (let k = 0; k < 40; k++) {
      const out = quickChecks({ down: 1 + (k % 3), togo: 3 + (k % 9), yl: 10 + k * 2, history: [], look: DEF_LOOKS[k % 4]! }, P("curls"), makeRng(k));
      expect(new Set(out.map((x) => x.play.id)).size).toBe(4);
      expect(out.some((x) => x.play.id === "curls")).toBe(false);
      expect(out.some((x) => x.play.kind === "run")).toBe(true);
    }
  });

  it("suggests three coverages with reasons, for the situation", () => {
    for (const s of every()) {
      const out = suggestLooks({ ...s, recent: [] });
      expect(new Set(out.map((x) => x.look)).size).toBe(3);
      for (const x of out) expect(x.why.length).toBeLessThanOrEqual(64);
    }
    expect(suggestLooks({ down: 3, togo: 1, yl: 50, recent: [] })[0]?.look).toBe("box");
    expect(["deep", "cover2"]).toContain(suggestLooks({ down: 3, togo: 14, yl: 50, recent: [] })[0]?.look);
    expect(suggestLooks({ down: 1, togo: 10, yl: 50, recent: Array.from({ length: 6 }, () => ({ run: true, yards: 5 })) })[0]?.look).toBe("box");
  });
});

describe("the defense remembers", () => {
  it("keys harder the more a play is called, and forgets when it isn't", () => {
    const p = P("curls");
    expect(keyOn([], p)).toBe(0);
    expect(keyOn(["iz", "curls"], p)).toBe(0);
    expect(keyOn(["curls"], p)).toBe(1);
    expect(keyOn(["curls", "iz", "curls"], p)).toBe(2);
    expect(keyOn(["curls", "curls", "curls", "curls"], p)).toBe(3);
    expect(keyOn([...Array.from({ length: 10 }, () => "iz"), "curls", "curls", "curls"], p)).toBe(0);
    // Turning it around doesn't fool anyone; running every down is noticed whichever run it is.
    expect(keyOn(["curls", "curls"], flipPlay(p))).toBe(2);
    expect(keyOn(["iz", "duo", "toss", "dive", "power", "stretch"], P("counter"))).toBe(1);
    expect(runThreat(["iz", "duo", "toss", "dive", "power", "stretch"])).toBeGreaterThan(runThreat(["curls", "curls", "slants", "mesh", "drive", "stick"]));
  });

  it("the same run called over and over gets stuffed; the same throw to the same man gets jumped", () => {
    const run = (key: number) => {
      let t = 0;
      let n = 0;
      for (const id of ["iz", "power", "duo", "stretch", "toss"]) for (const look of DEF_LOOKS) for (let k = 0; k < 24; k++, n++) t += runBot({ off: L(k % 32), def: L((k * 5 + 7) % 32), play: P(id), look, los: 30, rng: makeRng(n + 1), key }).yards;
      return t / n;
    };
    expect(run(3)).toBeLessThan(run(0) - 1);
    // Force every throw to the first read.
    const forced = (key: number) => {
      let t = 0;
      let n = 0;
      for (const id of ["curls", "comebacks", "dagger", "slants", "stick"])
        for (const look of DEF_LOOKS)
          for (let k = 0; k < 24; k++, n++) {
            const s = new PlaySim({ off: L(k % 32), def: L((k * 5 + 7) % 32), play: P(id), look, los: 30, rng: makeRng(n + 1), key });
            s.snap();
            for (let i = 0; i < 900 && !s.result; i++) {
              const r = s.targets.find((e) => e.role === s.o.play.read)!;
              if (s.phase === "live" && s.t > 1.2 && (s.rings[r.id] === 2 || s.t > 2.4)) s.throwTo(r.id, 0.25);
              s.step();
            }
            t += s.result?.kind === "pass" || s.result?.kind === "sack" ? s.result.yards : 0;
          }
      return t / n;
    };
    expect(forced(3)).toBeLessThan(forced(0) - 0.8);
  }, 60_000);

  it("with no history a down is exactly what it was without the memory at all", () => {
    for (const id of ["slants", "iz", "mills", "rbscreen"]) expect(runBot(opts({ play: P(id), seen: [], rng: makeRng(4) }))).toEqual(runBot(opts({ play: P(id), rng: makeRng(4) })));
  });
});

describe("changes at the line", () => {
  it("a call survives the trip to the other phone as one short string", () => {
    const c: Call = { play: flipPlay(P("bunchcorner")), motion: "slotin", protect: "back", hot: { WR1: "go", WR2: "slant", SLOT: "comeback", TE: "wheel", RB: "block" } };
    const code = callCode(c);
    expect(code.length).toBeLessThanOrEqual(40);
    expect(readCall(code)).toEqual(c);
    for (const p of ALL_PLAYS) for (const q of [p, flipPlay(p)]) expect(readCall(callCode(callFor(q)))?.play).toEqual(q.flip ? q : p);
    // A plain play id is a call (that's what older phones send), and rubbish isn't.
    expect(readCall("mesh")?.play.id).toBe("mesh");
    expect(readCall("nope.f")).toBeNull();
    expect(readCall("mesh.f.zzz.zzz.9z8!")).toEqual({ ...callFor(flipPlay(P("mesh"))) });
  });

  it("protection keeps men in, hot routes win over it, and a run ignores both", () => {
    expect(routesOf({ ...callFor(P("curls")), protect: "back" }).RB).toBeUndefined();
    const max = routesOf({ ...callFor(P("curls")), protect: "max", hot: { TE: "drag" } });
    expect(max.RB).toBeUndefined();
    expect(max.TE?.name).toBe("Drag");
    expect(routesOf({ ...callFor(P("iz")), hot: { WR1: "go" } })).toEqual({});
    for (const s of SLOTS) for (const h of hotFor(s)) expect(HOT_ROUTES).toContain(h);
  });

  it("keeping the back in buys time against a blitz", () => {
    const sacks = (protect: Call["protect"]) => {
      let n = 0;
      for (let k = 0; k < 160; k++) {
        const s = new PlaySim({ off: L(k % 32), def: L((k * 5 + 7) % 32), play: P("mills"), call: { ...callFor(P("mills")), protect }, look: "blitz", los: 30, rng: makeRng(k + 1) });
        s.snap();
        for (let i = 0; i < 60 * 3.2 && !s.result; i++) s.step();
        if (s.result?.kind === "sack") n++;
      }
      return n;
    };
    expect(sacks("max")).toBeLessThan(sacks("base"));
  });

  it("an audible changes the play on the same down: new routes, new formation, the coverage stays, and it replays", () => {
    const o = () => opts({ play: P("curls"), look: "man", rng: makeRng(12) });
    const s = new PlaySim(o());
    const s1 = s.at("d", "S1");
    s.control(s1.id);
    s.moveDef(1, 0);
    for (let i = 0; i < 20; i++) s.step();
    s.moveDef(0, 0);
    const walked = s1.x;
    expect(s.audible(callCode({ ...callFor(P("sail")), hot: { WR1: "go" } }))).toBe(true);
    expect(s.o.play.id).toBe("sail");
    expect(s.o.look).toBe("man");
    expect(s.routes.WR1?.name).toBe("Go");
    expect([s.at("o", "TE").x, s.at("o", "TE").y]).toEqual(spotsOf(P("sail")).TE);
    // Man defenders line up on their men again; one a person walked somewhere stays there.
    expect(Math.abs(s.at("d", "CB3").x - s.at("o", "SLOT").x)).toBeLessThan(2.6);
    expect(s1.x).toBe(walked);
    s.snap();
    // Too late to change it now.
    expect(s.audible("mesh")).toBe(false);
    expect(s.o.play.id).toBe("sail");
    for (let i = 0; i < 900 && !s.result; i++) {
      botStep(s);
      s.step();
    }
    expect(replayDown(o(), wire(s.inputs)).result).toEqual(s.result);
  });

  it("checking from a run to a pass and back leaves nothing behind", () => {
    const s = new PlaySim(opts({ play: P("iz"), look: "zone" }));
    s.audible("curls");
    expect(s.runner).toBeUndefined();
    expect(s.targets).toHaveLength(5);
    expect(s.ents.every((e) => !e.blk && !e.eng)).toBe(true);
    s.audible("iz");
    expect(s.runner?.role).toBe("RB");
    expect(s.targets).toHaveLength(0);
    s.snap();
    for (let i = 0; i < 900 && !s.result; i++) (botStep(s), s.step());
    expect(["run", "fum"]).toContain(s.result?.kind);
  });

  it("sending a man in motion early tells you man or zone, then he gets set and you still have the snap", () => {
    for (const look of ["man", "zone"] as const) {
      const s = new PlaySim(opts({ look }));
      expect(s.sendMotion("slot")).toBe(true);
      expect(s.audible("mesh")).toBe(false); // not while he's moving
      for (let i = 0; i < 400 && s.phase === "motion"; i++) s.step();
      expect(s.phase).toBe("pre");
      expect(s.tell).toMatchObject({ slot: "SLOT", man: look === "man" });
      const slot = s.at("o", "SLOT");
      expect(slot.x).toBeLessThan(16);
      // A new route for someone else leaves him where he went; a new play sends everyone to its own spots.
      s.audible(callCode({ ...callFor(P("slants")), hot: { TE: "go" } }));
      expect(slot.x).toBeLessThan(16);
      expect(s.tell).not.toBeNull();
      s.audible("curls");
      expect(slot.x).toBe(spotsOf(P("curls")).SLOT[0]);
      expect(s.tell).toBeNull();
      s.snap();
      expect(s.phase).toBe("live");
    }
    for (const p of ALL_PLAYS) for (const m of motionsFor(p)) if (m.motion && p.run) expect(m.motion.slot).not.toBe(p.run.carrier);
  });

  it("the defense can change its coverage without moving the offense", () => {
    const s = new PlaySim(opts({ look: "zone", play: P("sail") }));
    const before = s.skill.map((e) => [e.x, e.y]);
    expect(s.coverage("allout")).toBe(true);
    expect(s.skill.map((e) => [e.x, e.y])).toEqual(before);
    expect(s.ents.filter((e) => e.side === "d" && s.rushes(e))).toHaveLength(6);
    expect(s.coverage("made up")).toBe(false);
    s.snap();
    expect(s.coverage("zone")).toBe(false);
  });
});

describe("changes at the line, online", () => {
  const pair = (guestSide: "o" | "d") => {
    const host = new PlaySim(opts({ play: P("curls"), look: "zone", rng: makeRng(5) }));
    const sent: NetInput[] = [];
    // The defense's phone is never told the play: it holds a stand-in.
    const guest = makeMirror(opts({ play: guestSide === "o" ? P("curls") : P("slants"), look: "zone", rng: makeRng(5) }), (i) => sent.push(i));
    const down = () => {
      for (const i of sent.splice(0)) acceptInput(host, guestSide, wire(i));
      applySnapshot(guest, wire(snapshotOf(host, guestSide, host.events.splice(0))));
      for (let f = 0; f < 90; f++) guest.step();
    };
    down();
    return { host, guest, sent, down };
  };
  const same = (a: PlaySim, b: PlaySim) => a.ents.forEach((e, i) => expect(Math.hypot(e.x - b.ents[i]!.x, e.y - b.ents[i]!.y)).toBeLessThan(0.3));

  it("the joining phone's audible shows at once, reaches the host, and both run the same play", () => {
    const { host, guest, down } = pair("o");
    const code = callCode({ ...callFor(flipPlay(P("sail"))), hot: { WR1: "slant" }, protect: "back" });
    // A snapshot from before the audible is still on its way: it must not undo it.
    const old = wire(snapshotOf(host, "o", []));
    guest.audible(code);
    expect(guest.o.play.id).toBe("sail");
    applySnapshot(guest, old);
    expect(callCode(guest.call)).toBe(code);
    down();
    expect(callCode(host.call)).toBe(code);
    expect(callCode(guest.call)).toBe(code);
    same(host, guest);
    expect(guest.targets.map((e) => e.role)).toEqual(host.targets.map((e) => e.role));
    guest.sendMotion("te");
    for (let i = 0; i < 40; i++) (host.step(), down());
    for (let i = 0; i < 300 && host.phase === "motion"; i++) host.step();
    down();
    expect(guest.tell).toEqual(host.tell);
    guest.snap();
    down();
    expect(host.phase).toBe("live");
    expect(guest.phase).toBe("live");
    // The rings line up with the right men.
    for (let i = 0; i < 90; i++) host.step();
    down();
    for (const r of host.targets) expect(guest.rings[r.id]).toBe(host.rings[r.id]);
  });

  it("if the host never heard an audible, the snap settles it: both phones play the host's call", () => {
    const { host, guest, sent } = pair("o");
    guest.audible("mesh");
    sent.length = 0; // lost on the way
    host.snap();
    for (let i = 0; i < 10; i++) host.step();
    applySnapshot(guest, wire(snapshotOf(host, "o", [])));
    expect(guest.o.play.id).toBe("curls");
    expect(guest.targets.map((e) => e.role)).toEqual(host.targets.map((e) => e.role));
  });

  it("the defense's phone sees them move but is never told the play, and its new coverage reaches the host", () => {
    const { host, guest, down } = pair("d");
    host.audible(callCode({ ...callFor(flipPlay(P("sail"))), hot: { TE: "go" } }));
    const snap = wire(snapshotOf(host, "d", []));
    expect(snap.c).toBeUndefined();
    expect(snap.tl).toBeUndefined();
    expect(JSON.stringify(snap)).not.toContain("sail");
    down();
    same(host, guest);
    expect(guest.o.play.id).toBe("slants");
    guest.coverage("cover2");
    expect(guest.o.look).toBe("cover2");
    down();
    expect(host.o.look).toBe("cover2");
    // Its own zone is drawn on the side it's really on.
    const cb = (s: PlaySim) => s.at("d", "CB3");
    expect(guest.zoneOf(cb(guest))).toEqual(host.zoneOf(cb(host)));
    // Neither side can use the other's controls.
    expect(acceptInput(host, "d", ["audible", "mesh"])).toBe(false);
    expect(acceptInput(host, "o", ["coverage", "zone"])).toBe(false);
  });
});
