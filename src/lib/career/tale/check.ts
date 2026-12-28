/**
 * Career — what's wrong with a story pack, in words. It reads every moment, then plays the pack through thousands of made-up careers with random
 * answers and watches what happens. `src/lib/career/tale/shared.test.ts` runs it on the shared people; a sport's own test runs it on its pack:
 *
 *   expect(checkPack(PACK)).toEqual([]);
 *
 * A pack that reads its own world gives `make` (a new save to start from) and `turn` (what a step does to it), so its conditions can come true.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { CareerSave, Stage } from "../contract";
import { BANNED, STOCK } from "../story/check";
import { newStory } from "../story/engine";
import { answerTale, isTale, startTale, taleBefore, taleStep, type TaleKit } from "./engine";
import type { Moment, TaleGame, TalePack, TaleState } from "./types";

export interface CheckOptions {
  careers?: number;
  /** A save to start from, before the story is put on it. */
  make?: (seed: number) => CareerSave;
  /** One step of a career: a new save, and the game if there was one. Left out: a made-up career that knows both sports' facts. */
  turn?: (s: CareerSave, rng: ReturnType<typeof makeRng>) => { save: CareerSave; game?: TaleGame; ahead?: number };
  /** Marks somebody else writes. */
  given?: string[];
}
type Fake = { stage: Stage; season: number; wk: number; start: boolean; yrs: number; star: boolean };
const LENGTH = 300, BUTTON = 60;

/** A career with nothing in it but what stories look at: stages, seasons, games, a job won and lost, and the facts that come with them. */
export function fakeCareer(seed: number, sport: CareerSave["sport"] = "nba"): CareerSave {
  const world: Fake = { stage: "hs", season: 2026, wk: 0, start: true, yrs: 0, star: seed % 3 === 0 };
  const player = { id: "me-t", first: "Sam", last: "Carver", num: "7", town: "Dayton", origin: "smalltown", sport, pos: sport === "nba" ? "SG" : "WR", age: 17, persona: { me: 0, loud: 0, brand: 0 }, badges: {}, wear: 0, points: 0 };
  return { v: 1, sport, slot: 0, seed, created: 0, updated: 0, player, world, facts: [], story: newStory(seed, "Carver"), storyMode: "full" } as unknown as CareerSave;
}
export const fakeWorld: TaleKit["world"] = {
  now: (w) => ({ stage: (w as Fake).stage, season: (w as Fake).season, when: `Week ${(w as Fake).wk}`, team: null, todos: [] }),
  people: (w) => ((w as Fake).stage === "hs" ? [] : [{ role: "coach", name: (w as Fake).stage === "college" ? "Coach Ames" : "Coach Pell" }]),
};
const WEEKS: Record<Stage, number> = { hs: 8, college: 14, predraft: 6, pro: 22, retired: 1 };
export function fakeTurn(s: CareerSave, rng: ReturnType<typeof makeRng>): { save: CareerSave; game?: TaleGame; ahead?: number } {
  let w = { ...(s.world as Fake) };
  const facts = [...s.facts], file = (k: string, v?: string | number, t?: string) => void facts.push({ k, ...(v === undefined ? {} : { v }), ...(t ? { t } : {}), s: w.season, at: s.story.step + 1 });
  let age = s.player.age, game: TaleGame | undefined, ahead = 0;
  if (w.wk < WEEKS[w.stage]) {
    w.wk++;
    if (w.stage !== "predraft" && w.stage !== "retired" && rng.next() < 0.7) {
      ahead = w.stage !== "hs" && rng.next() < 0.12 ? 2 + rng.int(9) : 1;
      const good = rng.next(), won = rng.next() < 0.5;
      if (rng.next() < (w.star && w.stage === "pro" ? 0 : 0.14)) (w.start = !w.start), file(w.start ? "starter" : "benched");
      game = { won, margin: (won ? 1 : -1) * (1 + rng.int(24)), stats: { pts: Math.round(good * 34), reb: rng.int(12), ast: rng.int(10), min: 12 + rng.int(26), ptd: rng.int(4), int: rng.int(3), pyd: rng.int(380), rec: rng.int(11), recyd: rng.int(160), rectd: rng.int(3), car: rng.int(26), ryd: rng.int(170), rtd: rng.int(3), tkl: rng.int(12), sack: rng.int(3) }, started: w.start };
      for (let i = 0; i < ahead; i++) file(won ? "game.win" : "game.loss");
      if (good > 0.93) file("game.big", "clutch");
      if (rng.next() < 0.03) file("injury", "Ankle");
      if (w.stage === "hs" && rng.next() < 0.4) file("offer", "State", "State offered");
      w.wk += ahead - 1;
    }
  } else {
    file("season.over");
    w = { ...w, wk: 0, season: w.season + 1, yrs: w.yrs + 1 };
    age++;
    const go = (stage: Stage) => ((w = { ...w, stage, yrs: 0, start: w.star || rng.next() < 0.5 }), file("stage", stage));
    if (w.stage === "hs") file("commit", "ST", "Signed with State"), go("college");
    else if (w.stage === "college") {
      if (rng.next() < 0.25) file("transfer", "TC", "Transferred to Tech");
      else if (rng.next() < 0.5 || w.yrs > 2) file("declare"), go("predraft");
    } else if (w.stage === "predraft") (rng.next() < 0.8 ? file("draft.pick", 1 + rng.int(200)) : file("draft.undrafted")), go("pro"), file("contract", 4);
    else if (w.stage === "pro") {
      if (rng.next() < 0.2) file("contract", 3);
      if (rng.next() < 0.15) file("trade", "XX");
      if (rng.next() < 0.2) file("allstar");
      if (age > 33 && rng.next() < 0.4) file("retire"), go("retired");
    }
  }
  return { save: { ...s, world: w, facts, player: { ...s.player, age } }, ...(game ? { game } : {}), ...(ahead ? { ahead } : {}) };
}

/** Everything said in a moment, whoever says it, as far as it can be read without playing it. */
const plain = (m: Moment) => [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])].flatMap((l) => (typeof l.t === "string" ? [l.t] : []));
function words(say: (m: string) => void, t: string, most: number) {
  if (BANNED.test(t)) say(`"${BANNED.exec(t)![0]}" isn't allowed`);
  if (STOCK.test(t)) say(`"${STOCK.exec(t)![0]}" is a stock line`);
  if (t.includes("—")) say("no long dashes in dialogue");
  if (t.length > most) say(`"${t.slice(0, 40)}" is ${t.length} characters: ${most} at most`);
  if (/\bundefined\b|\bNaN\b|\[object|\{[a-z.:]+\}/i.test(t)) say(`"${t.slice(0, 60)}" has a hole in it`);
}

export function checkPack(pack: TalePack, o: CheckOptions = {}): string[] {
  const out = new Set<string>();
  const ids = new Set<string>(), lines = new Map<string, string>(), ends = new Map<string, Set<string>>(), wrote = new Map<string, string>();
  const people = new Set(pack.people((o.make ?? fakeCareer)(1)).map((p) => p.id));
  for (const m of pack.moments) {
    const say = (x: string) => void out.add(`${m.id}: ${x}`);
    if (ids.has(m.id)) say("the id is used twice");
    ids.add(m.id);
    if (!/^(all|nba|nfl)\.[a-z]+\.[a-z0-9-]+$/.test(m.id) || !m.id.startsWith(`${m.thread}.`)) say("the id should be its thread and a name: nba.bell.the-book");
    if (!m.stage.length) say("needs a stage");
    if (m.kind === "talk" && !m.place) say("a talk needs a place");
    if (m.kind === "headline" && !m.title) say("a headline needs a title");
    if (m.kind === "headline" && m.choices) say("a headline can't be answered: the paper has no buttons");
    if (m.choices && (m.choices.length < 2 || m.choices.length > 4)) say("two to four answers");
    if (m.end) (ends.get(m.thread) ?? ends.set(m.thread, new Set()).get(m.thread)!).add(m.end);
    for (const t of plain(m)) {
      words(say, t, LENGTH);
      if (t.length > 14) {
        if (lines.has(t)) say(`repeats a line from ${lines.get(t)}: "${t.slice(0, 50)}"`);
        lines.set(t, m.id);
      }
    }
    for (const c of m.choices ?? []) {
      words(say, c.t, BUTTON);
      if (!c.lines?.length && !c.do?.length) say(`answer "${c.id}" does nothing`);
    }
    const all = [...(m.do ?? []), ...(m.choices ?? []).flatMap((c) => c.do ?? [])];
    for (const e of all) {
      if ("mark" in e) wrote.set(e.mark, m.id);
      const who = "close" in e ? e.close : "respect" in e ? e.respect : "silent" in e ? e.silent : null;
      if (who && !people.has(who)) say(`"${who}" isn't one of its people`);
      if ("trust" in e && Math.abs(e.trust) > 5) say("trust moves by five at most");
      if ("world" in e && !pack.world) say(`a door "${e.world}" and nobody to open it`);
    }
  }

  // ---- played
  const reads = new Set<string>(), played = new Set<string>(), ended = new Set<string>(), picked = new Set<string>();
  const watch = (t: TaleState): TaleState => ({ ...t, marks: new Proxy(t.marks, { get: (x, k) => (typeof k === "string" && reads.add(k), Reflect.get(x, k)), has: (x, k) => (typeof k === "string" && reads.add(k), Reflect.has(x, k)) }) });
  // (Only its own reading is watched: the engine copies marks when it writes one, and a copy isn't a reader.)
  // (Read unpaced: what a paced story holds back for another day isn't a moment that can never come.)
  const { pace: _, ...all } = pack;
  const spied: TalePack = { ...all, moments: pack.moments.map((m) => ({ ...m, if: (n) => m.if({ ...n, tale: watch(n.tale) }), lines: m.lines.map((l) => ({ ...l, ...(l.if ? { if: (n) => l.if!({ ...n, tale: watch(n.tale) }) } : {}), ...(typeof l.t === "function" ? { t: (n) => (l.t as (x: typeof n) => string)({ ...n, tale: watch(n.tale) }) } : {}) })), ...(m.choices ? { choices: m.choices.map((c) => ({ ...c, ...(c.if ? { if: (n) => c.if!({ ...n, tale: watch(n.tale) }) } : {}), ...(c.lines ? { lines: c.lines.map((l) => ({ ...l, ...(l.if ? { if: (n) => l.if!({ ...n, tale: watch(n.tale) }) } : {}) })) } : {}) })) } : {}) })) };
  const k: TaleKit = { world: fakeWorld, tale: [spied] };
  for (let i = 0; i < (o.careers ?? 2000); i++) {
    const rng = makeRng(mixSeed(i, "tale-check"));
    let s = startTale([spied], (o.make ?? fakeCareer)(i));
    if (i % 5 === 4) s = { ...s, storyMode: "light" };
    // One in ten skips everything he can and comes back to it later.
    const lazy = i % 10 === 3;
    const said = new Set<string>();
    const hear = (id: string, t: string) => {
      if (t.length <= 14) return;
      if (said.has(t)) out.add(`${id}: says "${t.slice(0, 50)}" a second time in one career`);
      said.add(t);
    };
    /** Everything that waits, seen and answered. */
    const through = () => {
      for (let guard = 0; s.story.queue.length && guard < 30; guard++) {
        const q = s.story.queue[0]!;
        if (!isTale(q)) break;
        const m = pack.moments.find((x) => x.id === q.id)!;
        // (A season he skipped, told short: season.ts. Nobody wrote it, and it asks nothing.)
        if (!m) {
          s = answerTale([spied], k, s, q.id);
          continue;
        }
        if (!played.has(q.id)) played.add(q.id);
        if (m.end && s.tale!.threads[m.thread]?.end === m.end) ended.add(`${m.thread}:${m.end}`);
        if (m.kind === "phone") for (const w of q.tale.with) {
          const p = s.tale!.people[w];
          // (Silent since this very moment is his answer to it, which comes after.)
          if (p && (p.silent || p.where === "gone") && s.tale!.seen[q.id]!.at !== q.at) out.add(`${q.id}: ${w} doesn't answer, and texts`);
        }
        const say = (x: string) => void out.add(`${q.id}: ${x}`);
        if (!q.tale.brief) for (const b of q.beats) words(say, b.t, LENGTH), hear(q.id, b.t);
        if (q.title) words(say, q.title, 90);
        if (lazy && q.choices && !q.tale.brief && rng.next() < 0.6) {
          s = answerTale([spied], k, s, q.id);
          // (One that is too late by now drops out instead: `drops`.)
          const late = [spied].some((p) => p.moments.some((m) => s.tale!.seen[m.id] && m.drops?.includes(q.id)));
          if (!late && !s.tale!.open.includes(q.id)) say("skipping it lost its choice");
          break;
        }
        const pick = q.choices?.[rng.int(q.choices.length)];
        if (q.choices && !pick) say("asks and has no answers");
        if (pick) {
          picked.add(`${q.id}:${pick.id}`);
          for (const b of pick.then ?? []) words(say, b.t, LENGTH), hear(q.id, b.t);
        }
        s = answerTale([spied], k, s, q.id, pick?.id);
        if (s.tale!.open.includes(q.id)) say("answered, and still open");
      }
    };
    for (let step = 0; step < 520; step++) {
      if (k.world.now(s.world, s.player).stage === "retired" && step > 3 && !s.story.queue.length) break;
      // (What is said before a game is over before the game is.)
      if (rng.next() < 0.6) (s = taleBefore([spied], k, s, `game${step}`)), through();
      const before = s.story.queue.length;
      const t = (o.turn ?? fakeTurn)(s, rng);
      const told = taleStep([spied], k, t.save, { games: t.ahead ?? (t.game ? 1 : 0), last: t.game });
      s = { ...told.save, story: { ...told.save.story, step: told.save.story.step + 1 } };
      // (Some stories end without a word.)
      for (const [id, x] of Object.entries(s.tale!.threads)) if (x.end) ended.add(`${id}:${x.end}`);
      // (What comes after a career comes at once: there are no more days to spread it over.)
      if (told.came > 2 && (t.ahead ?? 0) <= 1 && k.world.now(s.world, s.player).stage !== "retired") out.add(`more than two after one game: ${s.story.queue.slice(before).map((q) => q.id).join(", ")}`);
      if (s.story.queue.length > before + 12) out.add("a pile of moments at once");
      through();
    }
  }
  for (const [mk, id] of wrote) if (!reads.has(mk) && !pack.later?.[mk]) out.add(`${id}: nothing reads the mark "${mk}" (or list it in \`later\`)`);
  for (const r of reads) if (!wrote.has(r) && !o.given?.includes(r) && r !== "toJSON" && !r.startsWith("Symbol")) out.add(`reads the mark "${r}", and nothing writes it`);
  for (const m of pack.moments) {
    // (With nothing to say it is never shown: that is what it is for.)
    if (!played.has(m.id) && (m.lines.length || m.choices)) out.add(`${m.id}: never came up in ${o.careers ?? 2000} careers`);
    for (const c of m.choices ?? []) if (played.has(m.id) && !picked.has(`${m.id}:${c.id}`)) out.add(`${m.id}: answer "${c.id}" was never on offer`);
  }
  for (const [t, es] of ends) for (const e of es) if (!ended.has(`${t}:${e}`)) out.add(`${t}: the ending "${e}" can't be reached`);
  for (const t of new Set(pack.moments.map((m) => m.thread))) if (!ends.has(t)) out.add(`${t}: has no ending`);
  return [...out];
}
