/**
 * A game half played in the older code, finished in the newer one: the same downs, possessions and score?   bun scripts/saves/half.ts make|open <nfl|nba|franchise|park> <folder>
 * `make` runs in the OLD code (run.sh, part `half-…`): it plays part of each game by a thumb, keeps what a phone would keep, then finishes it from that the way the old app would. `open` runs in
 * the NEW code: the same phone, finished the same way by the same thumb, and compared line by line. (A game plays a little differently on another kind of machine, so both run in one go.)
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "./shim";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";

const [mode, part, dir] = process.argv.slice(2) as ["make" | "open", "nfl" | "nba" | "franchise" | "park", string];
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

const the = await { nfl: football, nba: basketball, franchise, park }[part]();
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
process.exit(cases.length && [...groups.values()].every((g) => g.same === g.n) ? 0 : 1);
