/**
 * Old career saves in a newer build.   bun scripts/saves/career.ts make|open <nfl|nba> <folder>
 * `make` runs in the OLD code (run.sh): a made-up player at school, college, draft night, mid-season as a pro and in the pro summer, and a game left in the
 * middle at college and as a pro. Each goes onto a stand-in phone (shim.ts) through the app's own store, with what the old code showed for it.
 * `open` runs in the NEW code: the same phone, loaded through the app's own store; what it shows is compared, one step is played, a kept game is resumed
 * and played out.
 */
import { dumpPhone, loadPhone } from "./shim";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { act, askFor, finishGame, newCareer, ovrOf, simGame, type Kit } from "../../src/lib/career/core";
import { loadKit } from "../../src/lib/career/kit";
import * as store from "../../src/lib/career/store";
import { makeRng } from "../../src/lib/games/rng";
import type { CareerSave, CareerSport, GameAsk } from "../../src/lib/career/contract";
import { failed, report, same, type Row } from "./common";

const [mode, sport, dir] = process.argv.slice(2) as ["make" | "open", CareerSport, string];
(await import("../../src/lib/career/nba/world/league")).givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
const k: Kit = (await loadKit(sport))!;
const CASES = ["school", "college", "draft night", "pro mid-season", "pro summer", "game left at college", "game left as a pro"] as const;
const slug = (n: string) => `${dir}/career-${sport}-${n.replace(/\W+/g, "-")}.phone`;
const EARN = { earn: true };

const now = (s: CareerSave) => k.world.now(s.world, s.player);
/** One thing done, the way the simplest thumb does it (declaring for the draft when college asks). */
function one(s: CareerSave): CareerSave {
  const t = now(s).todos[0]!;
  if (t.kind === "game") return simGame(k, s, t.id, EARN).save;
  const open = t.options?.filter((o) => !o.locked);
  return act(k, s, t.id, { option: (open?.find((o) => o.id === "declare") ?? open?.[0])?.id, score: 60 } as never).save;
}
/** What he and the screens see of a save. */
function view(s: CareerSave) {
  const n = now(s);
  return { stage: n.stage, todos: n.todos.map((t) => ({ id: t.id, kind: t.kind, options: t.options?.map((o) => o.id) })), card: store.cardOf(k, s, ovrOf(k, s.player)), player: s.player, facts: s.facts.length, waiting: s.story.queue.length };
}

// ---------------------------------------------------------------- the game being played

const O = { arcade: true, rotate: true };
async function football() {
  const [open, night, auto] = await Promise.all([import("../../src/lib/career/nfl/engine/open"), import("../../src/lib/career/nfl/engine/night"), import("../../src/lib/career/nfl/engine/auto")]);
  const rng = makeRng(11);
  type Session = ReturnType<typeof open.openSession>;
  const downs = (s: Session, ask: GameAsk, most: number) => {
    let n = 0;
    for (let b = s.next(); b && n < most; b = n < most ? s.next() : null) {
      const d = b.down;
      for (let i = 0; i < 2400 && !d.sim.result; i++) {
        if (d.sim.phase === "pre") d.sim.snap();
        else auto.autoStep(d, 0.7, rng);
        d.step();
      }
      s.done(d.report());
      open.keepSession(ask, O, s);
      n++;
    }
    return n;
  };
  const stand = (s: Session) => ({ score: [...s.score], q: s.game.q, clock: s.game.clock, downs: s.downs.length });
  return {
    leave(ask: GameAsk) {
      const s = open.openSession(ask, O);
      downs(s, ask, 8);
      return { of: night.nightOf(ask), stand: stand(s) };
    },
    resume(ask: GameAsk, was: { of: string; stand: unknown }) {
      if (night.nightOf(ask) !== was.of) throw new Error(`the save asks for another game now: ${night.nightOf(ask)} was ${was.of}`);
      if (!night.keptNight(was.of)) throw new Error("the kept game isn't found");
      const s = open.openSession(ask, O);
      const back = same(was.stand, stand(s));
      downs(s, ask, 500);
      s.finish();
      return { back, result: s.result() };
    },
  };
}
async function basketball() {
  const [game, night, thumb] = await Promise.all([import("../../src/lib/career/nba/engine/game"), import("../../src/lib/career/nba/engine/night"), import("../../src/lib/career/nba/engine/thumb")]);
  const rng = makeRng(11);
  type G = InstanceType<typeof game.CareerGame>;
  const stretch = (g: G) => {
    const t = new thumb.Thumb(g.hoop as never, rng, 0.6);
    for (let q = 0; q < 32400; q++) {
      t.press();
      if (g.tick()) break;
    }
    g.settle();
  };
  const stand = (g: G) => g.stand() as any;
  return {
    leave(ask: GameAsk) {
      const g = new game.CareerGame(ask as never, { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true } as never);
      for (let i = 0; i < 3 && g.carry(); i++) stretch(g);
      night.keepNight(night.nightOf(ask as never), g);
      return { of: night.nightOf(ask as never), stand: structuredClone(stand(g)) };
    },
    resume(ask: GameAsk, was: { of: string; stand: unknown }) {
      if (night.nightOf(ask as never) !== was.of) throw new Error(`the save asks for another game now: ${night.nightOf(ask as never)} was ${was.of}`);
      const kept = night.keptNight(was.of);
      if (!kept) throw new Error("the kept game isn't found");
      const work = night.reopen(kept, () => new game.CareerGame(kept.ask, kept.tune));
      let r = work.next();
      while (!r.done) r = work.next();
      const g = r.value;
      if (!g) throw new Error("the kept game can't be had back");
      // Under a newer build the app sets the scoreboard down as it was left, then plays on to his next turn (reopen → from9 → carry). So the board
      // is checked as set down, before that, and the reopened game against the same two steps.
      const board = (x: any) => ({ score: x.eng.sides.map((s: any) => s.score), clock: x.eng.game });
      const down = new game.CareerGame(kept.ask, kept.tune);
      down.from9(structuredClone(kept.stand));
      let back = same(board(was.stand), board(down.stand()));
      if (back === "ok") {
        if (!down.over) down.carry();
        back = same(board(down.stand()), board(g.stand()));
        if (back === "ok" && same(board(was.stand), board(g.stand())) !== "ok") back = "ok (he had been on the bench: played on to his next turn)";
      }
      while (g.carry()) stretch(g);
      return { back, result: g.result() };
    },
  };
}
// (Versions before Dec 29 have no half-played game to keep: the old code then makes the other saves, and those two rows stay empty.)
const game = await (sport === "nfl" ? football() : basketball()).catch((e) => {
  if (mode === "make") return null;
  throw e;
});

if (mode === "make") {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const pos = sport === "nfl" ? "WR" : "SG", t = k.engine.tables[pos]!;
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[0]!.id, build: t.starters[0]!.build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 5, 1);
  const keep = async (name: string, save: CareerSave, left?: { todo: string; of: string; stand: unknown }) => {
    await store.writeCareer(save, store.cardOf(k, save, ovrOf(k, save.player)));
    dumpPhone(slug(name), { save, view: view(save), left });
    console.log(`made ${sport} ${name}: age ${save.player.age}, ${now(save).stage}, next ${now(save).todos[0]!.id}`);
    localStorage.clear();
  };
  const until = (test: () => boolean) => {
    for (let i = 0; i < 700 && !test(); i++) s = one(s);
    if (!test()) throw new Error(`never got there: ${now(s).stage} ${now(s).todos[0]?.id} age ${s.player.age}`);
  };
  const games = (stage: string, n: number) => {
    let seen = 0;
    until(() => now(s).stage === stage && now(s).todos[0]!.kind === "game" && seen++ >= n);
  };
  const leave = async (name: string) => {
    if (!game) return;
    // (A man on the bench can sit a whole game out: the next one then, until he has played some of one.)
    for (let i = 0; i < 12; i++) {
      const todo = now(s).todos[0]!.id;
      const left = game.leave(askFor(k, s, todo, "full", EARN));
      if ((left.stand as { downs?: number }).downs !== 0) return keep(name, s, { todo, ...left });
      const stage = now(s).stage;
      s = one(s);
      games(stage, 0);
    }
    throw new Error("he never gets on the field");
  };
  games("hs", 2);
  await keep("school", s);
  games("college", 3);
  await keep("college", s);
  await leave("game left at college");
  s = one(s);
  until(() => now(s).todos[0]!.kind === "draft");
  await keep("draft night", s);
  games("pro", 5);
  await keep("pro mid-season", s);
  await leave("game left as a pro");
  // (The summer: football's camp choice, basketball's new deal, a year older.)
  const age = s.player.age;
  until(() => s.player.age > age && ["p:camp", "deal", "camp"].includes(now(s).todos[0]!.id));
  await keep("pro summer", s);
  process.exit(0);
}

const rows: Row[] = [];
for (const name of CASES) {
  const row: Row = { part: `career ${sport}`, name, loads: "-", kept: "-", step: "-", resume: "-" };
  rows.push(row);
  if (/game left/.test(name) && !existsSync(slug(name))) continue;
  try {
    const was = loadPhone<{ save: CareerSave; view: ReturnType<typeof view>; left?: { todo: string; of: string; stand: unknown } }>(slug(name));
    const card = (await store.listCareers(sport))[0];
    const s = await store.loadCareer(sport, 0);
    if (!s || !card) throw new Error(s ? "no card in the list" : "the app doesn't take the save");
    row.loads = "ok";
    const all = same(was.save, s), seen = same(was.view, view(s));
    row.kept = all === "ok" ? seen : `${all} (stored) ${seen}`;
    if (was.left) {
      const r = game!.resume(askFor(k, s, was.left.todo, "full", EARN), was.left);
      row.resume = r.back;
      const after = finishGame(k, s, was.left.todo, askFor(k, s, was.left.todo, "full", EARN), r.result).save;
      row.step = after.facts.length >= s.facts.length && now(after).todos[0]?.id !== was.left.todo ? "ok" : "FAIL the finished game isn't booked";
    } else {
      let a = s;
      for (let i = 0; i < 8; i++) a = one(a);
      await store.writeCareer(a, store.cardOf(k, a, ovrOf(k, a.player)));
      const b = (await store.loadCareer(sport, 0))!;
      const lost = same(s.facts, b.facts.slice(0, s.facts.length));
      const who = same({ n: [s.player.id, s.player.first, s.player.last, s.player.pos], body: s.player.body }, { n: [b.player.id, b.player.first, b.player.last, b.player.pos], body: b.player.body });
      row.step = lost === "ok" && who === "ok" && now(b).todos.length ? "ok" : `FAIL after 8 steps: history ${lost}, player ${who}, ${now(b).todos.length} things to do`;
    }
  } catch (e) {
    const x = failed(e);
    if (row.loads === "-") row.loads = x;
    else if (row.resume === "-" && /game left/.test(name)) row.resume = x;
    else row.step = x;
  }
}
report(rows);
