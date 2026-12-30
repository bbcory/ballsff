/**
 * Old franchise saves in a newer build.   bun scripts/saves/franchise.ts make|open <nfl|nba|mlb|nhl> <folder>
 * `make` runs in the OLD code (run.sh): a made-up franchise in mid-season, in the summer, and with a game left half played, each written through the app's
 * own store onto a stand-in phone (shim.ts). `open` runs in the NEW code: loaded through the app's own store (which migrates it), compared with what
 * was saved, one step played on, the half-played game resumed and finished.
 */
import { dumpPhone, loadPhone } from "./shim";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { failed, report, same, type Row } from "./common";

const [mode, sport, dir] = process.argv.slice(2) as ["make" | "open", "nfl" | "nba" | "mlb" | "nhl", string];
const CASES = ["mid-season", "summer", "half-played game"] as const;
type Case = (typeof CASES)[number];
const slug = (n: string) => `${dir}/${sport}-${n.replace(/\W+/g, "-")}.phone`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type S = any;
const must = (ok: unknown, what: string) => {
  if (!ok) throw new Error(what);
};
const until = (done: () => boolean, go: () => void, what: string, most = 900) => {
  for (let i = 0; i < most && !done(); i++) go();
  must(done(), `never got to ${what}`);
};

interface Sport {
  make: Record<Case, () => S | Promise<S>>;
  load: () => Promise<S>;
  write: (s: S) => Promise<void>;
  meta: (s: S) => unknown;
  /** One step further from a mid-season or a summer save; says what is wrong, or "ok". */
  step: (s: S, at: Case) => void;
  /** The half-played game as it stands. */
  stands: (s: S) => unknown;
  /** Play it to the end and book it. */
  finish: (s: S) => void;
}

async function football(): Promise<Sport> {
  const [season, store, live, off, pk] = await Promise.all([import("../../src/lib/rebuild/season"), import("../../src/lib/rebuild/store"), import("../../src/lib/rebuild/live"), import("../../src/lib/rebuild/offseason"), import("../../src/lib/rebuild/pack")]);
  const pack = JSON.parse(readFileSync(`public${pk.rebuildPackUrl()}`, "utf8"));
  const fresh = () => season.newSave(pack, 6, 0, 5);
  const games = (s: S) => s.schedule.filter((g: S) => g.hs != null || g.res != null).length;
  const sess = (s: S) => {
    const c = live.startCall(s, "moments");
    must(c, "no game to call");
    return c!;
  };
  return {
    make: {
      "mid-season": () => {
        const s = fresh();
        until(() => s.week >= 9, () => season.simWeek(s), "week 9");
        return s;
      },
      summer: () => {
        const s = fresh();
        until(() => s.week >= season.SEASON_OVER, () => season.simWeek(s), "the season's end");
        off.beginOffseason(s);
        off.advanceOffseason(s, true);
        must(s.off, "no off-season");
        return s;
      },
      "half-played game": () => {
        const s = fresh();
        until(() => s.week >= 5 && !!live.userGameNow(s), () => season.simWeek(s), "a game day");
        const c = sess(s);
        for (let i = 0; i < 5 && c.game.waiting; i++) live.answerCall(s, c, null);
        must(c.game.waiting, "the game ran out");
        return s;
      },
    },
    load: () => store.loadSave(0),
    write: (s) => store.writeSave(s, "0-0"),
    meta: (s) => store.metaOf(s, "0-0"),
    step: (s, at) => {
      if (at === "summer") {
        const was = JSON.stringify([s.off, s.year]);
        off.advanceOffseason(s, true);
        must(JSON.stringify([s.off, s.year]) !== was, "the summer didn't move");
        off.simOffseason(s, { auto: true });
        must(!s.off, "never got out of the summer");
        season.simWeek(s);
      } else {
        const w = s.week, n = games(s);
        season.simWeek(s);
        must(s.week === w + 1 && games(s) >= n, "the week didn't move");
      }
    },
    stands: (s) => {
      const c = sess(s);
      return { score: c.game.score, q: (c.game as S).q, clock: (c.game as S).clock, answers: s.call.answers.length, over: c.game.over };
    },
    finish: (s) => {
      const id = s.call.g;
      must(live.finishCall(s), "the game wasn't finished");
      const g = s.schedule.find((x: S) => x.id === id);
      must(!s.call && (g.hs != null || g.res != null), "the game isn't booked");
    },
  };
}

async function basketball(): Promise<Sport> {
  const [lg, season, store, live, off, pk] = await Promise.all([import("../../src/lib/rebuild/nba/league"), import("../../src/lib/rebuild/nba/season"), import("../../src/lib/rebuild/nba/store"), import("../../src/lib/rebuild/nba/live"), import("../../src/lib/rebuild/nba/offseason"), import("../../src/lib/rebuild/nba/pack")]);
  const pack = JSON.parse(readFileSync(`public${pk.nbaPackUrl()}`, "utf8"));
  const fresh = () => lg.newSave(pack, { slot: 0, team: 5, seed: 5, start: "opening" });
  const played = (s: S) => s.games.filter((g: S) => g.hs !== undefined).length;
  return {
    make: {
      "mid-season": () => {
        const s = fresh();
        for (let i = 0; i < 60; i++) season.simDay(s);
        must(s.phase === "reg", "not in the regular season");
        return s;
      },
      summer: () => {
        const s = fresh();
        until(() => s.phase === "off", () => season.simDay(s), "the summer");
        off.advanceOffseason(s, { auto: true });
        must(s.phase === "off", "the summer ran out");
        return s;
      },
      "half-played game": () => {
        const s = fresh();
        for (let i = 0; i < 20; i++) season.simDay(s);
        until(() => !!season.userGameToday(s), () => season.simDay(s), "a game day");
        must(live.startLive(s, "coach"), "no live game");
        const l = live.openLive(s)!;
        for (let i = 0; i < 90 && !l.sim.done; i++) l.step();
        s.live!.acts = [...l.acts];
        s.live!.at = l.sim.n;
        return s;
      },
    },
    load: () => store.loadNbaSave(0),
    write: (s) => store.writeNbaSave(s),
    meta: (s) => store.metaOf(s),
    step: (s, at) => {
      if (at === "summer") {
        const was = JSON.stringify([s.phase, s.season, s.off]);
        off.advanceOffseason(s, { auto: true });
        must(JSON.stringify([s.phase, s.season, s.off]) !== was, "the summer didn't move");
        off.simOffseason(s);
        must(s.phase !== "off", "never got out of the summer");
        season.simDay(s);
      } else {
        const d = s.day, n = played(s);
        for (let i = 0; i < 3; i++) season.simDay(s);
        must(s.day === d + 3 && played(s) > n, "the days didn't move");
      }
    },
    stands: (s) => {
      const l = live.openLive(s);
      must(l, "the live game can't be opened");
      const g = (l!.sim as S);
      return { score: g.sides.map((x: S) => x.score), period: g.per, left: g.left, possessions: g.n, over: g.done };
    },
    finish: (s) => {
      const id = live.finishLive(s);
      must(id != null && !s.live && s.games.find((g: S) => g.id === id).hs !== undefined, "the game isn't booked");
    },
  };
}

async function baseball(): Promise<Sport> {
  const [season, store, flow, off, pk] = await Promise.all([import("../../src/lib/rebuild/mlb/season"), import("../../src/lib/rebuild/mlb/store"), import("../../src/lib/rebuild/mlb/flow"), import("../../src/lib/rebuild/mlb/offseason"), import("../../src/lib/rebuild/mlb/pack")]);
  const pack = JSON.parse(readFileSync(`public${pk.mlbPackUrl()}`, "utf8"));
  const fresh = () => {
    const s = season.newSave(pack, 0, 200, 5);
    s.assist["roster"] = true;
    return s;
  };
  const day = (s: S) => void flow.advanceDay(s, { auto: true });
  /** A new club starts in its first winter: through it, to opening day. */
  const spring = () => {
    const s = fresh();
    if (s.phase === "winter") off.simWinter(s);
    must(s.phase === "season", `opening day never came: ${s.phase}`);
    return s;
  };
  const managed = (s: S) => {
    const g = s.games.find((x: S) => x.id === s.call.gid);
    must(g && g.hs == null, "the managed game is gone or already over");
    return season.openManaged(s, g, s.call.answers, s.call.from);
  };
  return {
    make: {
      "mid-season": () => {
        const s = spring();
        for (let i = 0; i < 60; i++) day(s);
        must(s.phase === "season", "not in the season");
        return s;
      },
      summer: () => {
        const s = spring();
        until(() => s.phase === "over" || s.phase === "winter", () => day(s), "the winter");
        off.advanceWinter(s, { auto: true });
        must(s.phase === "winter", `not in the winter: ${s.phase}`);
        return s;
      },
      "half-played game": () => {
        const s = spring();
        for (let i = 0; i < 30; i++) day(s);
        until(() => !!season.myGameToday(s), () => day(s), "a game day");
        s.call = { gid: season.myGameToday(s)!.id, answers: [] };
        for (let i = 0; i < 12; i++) {
          const { ask } = managed(s);
          must(ask, "the game ran out");
          s.call.answers.push("");
        }
        must(managed(s).ask, "the game ran out");
        return s;
      },
    },
    load: () => store.loadMlbSave(0),
    write: (s) => store.writeMlbSave(s),
    meta: (s) => store.metaOf(s),
    step: (s, at) => {
      if (at === "summer") {
        const was = JSON.stringify([s.phase, s.season, off.stageOf(s)]);
        off.advanceWinter(s, { auto: true });
        must(JSON.stringify([s.phase, s.season, off.stageOf(s)]) !== was || s.winter, "the winter didn't move");
        off.simWinter(s);
        must(s.phase === "season", `never got out of the winter: ${s.phase}`);
        day(s);
      } else {
        const d = s.day;
        for (let i = 0; i < 3; i++) day(s);
        must(s.day === d + 3, "the days didn't move");
      }
    },
    stands: (s) => {
      const { game, ask } = managed(s);
      return { ask, done: game.done, answers: s.call.answers.length };
    },
    finish: (s) => {
      const id = s.call.gid;
      must(season.finishManaged(s), "the game wasn't finished");
      must(!s.call && s.games.find((x: S) => x.id === id).hs != null, "the game isn't booked");
    },
  };
}

async function hockey(): Promise<Sport> {
  const [flow, store, desk, off, pk] = await Promise.all([import("../../src/lib/rebuild/nhl/flow"), import("../../src/lib/rebuild/nhl/store"), import("../../src/lib/rebuild/nhl/assistant"), import("../../src/lib/rebuild/nhl/offseason"), import("../../src/lib/rebuild/nhl/pack")]);
  const pack = JSON.parse(readFileSync(`public${pk.nhlPackUrl()}`, "utf8"));
  const fresh = () => flow.createFranchise(pack, { slot: 300, team: pack.teams.findIndex((t: S) => t.ab === "CHI"), seed: 7 });
  const day = (s: S) => void desk.stepDay(s);
  const game = (s: S) => {
    const g = desk.liveGame(s);
    must(g, "the live game is gone");
    return g!;
  };
  return {
    make: {
      "mid-season": () => {
        const s = fresh();
        for (let i = 0; i < 60; i++) day(s);
        must(s.phase === "season", `not in the season: ${s.phase}`);
        return s;
      },
      summer: () => {
        const s = fresh();
        until(() => s.phase === "offseason", () => day(s), "the summer");
        if (!s.off) off.beginOffseason(s);
        must(s.off, "no off-season");
        return s;
      },
      "half-played game": () => {
        const s = fresh();
        for (let i = 0; i < 20; i++) day(s);
        until(() => !!desk.startLive(s), () => day(s), "a game day");
        desk.playNext(s, game(s), { pace: "push" });
        return s;
      },
    },
    load: () => store.loadNhlSave(0),
    write: (s) => store.writeNhlSave(s),
    meta: (s) => store.metaOf(s),
    step: (s, at) => {
      if (at === "summer") {
        const was = JSON.stringify([s.season, s.off]);
        off.assistStage(s);
        off.nextStage(s);
        must(JSON.stringify([s.season, s.off]) !== was, "the summer didn't move");
        off.autoOffseason(s);
        must(s.phase === "season", `never got out of the summer: ${s.phase}`);
        day(s);
      } else {
        const d = s.day;
        for (let i = 0; i < 3; i++) day(s);
        must(s.day > d, "the days didn't move");
      }
    },
    stands: (s) => {
      const sim = desk.liveSim(s, game(s)) as S;
      return { score: sim.score, per: sim.per, shots: sim.sog, period: sim.period, plans: s.call[s.live].length };
    },
    finish: (s) => {
      const id = s.live;
      must(desk.finishLive(s), "the game wasn't finished");
      const g = [...s.schedule, ...(s.po?.games ?? [])].find((x: S) => x.id === id);
      must(!s.live && g?.hs != null, "the game isn't booked");
    },
  };
}

const app = await { nfl: football, nba: basketball, mlb: baseball, nhl: hockey }[sport]();

if (mode === "make") {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  let bad = 0;
  for (const name of CASES) {
    try {
      const s = await app.make[name]();
      await app.write(s);
      dumpPhone(slug(name), { save: s, meta: app.meta(s), stands: name === "half-played game" ? structuredClone(app.stands(structuredClone(s))) : undefined });
      console.log(`made ${sport} ${name}`);
      localStorage.clear();
    } catch (e) {
      bad++;
      console.log(`error making ${sport} ${name}: ${failed(e)}`);
    }
  }
  process.exit(bad ? 1 : 0);
}

const rows: Row[] = [];
for (const name of CASES) {
  const row: Row = { part: sport, name, loads: "-", kept: "-", step: "-", resume: "-" };
  rows.push(row);
  try {
    const was = loadPhone<{ save: S; meta: unknown; stands?: unknown }>(slug(name));
    const s = await app.load();
    must(s, "the app doesn't take the save");
    row.loads = "ok";
    const all = same(was.save, s, true), shown = same(was.meta, app.meta(s), true);
    row.kept = all === "ok" ? shown : `${all} (save) ${shown}`;
    if (name === "half-played game") {
      // (Looking at the game may mark the copy, so the look is taken off a copy.)
      row.resume = same(was.stands, app.stands(structuredClone(s)), true);
      app.finish(s);
    } else app.step(s, name);
    await app.write(s);
    must(await app.load(), "it doesn't load again after being saved");
    row.step = "ok";
  } catch (e) {
    const x = failed(e);
    if (row.loads === "-") row.loads = x;
    else if (name === "half-played game" && row.resume === "-") row.resume = x;
    else row.step = x;
  }
}
report(rows);
