/**
 * A game half played in the older code, finished in the newer one: the same downs, possessions and score?   bun scripts/saves/half.ts make|open <nfl|nba|franchise|nflf|park> <folder>
 * `make` runs in the OLD code (run.sh, part `half-…`): it plays part of each game by a thumb, keeps what a phone would keep, then finishes it from that the way the old app would. `open` runs in
 * the NEW code: the same phone, finished the same way by the same thumb, and compared line by line. (A game plays a little differently on another kind of machine, so both run in one go.)
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "./shim";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";

const [mode, part, dir] = process.argv.slice(2) as ["make" | "open", "nfl" | "nba" | "franchise" | "nflf" | "park", string];
const file = `${dir}/half-${part}.json`;
const phone = () => Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).map((k) => [k, localStorage.getItem(k)!]));
const onto = (p: Record<string, string>) => {
  localStorage.clear();
  for (const [k, v] of Object.entries(p)) localStorage.setItem(k, v);
};
const pack = (n: string) => JSON.parse(readFileSync(`public/rebuild-data/${n}`, "utf8"));

/** One game finished: what happened, line by line, and the score at the end. */
interface End {
  lines: string[];
  score: string;
}
interface Case {
  group: string;
  name: string;
  data: any;
  phone: Record<string, string>;
  /** As the old app finishes it; `updated`: as the old app finishes it after any update of its own (basketball: a game written down whole only wakes in the build that wrote it). */
  was: End;
  updated?: End;
  how?: string;
}
/** A part: the games to make, and how one kept on the phone is finished. */
interface Part {
  make: () => Promise<Omit<Case, "was" | "updated">[]>;
  finish: (data: any) => Promise<End>;
  /** After the new code has finished them all: anything more to say. False: something is wrong. */
  audit?: () => Promise<boolean>;
}

// ---------------------------------------------------------------- career football
async function football(): Promise<Part> {
  const [open, auto, math, tables, season, rp] = await Promise.all([
    import("../../src/lib/career/nfl/engine/open"),
    import("../../src/lib/career/nfl/engine/auto"),
    import("../../src/lib/career/math"),
    import("../../src/lib/career/nfl/engine/tables"),
    import("../../src/lib/rebuild/season"),
    import("../../src/lib/rebuild/pack"),
  ]);
  const O = { arcade: true, rotate: true };
  /** A finished builder's man: where the newer rules bite. */
  const ask = (pos: string, level: string, seed: number): any => {
    const t = (tables.tables() as any)[pos], body = math.blankBuild(t).body, start = t.start(t.starters[0]!.build, 26), now = Object.fromEntries(Object.keys(start).map((k) => [k, 96]));
    const save = (season.newSave as any)(pack(rp.rebuildPackUrl().split("/").pop()!), 6, 0, 3);
    const team = (x: number) => ({ name: save.teams[x]!.nick, ab: save.teams[x]!.ab, c: save.teams[x]!.c, c2: save.teams[x]!.c2, ovr: 80, roster: (season.rosterOf as any)(save, x) });
    const player = { id: "me-1", first: "Test", last: "Player", num: "7", town: "", origin: "", sport: "nfl", pos, age: 22, body, ceil: now, now, open: true, base: 50, norm: 90, part: {}, points: 0, breaks: 0, look: { skin: "#7a4f35", hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, face: {}, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 };
    return { sport: "nfl", mode: "full", level, seed, player, us: team(seed % 32), them: team((seed * 7 + 9) % 32), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70 };
  };
  const downs = (s: any, a: any, most: number, seed: number) => {
    const rng = makeRng(seed);
    for (let b = s.next(), n = 0; b && n < most; b = ++n < most ? s.next() : null) {
      const d = b.down;
      for (let i = 0; i < 2400 && !d.sim.result; i++) {
        if (d.sim.phase === "pre") d.sim.snap();
        else auto.autoStep(d, 0.7, rng);
        d.step();
      }
      s.done(d.report());
      open.keepSession(a, O, s);
    }
  };
  return {
    async make() {
      const out: Omit<Case, "was" | "updated">[] = [];
      for (const [group, pos, level] of [["passer, college", "QB", "college"], ["passer, pros", "QB", "pro"], ["linebacker, pros", "LB", "pro"], ["receiver, college", "WR", "college"]] as const)
        for (const seed of [1, 2, 3, 4, 5, 6]) {
          localStorage.clear();
          const a = ask(pos, level, seed);
          downs(open.openSession(a, O), a, 8, seed);
          out.push({ group, name: `seed ${seed}`, data: { ask: a, seed }, phone: phone(), how: "replay of the downs played" });
        }
      return out;
    },
    async finish({ ask: a, seed }) {
      const s = open.openSession(a, O) as any;
      const at = `back at Q${s.game.q} ${s.game.clock} ${s.score.join("-")} after ${s.downs.length} downs`;
      downs(s, a, 500, seed + 40);
      s.finish();
      return { lines: [at, ...s.game.plays.map((p: any) => p.txt as string), ...s.downs.map((d: any) => `down ${d.pid} ${d.r.result.kind} ${d.r.result.yards}`), `stats ${JSON.stringify(s.result().stats)}`], score: s.score.join("-") };
    },
  };
}

// ---------------------------------------------------------------- career basketball
async function basketball(): Promise<Part> {
  const [game, night, made, bot] = await Promise.all([import("../../src/lib/career/nba/engine/game"), import("../../src/lib/career/nba/engine/night"), import("../../src/lib/career/nba/engine/made-up"), import("../../src/lib/rebuild/nba/play/bot")]);
  /** The live app's own settings for a new game in the new look. */
  const tune = { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true, thief: 2 as const };
  /** Play the stretch that is open, at most `most` steps; true = it ended. */
  const stretch = (g: any, seed: number, most = 40000) => {
    const t = new bot.WholeThumb(g.hoop, g.side, makeRng(seed), "ordinary", "ordinary");
    for (let i = 0; i < most; i++) {
      t.press();
      if (g.tick()) return true;
    }
    return false;
  };
  return {
    async make() {
      const out: Omit<Case, "was" | "updated">[] = [];
      for (const [group, pos, mode, level] of [["guard, pros, every shift", 1, "full", "pro"], ["center, pros, every shift", 4, "full", "pro"], ["guard, college, moments", 1, "moments", "college"]] as const)
        for (const seed of [7, 8, 9])
          for (const stretches of [0, 3]) {
            localStorage.clear();
            const ask = made.askFor(mode, seed, { level, player: made.mePlayer(pos, 1, 25) });
            const g = new game.CareerGame(ask, tune as never) as any;
            let done = 0;
            for (; done < stretches && g.carry(); done++) (stretch(g, seed * 100 + done), g.settle());
            if (!g.carry()) continue;
            if (stretch(g, seed * 100 + done, 150)) g.settle();
            night.keepNight(night.nightOf(ask), g);
            const snap = (g.log as unknown[][]).some((e) => e[0] === "snap");
            out.push({ group, name: `seed ${seed}, left in stretch ${stretches + 1}`, data: { of: night.nightOf(ask), seed }, phone: phone(), how: snap ? "snapshot (another build sets the score, clock and box down and opens the stretch afresh)" : "replay of the presses" });
          }
      return out;
    },
    async finish({ of, seed }) {
      const kept = night.keptNight(of)!;
      const work = night.reopen(kept, () => new game.CareerGame(kept.ask, kept.tune));
      let r = work.next();
      while (!r.done) r = work.next();
      const g = r.value as any;
      if (!g) throw new Error("the kept game can't be had back");
      const lines: string[] = [`back at period ${g.eng.per + 1} ${Math.round(g.hoop ? g.hoop.gclock / 60 : g.eng.left)} ${g.score.join("-")}`];
      for (let n = 0; n < 200 && (g.hoop || g.carry()); n++) {
        stretch(g, seed * 100 + 50 + n);
        lines.push(`stretch ${n + 1}: period ${g.eng.per + 1} score ${g.hoop.score.join("-")} trips ${g.hoop.trips} ${g.hoop.print()}`);
        g.settle();
      }
      const res = g.result();
      lines.push(`stats ${JSON.stringify(res.stats)}`);
      return { lines, score: g.score.join("-") };
    },
  };
}
/** The same night as the old app has it after any update of its own: not the build that wrote it. */
const rebuilt = (p: Record<string, string>) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k === "bb-career-night" ? JSON.stringify({ ...JSON.parse(v), by: "another build" }) : v]));

// ---------------------------------------------------------------- basketball franchise, by hand
async function franchise(): Promise<Part> {
  await import("../../src/lib/rebuild/nba/wire");
  const [league, season, fr, bot] = await Promise.all([import("../../src/lib/rebuild/nba/league"), import("../../src/lib/rebuild/nba/season"), import("../../src/lib/rebuild/nba/play/franchise"), import("../../src/lib/rebuild/nba/play/bot")]);
  /** The app's own settings in the new look; free throws by rating are the new code's to ask for. */
  const opts: any = { ease: 0.3, lift: [0, 0], arcade: true, flow: true, plays: true, stunts: true, guard: true, ...(mode === "open" ? { byFt: true } : {}) };
  /** As the app opens tonight's: marked as on (the new code is told it is in the new look), then the game. */
  const tonight = (s: any) => {
    (fr.startPlayed as any)(s, true);
    return new fr.PlayedGame(s, season.userGameToday(s)!, 2, opts) as any;
  };
  /** The stretch that is open, with the save written as the screen writes it; stops after `marks` writes. */
  const stretch = (g: any, s: any, seed: number, marks = Infinity) => {
    const h = g.hoop, t = new bot.WholeThumb(h, g.me, makeRng(seed), "ordinary", "ordinary");
    for (let i = 0, m = 0; i < 200000 && h.phase !== "final" && m < marks; i++) {
      t.press();
      h.step();
      if (g.mark()) (g.keep(s), m++);
    }
  };
  return {
    async make() {
      const out: Omit<Case, "was" | "updated">[] = [];
      // (The live app's startPlayed takes no second word.)
      for (const seed of [5, 6, 7, 8])
        for (const [group, stretches, marks] of [["left in the middle of a stretch", 2, 3], ["left between two stretches", 2, 0], ["left before anything was written down", 0, 0]] as const) {
          const s = league.newSave(pack("nba.v1.json"), { slot: 0, team: 3, seed, start: "today" } as never) as any;
          for (let k = 0; k < 10 && !season.userGameToday(s); k++) season.simDay(s);
          const g = tonight(s);
          for (let n = 0; n < stretches && g.carry(); n++) (stretch(g, s, seed * 100 + n), g.settle(), g.keep(s));
          if (marks && g.carry()) stretch(g, s, seed * 100 + 9, marks);
          out.push({ group, name: `seed ${seed}`, data: { save: JSON.stringify(s), seed }, phone: {}, how: stretches ? "from the written stand (score, clock, box, five)" : "from the tip again, same seed" });
        }
      return out;
    },
    async finish({ save, seed }) {
      const s = JSON.parse(save), g = tonight(s);
      const lines: string[] = [];
      for (let n = 0; n < 200 && g.carry(); n++) {
        stretch(g, s, seed * 100 + 50 + n);
        lines.push(`stretch ${n + 1}: score ${g.hoop.score.join("-")} trips ${g.hoop.trips} ${g.hoop.print()}`);
        g.settle();
        g.keep(s);
      }
      const r = g.result();
      lines.push(`box ${JSON.stringify([r.hl, r.al])}`);
      return { lines, score: `${r.hs}-${r.as}` };
    },
  };
}

// ---------------------------------------------------------------- football franchise, by hand
/**
 * What the screens do (gameday/game.tsx for Jump In, gameday.tsx for a called game), without drawing: the down is played on PlaySim by a thumb, its result is the answer, saved in
 * `save.call` before the next one. The new code's own additions to the screen are all asked of the kept game's marks, as the screen asks them, so a game begun by the old code gets none.
 */
async function footballFranchise(): Promise<Part> {
  const [live, season, rp, store, sim, engine, design, ai, arcade, fronts, men, kick, kickHand, word, spot, lineups, calls, hours, look] = await Promise.all([
    import("../../src/lib/rebuild/live"),
    import("../../src/lib/rebuild/season"),
    import("../../src/lib/rebuild/pack"),
    import("../../src/lib/rebuild/store"),
    import("../../src/lib/rebuild/play/sim"),
    import("../../src/lib/rebuild/sim"),
    import("../../src/lib/rebuild/play/design"),
    import("../../src/lib/rebuild/play/ai"),
    import("../../src/lib/rebuild/play/arcade"),
    import("../../src/lib/rebuild/play/fronts"),
    import("../../src/lib/rebuild/play/men"),
    import("../../src/lib/rebuild/play/kick"),
    import("../../src/lib/rebuild/play/kick-hand"),
    import("../../src/lib/career/nfl/engine/my-kick"),
    import("../../src/lib/rebuild/spotlight"),
    import("../../src/lib/rebuild/depth"),
    import("../../src/components/rebuild/gameday/calls"),
    import("../../src/components/rebuild/gameday/arcade-hours"),
    import("../../src/lib/rebuild/arcade"),
  ]);
  // (What only the new code has.)
  const next: any =
    mode === "open"
      ? {
          ...(await import("../../src/lib/rebuild/game-lineup")),
          ...(await import("../../src/lib/rebuild/play/weather")),
          ...(await import("../../src/lib/rebuild/play/style")),
          ...(await import("../../src/lib/rebuild/play/clock-coach")),
          ...(await import("../../src/lib/rebuild/kick-block")),
        }
      : null;
  const L = live as any;
  const MARKS = ["w", "tm", "tt", "st", "ln", "wet", "ko", "kr"] as const;
  const OPTS = ["wise", "calls", "styles", "card", "tries", "blocks"] as const;
  const leaks = new Set<string>();
  const seen = { begun: 0, snaps: 0, kicks: 0 };
  /** What a fresh game in the new code showed (the positive control). */
  const fresh: Record<string, number> = {};
  const count = (k: string, n = 1) => void (fresh[k] = (fresh[k] ?? 0) + n);
  const packOf = () => pack(rp.rebuildPackUrl().split("/").pop()!);
  const lineup = (s: any, t: number): any => (next ? next.gameLineup(s, t) : lineups.lineupFrom(season.depthOf(s, t), season.rosterOf(s, t)));
  const lit = (l: any) => Object.fromEntries(Object.entries(l).map(([k, v]: [string, any]) => [k, Array.isArray(v) ? v.map((p) => spot.spotlit(p)) : v && typeof v === "object" && "a" in v && "n" in v ? spot.spotlit(v) : v]));
  const lookOf = (d: any): any => (!d ? "zone" : d.pres === "blitz" ? "blitz" : d.cov);
  const thumbOf = (seed: number, n: number) => makeRng((Math.imul(seed, 7919) + n * 101 + 13) >>> 0);

  /** One down on the field. */
  const down = (o: any, onD: boolean, rng: any, role: boolean) => {
    const s = new sim.PlaySim(o) as any;
    if (role) calls.takeRole(s, "LB1");
    for (let i = 0; i < 3600 && !s.result; i++) {
      if (s.phase === "pre") s.snap();
      else if (onD) {
        // (The computer's offense, as play-field.tsx runs it.)
        if (s.phase === "run" && s.o.play.kind !== "run" && !s.scramble && s.ball.held !== s.qb.id) sim.cpuCarry(s);
        else sim.botStep(s);
        const me = s.userDef ? s.byId.get(s.userDef) : undefined;
        if (me && i % 6 === 0 && !s.result) {
          const c = s.phase === "run" ? s.carrier() : undefined;
          if (c) {
            const m = Math.hypot(c.x - me.x, c.y - me.y) || 1;
            s.moveDef((c.x - me.x) / m, (c.y - me.y) / m);
            if (m < 1.4 && rng.next() < 0.3) s.lunge();
          } else if (s.ball.air && rng.next() < 0.15) s.playBall(rng.next() < 0.25 ? 1 : 0);
          else if (rng.next() < 0.03) s.jumpRoute();
        }
      } else if (s.phase === "run") sim.botRun(s);
      else sim.botStep(s);
      s.step(sim.DT);
    }
    if (!s.result) throw new Error("a down never ended");
    return s;
  };

  /** The screen's `answer`. */
  const give = (save: any, sess: any, a: string | null, shown: { heat?: any; def?: boolean } | null) => {
    const g = sess.game;
    if (shown?.heat && save.call) save.call.heat = arcade.bookHeat(shown.def ? 1 : 0, shown.heat, arcade.cleanHeat(save.call.heat));
    let over = live.answerCall(save, sess, a);
    while (a === null && !shown && !over && ["xp", "fg", "two"].includes(g.waiting?.kind)) over = live.answerCall(save, sess, null);
    return over;
  };

  /** The thumb's turn at what is being asked. True: the game is over. */
  const turn = (save: any, sess: any, c: any, arc: boolean) => {
    const g = sess.game, w = g.waiting, n = save.call.answers.length, rng = thumbOf(c.seed, n), k = { power: 0.72 + rng.next() * 0.26, aim: (rng.next() - 0.5) * 0.5 };
    const mine = sess.side === 0 ? sess.g.h : sess.g.a, foe = sess.side === 0 ? sess.g.a : sess.g.h;
    const off0 = lineup(save, mine), def0 = lineup(save, foe);
    if (next && c.begun !== false) seen.snaps++;
    else if (next) count("two asked", w.kind === "two" ? 1 : 0);
    if (c.mode === "full" || c.mode === "moments") {
      // (The called game: a call, not a played down. Now and then "coordinator's pick".)
      const say = rng.next() < 0.12 ? null : w.kind === "off" ? ["inside", "outside", "quick", "medium", "deep", "pa", "screen"][rng.int(7)]! : w.kind === "def" ? ["base", "blitz", "deep", "run", "spy"][rng.int(5)]! : w.kind === "fourth" ? ["go", "fg", "punt"][rng.int(3)]! : w.kind === "kick" ? "deep" : null;
      return give(save, sess, say, null);
    }
    if (w.kind === "two") return give(save, sess, rng.next() < 0.7 ? "go" : "kick", null);
    if (w.kind === "xp" || w.kind === "fg") {
      const xp = w.kind === "xp", far = xp ? kickHand.XP_YARDS : 117 - w.yl, good = kickHand.fieldGoal(true)(far, Number(off0.K?.a?.["kpw"] ?? 80), Number(off0.K?.a?.["kac"] ?? 80), k).good;
      if (c.begun !== false) seen.kicks++;
      return give(save, sess, (xp ? word.xpWord : word.fgWord)(good), null);
    }
    if (w.kind === "kick") {
      if (save.call.ko) {
        count("kickoffs by hand");
        return give(save, sess, (word as any).kickoffWord((kickHand as any).kickoff("deep", Number(off0.K?.a?.["kpw"] ?? 80), k)), null);
      }
      return give(save, sess, rng.next() < 0.5 ? "deep" : kick.onsideGood(k) ? "onside+" : "onside-", null);
    }
    if (w.kind === "fourth") {
      const far = 100 - w.yl + 17;
      if (w.togo <= 2 && rng.next() < 0.6) return give(save, sess, "go", null);
      if (c.begun !== false) seen.kicks++;
      if (far <= 55) return give(save, sess, kickHand.fieldGoal(arc)(far, Number(off0.K?.a?.["kpw"] ?? 80), Number(off0.K?.a?.["kac"] ?? 80), k).good ? "fg+" : "fg-", null);
      const kpw = Number(off0.P?.a?.["kpw"] ?? 80);
      return give(save, sess, arc ? word.puntWord(kickHand.punt((["far", "high", "pin"] as const)[rng.int(3)]!, kpw, 100 - w.yl, k)) : `punt:${Math.max(5, Math.min(75, kick.puntNet(kpw, k) + 5))}`, null);
    }
    // (A new game in the new code may have the person's own timeout.)
    if (w.kind === "off" && next && save.call.tm && L.twoMinute(save, sess).left && rng.next() < 0.5 && L.timeoutCall(save, sess)) count("timeouts by hand");
    // Skip play / skip drive now and then, as a person does.
    if (rng.next() < 0.04) return give(save, sess, null, null);
    const onD = w.kind === "def", call = save.call;
    const spotted = spot.spotlightMoment({ q: g.q, margin: g.score[0] - g.score[1], playoff: save.week >= 19 && save.week <= 22 });
    const off = spotted ? lit(off0) : off0, def = spotted ? lit(def0) : def0;
    const opts: any = arc ? { ...(call.ln ? { guess: true } : {}), ...(call.wet ? { grip: next.GRIP[call.wet] } : {}), arcade: arcade.startOf(arcade.cleanHeat(call.heat), onD ? 1 : 0, 1, w.down, w.yl) } : {};
    for (const x of ["guess", "grip"]) if (x in opts) count(`downs with ${x}`);
    const forms = arc, theyRun = forms && men.runsForms(save.staff?.[foe]?.off);
    const dLook = (["zone", "man", "blitz", "deep"] as const)[rng.int(4)]!, real = lookOf(g.snapDef);
    const frontOn = (p: any) => {
      if (!forms) return {};
      const t = onD ? mine : foe, front = fronts.frontWith((onD && save.front) || fronts.coachFront(save.staff?.[t]?.def, p, w.down, w.togo), onD ? dLook : real, onD ? off : def, season.depthOf(save, t), season.rosterOf(save, t));
      return front ? { front } : {};
    };
    let o: any;
    if (!onD) {
      const play = design.ALL_PLAYS[rng.int(design.ALL_PLAYS.length)]!;
      const called = g.plays.filter((p: any) => p.o === sess.side && p.pid).map((p: any) => p.pid).reverse();
      if (w.two) count("downs for two");
      o = { ...opts, ...(w.two ? { dug: 1 } : {}), ...frontOn(play), ...(forms ? { men: men.menOf(off, season.rosterOf(save, mine), save.men, save.fullback) } : {}), off, def, play, call: design.callFor(play), look: real, los: w.yl, rng: makeRng(mixSeed(save.seed, `${sess.g.id}:jump:${n}:${play.id}`)), seen: called, ease: 0 };
    } else {
      const theirStyle = call.st ? next.offStyle(def0, save.staff?.[foe]?.off, save.staff?.[foe]?.book.off) : undefined;
      const base = (ai.pickOffPlay as any)(w.down, w.togo, w.yl, makeRng(mixSeed(save.seed, `${sess.g.id}:jumpd:${n}`)), theyRun, theirStyle);
      const moment = { ...w, margin: w.score[w.off] - w.score[w.off === 0 ? 1 : 0] };
      const their = call.w ? next.onTheClock(base, moment, makeRng(mixSeed(save.seed, `${sess.g.id}:clock:${n}`)), { forms: !!theyRun }) : base;
      o = { ...opts, ...(call.w && next.getsOut(moment) ? { out: true } : {}), ...frontOn(their), ...(theyRun ? { men: men.menOf(def, season.rosterOf(save, foe)) } : {}), off: def, def: off, play: their, look: dLook, los: w.yl, rng: makeRng(mixSeed(save.seed, `${sess.g.id}:jumpd:${n}:${dLook}`)), ease: 0 };
    }
    // The snap is written down as it happens.
    save.call.snapped = n;
    const s = down(o, onD, rng, onD), r = s.result;
    const a = engine.encodePlayed({ k: r.kind, y: r.yards, air: r.air, who: r.kind === "sack" || r.kind === "away" ? undefined : r.target, by: r.by, td: r.td, oob: r.note === "Out of bounds", pid: s.o.play.id, ret: r.kind === "int" ? (r.defTd ? 100 : (r.ret ?? 0)) : undefined });
    return give(save, sess, a, { heat: r.heat, def: s.userDef !== null });
  };

  /** The screen opening the game: as the old app opens one, or as the new app does (with everything it would give a game that begins now). */
  const openGame = (save: any, c: any, arc: boolean): any => (next ? L.startCall(save, c.mode, arc, arc, arc) : L.startCall(save, c.mode, arc));
  /** A begun game must have none of the newer things: not on its own marks, not in what the season engine was given. */
  const audit = (save: any, sess: any, name: string) => {
    for (const k of MARKS) if (save.call?.[k] !== undefined) leaks.add(`${name}: mark ${k}`);
    for (const k of OPTS) if (sess.game.opts[k] !== undefined) leaks.add(`${name}: engine ${k}`);
    if (sess.game.waiting?.two || sess.game.waiting?.kind === "two") leaks.add(`${name}: asked for two`);
    if (sess.game.plays.some((p: any) => p.blk)) leaks.add(`${name}: a blocked kick`);
  };
  /**
   * The one known difference (sim.ts `kneel`, meant): a kneel now comes off the team's rushing and total yards as well as the runner's. The new box gets those yards back before it is compared,
   * so anything else still shows. Both counted.
   */
  const knelt = { games: 0, yards: 0 };
  const box = (team: any, plays: any[]) => {
    // (KNEEL_SAME=1: the old side already takes kneels off the team's yards, any base from the Dec 31 update on.)
    if (!next || process.env.KNEEL_SAME) return JSON.stringify(team);
    const k = [0, 1].map((o) => plays.filter((p) => p.k === "kneel" && p.o === o).length);
    if (k[0]! + k[1]!) (knelt.games++, (knelt.yards += k[0]! + k[1]!));
    return JSON.stringify(team.map((t: any, o: number) => ({ ...t, yds: t.yds + k[o]!, ry: t.ry + k[o]! })));
  };
  const said = (p: any) => `Q${p.q} ${p.t} o${p.o} yl${p.yl} ${p.k} ${p.y} ${p.txt}${p.s ? ` [${p.s.join("-")}]` : ""}`;
  /** The kept save, opened through the app's own store. */
  const kept = async (json: string) => {
    await store.writeSave(JSON.parse(json), "0-0");
    return (await store.loadSave(0)) as any;
  };

  /** A franchise at a game day a few weeks in; `wet`: one in rain or snow (the first club from `team` on whose schedule has one). */
  const newGame = (team: number, seed: number, wet: boolean) => {
    for (let t = team; t < team + 32; t++) {
      const s = season.newSave(packOf(), t % 32, 0, seed) as any;
      const fits = () => {
        const g = live.userGameNow(s);
        if (!g) return false;
        const h = hours.hourOf(String(s.teams[g.h]?.nick ?? "").toUpperCase(), String(s.teams[g.a]?.nick ?? "").toUpperCase());
        return wet ? h === "rain" || h === "snow" : true;
      };
      for (let i = 0; i < 18 && (s.week < 3 + (seed % 5) || !fits()); i++) season.simWeek(s);
      if (fits()) return s;
    }
    throw new Error(`no ${wet ? "wet " : ""}game from team ${team} on`);
  };

  return {
    async make() {
      const out: Omit<Case, "was" | "updated">[] = [];
      const cuts = ["after 2 calls", "after 14 calls", "after 45 calls", "a down in the air", "with a kick to decide", "late in the game"] as const;
      type Plan = [group: string, mode: string, team: number, seed: number, arc: boolean, wet: boolean, at: readonly string[]];
      const plans: Plan[] = [
        ["Jump In, both sides", "jump", 6, 11, true, false, cuts],
        ["Jump In, both sides", "jump", 14, 12, true, false, cuts],
        ["Jump In, both sides", "jump", 23, 13, true, false, cuts],
        ["offense only", "jumpoff", 2, 21, true, false, ["after 14 calls", "a down in the air", "late in the game"]],
        ["defense only", "jumpdef", 9, 31, true, false, ["after 14 calls", "a down in the air", "late in the game"]],
        ["rain or snow", "jump", 3, 41, true, true, ["after 2 calls", "after 45 calls", "a down in the air"]],
        ["rain or snow", "jump", 18, 42, true, true, ["after 14 calls", "with a kick to decide"]],
        ["called: full", "full", 11, 51, true, false, ["after 14 calls", "late in the game"]],
        ["called: moments", "moments", 27, 61, true, false, ["after 2 calls", "after 14 calls"]],
        ["begun in the OLD look", "jump", 6, 71, false, false, ["after 14 calls", "a down in the air"]],
      ];
      for (const [group, m, team, seed, arc, wet, at] of plans)
        for (const cut of at) {
          localStorage.clear();
          look.forceArcade(arc);
          const save = newGame(team, seed, wet), c = { seed, mode: m };
          const sess = openGame(save, c, arc);
          let over = false;
          const answers = () => save.call.answers.length;
          const there = () =>
            cut === "after 2 calls" ? answers() >= 2
            : cut === "after 14 calls" || cut === "a down in the air" ? answers() >= (m === "moments" ? 5 : 14)
            : cut === "after 45 calls" ? answers() >= 45
            : cut === "with a kick to decide" ? answers() >= 6 && ["xp", "fg", "fourth"].includes(sess.game.waiting.kind)
            : sess.game.q >= 4 && answers() >= 6;
          while (!over && !there()) over = turn(save, sess, c, arc);
          if (over) continue;
          if (cut === "a down in the air") save.call.snapped = answers();
          out.push({ group, name: `seed ${seed}, ${cut}`, data: { save: JSON.stringify(save), seed, mode: m, arc, name: `${group}, seed ${seed}, ${cut}` }, phone: {}, how: "replay of the kept calls, then the same thumb; and the coordinators (Leave)" });
        }
      return out;
    },
    async finish(c) {
      look.forceArcade(next ? true : c.arc);
      const lines: string[] = [];
      let score = "";
      // 1. The same thumb plays it out. (A game begun in the old look has other thumbs under the new one, so only the coordinators' finish is held to the old.)
      if (c.arc) {
        const save = await kept(c.save);
        const sess = openGame(save, c, true);
        audit(save, sess, c.name);
        lines.push(`back at Q${sess.game.q} ${Math.round(sess.game.clock)} ${sess.game.score.join("-")} after ${save.call.answers.length} calls`);
        const given: unknown[] = [];
        for (let i = 0, over = sess.game.over; !over; i++) {
          if (i > 600) throw new Error("never ended");
          over = turn(save, sess, c, true);
          given.push(save.call.answers[save.call.answers.length - 1]);
          audit(save, sess, c.name);
        }
        live.completeCall(save, sess);
        const g = save.schedule.find((x: any) => x.id === sess.g.id);
        score = `${g.hs}-${g.as}`;
        lines.push(...sess.game.plays.map(said), ...given.map((a) => `call ${a}`), `box ${box(save.box[sess.g.id].team, sess.game.plays)}`);
      } else look.forceArcade(true);
      // 2. He leaves: the coordinators have the rest.
      const save = await kept(c.save), id = save.call.g;
      const res = live.finishCall(save) as any;
      if (!res) throw new Error("the coordinators could not finish it");
      if (res.plays.some((p: any) => p.blk)) leaks.add(`${c.name}: a blocked kick`);
      lines.push(`left: ${res.hs}-${res.as}`, ...save.plays[id].map(said), `left box ${box(res.team, save.plays[id])}`);
      if (next) seen.begun++;
      return { lines, score: `${score} / left ${res.hs}-${res.as}` };
    },
    /** The positive control: the same phone CAN have the newer things, in a game that begins now. */
    async audit() {
      look.forceArcade(true);
      for (const [team, seed, wet] of [[3, 41, true], [18, 42, true], [6, 11, false], [14, 12, false], [23, 13, false]] as const) {
        const save = newGame(team, seed, wet), c = { seed, mode: "jump", begun: false };
        // (As the door makes a franchise today: nfl-door.tsx.)
        if (next.KICK_BLOCKS.on) save.blk = 1;
        const sess = openGame(save, c, true);
        count("games");
        for (const k of MARKS) if (save.call[k] !== undefined) count(`mark ${k}`);
        for (const k of OPTS) if (sess.game.opts[k] !== undefined) count(`engine ${k}`);
        for (let i = 0, over = sess.game.over; !over && i < 600; i++) over = turn(save, sess, c, true);
        count("blocked kicks", sess.game.plays.filter((p: any) => p.blk).length);
      }
      // (A kick is blocked about once in a hundred: many whole games by the coaches, to see one.)
      let blocked = 0;
      for (let i = 0; i < 80; i++) {
        const save = season.newSave(packOf(), i % 32, 0, 900 + i) as any;
        if (next.KICK_BLOCKS.on) save.blk = 1;
        if (!openGame(save, { mode: "jump" }, true)) continue;
        blocked += (live.finishCall(save) as any).plays.filter((p: any) => p.blk).length;
      }
      count("blocked kicks in 80 more games by the coaches", blocked);
      if (!blocked) leaks.add("(the control) no kick was ever blocked in a new franchise");
      console.log(`Team box: ${knelt.games} of the compared boxes had kneels, ${knelt.yards} yards given back before comparing (the new code takes a kneel off the team's rushing and total yards too)`);
      console.log(`A game BEGUN NOW in the new code has: ${Object.entries(fresh).map(([k, n]) => `${k} ${n}`).join(", ")}`);
      console.log(`Begun games finished: ${seen.begun}; asks answered by hand in them ${seen.snaps}, kicks ${seen.kicks}; newer things that leaked into one: ${leaks.size ? [...leaks].slice(0, 6).join(" | ") : "none"}`);
      const need = ["mark w", "mark tt", "mark st", "mark ln", "mark ko", "mark tm", "mark wet", "engine blocks", "engine card", "engine styles"].filter((k) => !fresh[k]);
      if (need.length) console.log(`MISSING from a new game: ${need.join(", ")}`);
      return !leaks.size && !need.length;
    },
  };
}

// ---------------------------------------------------------------- Park, three on three
async function park(): Promise<Part> {
  const [game, kept, teams, thumbs] = await Promise.all([import("../../src/lib/park/game/game"), import("../../src/lib/park/kept"), import("../../src/lib/park/game/teams"), import("../../src/lib/park/game/thumbs")]);
  const setup = (seed: number, foe: string): any => ({ seed, squad: teams.testSquad(), seats: [0], foe, ahead: true });
  const play = (g: any, seed: number, most: number) => {
    const t = new thumbs.ParkThumb(g, makeRng(seed), "average", true);
    // (The test players never point a pass or press SWITCH, which is where the newer rules of this game are: a second thumb does.)
    const also = makeRng(seed + 7);
    while (!g.over && g.sim.n < most) {
      t.press();
      if (!g.checking && g.sim.n % 20 === 0) {
        if (g.has(0)) {
          const a = also.next() * Math.PI * 2;
          g.stick(0, Math.cos(a), Math.sin(a));
          g.pass(0);
        } else g.swap(0);
      }
      g.step();
    }
  };
  return {
    async make() {
      const out: Omit<Case, "was" | "updated">[] = [];
      for (const [i, t] of teams.PARK_TEAMS.entries())
        for (const seed of [i + 1, i + 21]) {
          localStorage.clear();
          const g = new game.ParkGame(setup(seed, t.id)) as any;
          play(g, seed, 2400);
          if (g.over) continue;
          kept.keepCutOff(localStorage, { foe: t.id, court: "cage", seed, save: g.save(), you: null });
          out.push({ group: "three on three", name: `${t.id}, seed ${seed}`, data: { seed, foe: t.id }, phone: phone(), how: "from the kept score and ball, a check at the top" });
        }
      return out;
    },
    async finish({ seed, foe }) {
      const c = kept.cutOff(localStorage)!;
      // (The app hands the carried save on as it has it: play.tsx.)
      const g = new game.ParkGame({ ...setup(seed, foe), from: c.save }) as any;
      play(g, seed + 40, 60 * 60 * 30);
      return { lines: [...g.sim.events.filter((e: any) => e.k === "make").map((e: any) => `basket at step ${e.n}, man ${e.e}, ${e.pts}`), g.sim.print()], score: g.sim.score.join("-") };
    },
  };
}

const the = await { nfl: football, nba: basketball, franchise, nflf: footballFranchise, park }[part]();
const finish = async (c: { data: unknown; phone: Record<string, string> }, p = c.phone): Promise<End> => {
  onto(p);
  return the.finish(c.data);
};

if (mode === "make") {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const cases: Case[] = [];
  for (const c of await the.make()) {
    const was = await finish(c);
    // (Twice the same, or a difference later means nothing.)
    const twice = await finish(c);
    if (JSON.stringify(was) !== JSON.stringify(twice)) throw new Error(`${c.group}, ${c.name}: the old code doesn't finish it the same way twice`);
    cases.push({ ...c, was, ...(part === "nba" ? { updated: await finish(c, rebuilt(c.phone)) } : {}) });
  }
  writeFileSync(file, JSON.stringify(cases));
  console.log(`made ${cases.length} half played games (${part})`);
  process.exit(0);
}

const cases = JSON.parse(readFileSync(file, "utf8")) as Case[];
const groups = new Map<string, { n: number; same: number; score: number; plays: number; crash: number; notes: string[]; how: Set<string> }>();
for (const c of cases) {
  const g = groups.get(c.group) ?? { n: 0, same: 0, score: 0, plays: 0, crash: 0, notes: [], how: new Set<string>() };
  groups.set(c.group, g);
  g.n++;
  g.how.add(c.how ?? "");
  // (A game written down whole never wakes in another build, the new one or any other: it is held to the old app after an update of its own.)
  const want = c.how?.startsWith("snapshot") ? c.updated! : c.was;
  try {
    const got = await finish(c);
    const at = want.lines.findIndex((l, i) => got.lines[i] !== l);
    if (at < 0 && got.lines.length === want.lines.length && got.score === want.score) g.same++;
    else {
      if (got.score !== want.score) g.score++;
      else g.plays++;
      const i = at < 0 ? want.lines.length : at;
      g.notes.push(`${c.name}: score ${want.score} was, ${got.score} now; first other line ${i + 1} of ${want.lines.length}: "${(want.lines[i] ?? "-").slice(0, 70)}" / "${(got.lines[i] ?? "-").slice(0, 70)}"`);
    }
  } catch (e) {
    g.crash++;
    g.notes.push(`${c.name}: CRASH ${String((e as Error)?.stack ?? e).split("\n").slice(0, 3).join(" / ").slice(0, 200)}`);
  }
}
for (const [name, g] of groups) {
  console.log(`HALF ${part} | ${name} | ${g.n} games: ${g.same} the same, ${g.score} another score, ${g.plays} same score but other plays, ${g.crash} crashed | ${[...g.how].join("; ")}`);
  for (const n of g.notes.slice(0, 2)) console.log(`     ${n}`);
}
if (part === "nba") console.log(`(old app, same build against after its own update: ${cases.filter((c) => JSON.stringify(c.was) !== JSON.stringify(c.updated)).length} of ${cases.length} finish differently)`);
const sound = the.audit ? await the.audit() : true;
process.exit(sound && cases.length && [...groups.values()].every((g) => g.same === g.n) ? 0 : 1);
