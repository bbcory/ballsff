/**
 * What is each football rating worth to somebody who plays him? The same games twice, arcade rules, one rating at 68 and at 88, and the rest
 * those of an average build of his position (nobody is 78 at everything, and a man that slow hides every other rating), with a thumb that uses the rating it is about: a power back lowers his shoulder, a jump-ball man goes up, a corner jumps routes.
 *   bun scripts/career-nfl/ratings.ts <POS> <games> [k,k]     (through heavy.sh). FROMTO=60,90  THUMB=0.7  PLAIN=1 : the ordinary thumb for all.
 * One line for each: what moved for sure, on its own job first. z = the change over its error, the same games compared one by one.
 */
import { readFileSync } from "node:fs";
import { makeRng, type Rng } from "../../src/lib/games/rng";
import { blankBuild } from "../../src/lib/career/math";
import type { BuilderTable, CareerPlayer, Ratings } from "../../src/lib/career/contract";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";
import type { CareerDown } from "../../src/lib/career/nfl/engine/down";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { SHAPE, type Move } from "../../src/lib/rebuild/play/arcade";
import { cpuCarry } from "../../src/lib/rebuild/play/sim";
import { SKILL as SLICES } from "../../src/lib/career/nfl/engine/slices";
import { KEEN } from "../../src/lib/career/nfl/engine/keen";
import { RATED, STAR } from "../../src/lib/rebuild/play/rated";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos = "RB", games = "12", only = ""] = process.argv.slice(2);
const G = Number(games), SKILL = Number(process.env["THUMB"] ?? 0.7), PLAIN = !!process.env["PLAIN"], [LOW, HIGH] = (process.env["FROMTO"] ?? "68,88").split(",").map(Number) as [number, number];
const t = (tables() as any)[pos] as BuilderTable, attrs = t.groups.flatMap((g) => g.attrs), body = blankBuild(t).body, want = only.split(",").filter(Boolean);
const man = (r: Ratings): CareerPlayer => ({ id: "me-1", first: "A", last: "B", num: "1", town: "", origin: "", sport: "nfl", pos, age: 26, body, ceil: r, now: r, part: {}, points: 0, breaks: 0, look: {}, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 }) as any;
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), team = (x: number) => ({ name: "", ab: save.teams[x]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save, x) });

RATED.add(pos);
// TRY={"per":2} : other numbers for how much they mind him (keen.ts), to find the right ones.
if (process.env["BEST"]) Object.assign(STAR, JSON.parse(process.env["BEST"]));
if (process.env["TRY"]) Object.assign(KEEN[pos as "RB"]!, JSON.parse(process.env["TRY"]));
/** The average of the builds the position offers, at 26. */
const usual: Ratings = Object.fromEntries(attrs.map((k) => [k, Math.round(t.starters.reduce((s, x) => s + (t.start(x.build, 26)[k] ?? 70), 0) / t.starters.length)]));
/** With the ball: the move this rating is for. (Awareness: for somebody who makes the same move whatever comes.) */
const CARRY: Record<string, Move> = { pow: "power", str: "power", bsc: "power", elu: "juke", agi: "juke", acc: "spin", awr: "juke" };
/** A passer: how far downfield he likes to throw. */
const DEPTH: Record<string, [number, number]> = { ths: [-9, 9], thm: [9, 18], thd: [18, 70], thp: [16, 70] };
function thumb(d: CareerDown, k: string, rng: Rng) {
  const { sim, me } = d as any;
  if (PLAIN || sim.result || sim.phase === "pre") return autoStep(d, SKILL, rng);
  if ((sim.oo && !d.mine) || sim.holeOn) return autoStep(d, SKILL, rng);
  // (Just through it: the way he flicked, before he looks for the next lane.)
  if (sim.gap?.said && d.mine && sim.t - sim.gap.said.at < 0.6) return void sim.steerDir(0, 0);
  const look = sim.tick % 6 === 0;
  const move = CARRY[k];
  // The answer to the man in front of him is the one he is built for, most of the time and more or less on time.
  // Without one of his own he gives the right answer to how the man comes, if he has seen it for a third of a second; else what he does best.
  if (d.mine && sim.duel && duel.id !== sim.duel.id) [duel.id, duel.at] = [sim.duel.id, sim.t];
  const fit = d.mine && sim.duel && sim.duel.how ? SHAPE[(sim.duel.how === "wrap" ? "side" : sim.duel.how) as "side"].move : null;
  if (!move && fit && sim.plan?.id === sim.duel.id && !duel.set && sim.t - duel.at > 0.33) [sim.plan.move, duel.set] = [fit, true];
  const mv = move ?? (me.p.a.pow > me.p.a.elu + 6 ? "power" : "juke");
  if (d.mine && sim.duel && sim.plan?.id !== sim.duel.id) duel.set = false;
  if (d.mine && sim.duel && sim.plan?.id !== sim.duel.id) sim.plan = { id: sim.duel.id, move: rng.next() < 0.35 + SKILL * 0.6 ? mv : null, when: 0.05 + rng.next() * 0.2 };
  // Shown a lane, he runs where it is (sight.ts).
  // (A person needs about a quarter of a second to see it change and move his thumb, and doesn't look every time.)
  if (sim.lane !== seen.now) [seen.was, seen.now, seen.at] = [seen.now, sim.lane, sim.t + 0.2 + rng.next() * 0.15 + (rng.next() < 0.25 ? 9 : 0)];
  const lane = sim.t >= seen.at ? seen.now : seen.was;
  // (His moves he makes as ever: only where he runs is the lane's.)
  if (d.mine && lane && sim.lane) return void (cpuCarry(sim), sim.steerDir(Math.sin(lane.a), Math.cos(lane.a)));
  // Through the hole as it was drawn up, and then for the lane.
  if (d.mine && d.job === "skill" && (!sim.o.play.run || me.y > sim.o.play.run.aim[1])) return void cpuCarry(sim);
  if (d.job === "qb" && sim.phase === "live") {
    // Somebody is about to get to him: he dodges, if he sees it in time.
    const r = sim.rusher;
    if (r && r.eta < 0.3 && dodge.id !== r.id) { dodge.id = r.id; if (rng.next() < SKILL) sim.dodge(); }
    const far = DEPTH[k];
    if (far && look && sim.t > (far[0] > 15 ? 1.9 : far[0] > 5 ? 1.4 : 0.9)) {
      const to = sim.targets.filter((r: any) => r.y >= far[0] && r.y < far[1] && (sim.rings[r.id] ?? 0) >= 1).sort((a: any, b: any) => (sim.rings[b.id] ?? 0) - (sim.rings[a.id] ?? 0) || b.y - a.y)[0];
      if (to && sim.lookAt(to.id)) return void sim.throwTo(to.id, far[0] > 15 ? 0.5 : 0.2);
    }
    // On the move: out to the side, and throws from there.
    if (k === "tor" && sim.t > 0.8 && sim.t < 3.4 && sim.o.play.kind !== "screen") {
      sim.moveQb(me.x < 20 ? -1 : 1, 0.1);
      const to = look && sim.t > 1.5 ? sim.targets.filter((r: any) => (sim.rings[r.id] ?? 0) >= 1).sort((a: any, b: any) => (sim.rings[b.id] ?? 0) - (sim.rings[a.id] ?? 0))[0] : null;
      if (to && sim.lookAt(to.id)) sim.throwTo(to.id, 0.2);
      return;
    }
    // Waits for it with a man in his face; and one who trusts his feet, or that he is hard to bring down, waits until he is right there.
    if (k === "tup" && sim.pressure < 0.55 && sim.t < 3) return;
    if ((k === "agi" || k === "str") && sim.pressure < 0.85 && sim.t < 4) return;
    // Runs when nobody is open.
    if (["elu", "spd", "acc", "agi", "bsc", "str"].includes(k) && sim.t > 1.9 && !sim.targets.some((r: any) => sim.rings[r.id] === 2)) return void sim.moveQb(me.x < 20 ? -0.35 : 0.35, 1);
  }
  if (d.job === "skill" && sim.ball.air?.to === me.id) {
    const left = sim.ball.air.dur - sim.ball.air.t;
    sim.moveMe(0, 0);
    if (left < 0.2 && left > 0.17 && rng.next() < SKILL) sim.grab(k === "cit" || k === "str" ? 1 : k === "yac" || k === "elu" || k === "spd" ? 2 : sim.catchIsOpen ? 0 : 1);
    return;
  }
  // Held up: he reads how the blocker was set a third of a second ago, as a person does, and is right most of the time.
  if (d.job === "def" && sim.lockedBy) {
    hist.push(sim.tellNow);
    if (hist.length > 20) hist.shift();
    if (look && sim.shedCd <= 0 && rng.next() < 0.3 + SKILL * 0.4) { const w = hist[0]!; const ok = sim.rushMove(rng.next() < 0.4 + SKILL * 0.55 ? w : (w + 1 + rng.int(2)) % 3); tried[ok ? 0 : 1]++; }
    return;
  }
  hist.length = 0;
  // A ball hawk goes for it, a man with hands on defense only knocks it down.
  if (d.job === "def" && k === "bsk") {
    const air = sim.ball.air;
    if (air && Math.hypot(me.x - air.x1, me.y - air.y1) < 2.6 && air.dur - air.t < 0.3 && air.dur - air.t > 0.27 && rng.next() < SKILL) return void sim.playBall(1);
  }
  autoStep(d, SKILL, rng);
}
/** The lane as he has taken it in. */
const seen: { was: any; now: any; at: number } = { was: null, now: null, at: 0 };
const dodge = { id: "" };
const duel = { id: "", at: 0, set: false };
const hist: number[] = [], tried: [number, number] = [0, 0];
type Tally = Map<string, [number, number]>;
const add = (T: Tally, k: string, v: number, n = 1) => { const x = T.get(k) ?? [0, 0]; T.set(k, [x[0] + v, x[1] + n]); };
/** HOT=1: his takeover on for every down (this slice's), against never. Its thumb is that of the slice's first rating. */
let hotSlice: string | null = null, lit = false, sigName = "";
/** SEASON=80,92 : seventeen games of a man of that overall, his takeover filling and lit the way it really is ("real"), or never. */
let real = false;
function game(r: Ratings, k: string, seed: number): Tally {
  const T: Tally = new Map(), g: any = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 700 + seed + Number(process.env["FRESH"] ?? 0), player: hotSlice ? { ...man(r), pie: pieFor(hotSlice) } : man(r), us: team(seed % 32), them: team((seed * 7 + 9) % 32), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 } as any), rng = makeRng(seed + 1);
  g.arcade = [0, 0];
  if (hotSlice) { const s = g.sigs[0]; sigName = s?.name ?? "none"; g.sigs.splice(0, 9, ...(s && real ? [s] : lit && s ? [{ ...s, downs: 9999 }] : [])); }
  const f: Record<string, number> = {};
  let worth = 0;
  const drives = new Map<number, number>();
  for (let b = g.next(), n = 0; b && n < 400; b = g.next(), n++) {
    if (real && b.ready && g.takeOver()) { b = g.beat; add(T, "takeovers a game", 1, 0); }
    if (real && b.hot) add(T, "plays with it on a game", 1, 0);
    add(T, "his plays a game", 1, 0);
    if (lit && g.hotLeft <= 0) { g.heat = 1; if (g.takeOver()) b = g.beat; }
    const d = b.down, s = d.sim;
    let top = 0, to10 = 0;
    [seen.was, seen.now, seen.at] = [null, null, 0];
    const rusher = d.job === "def" && s.rushes(d.me) && s.o.play.kind === "pass";
    let [bk, loose, stun, miss] = [0, 0, 0, 0];
    const down = new Map<string, number>();
    let [beat, first, hold, got] = [0, 0, 0, -1];
    let [cuts, cutAt, before] = [0, -9, 0];
    let [open, seen2] = [0, 0];
    duel.id = dodge.id = "";
    let [hot, onMove, near] = [false, false, 99];
    for (let i = 0; i < 2400 && !s.result; i++) {
      if (s.phase === "pre") s.snap(); else thumb(d, k, rng);
      if (s.phase === "live") [hot, onMove] = [s.pressure > 0.55, Math.hypot(s.qb.vx, s.qb.vy) > 2];
      if (s.ball.air) near = Math.hypot(d.me.x - s.ball.air.x1, d.me.y - s.ball.air.y1);
      d.step();
      const v = Math.hypot(d.me.vx, d.me.vy);
      if (s.phase === "live" && s.t > 1) (seen2++, (open += +((s.rings[d.me.id] ?? 0) === 2)));
      if (v > top) top = v;
      if (!to10 && v > 5.5) to10 = s.t;
      if (d.mine) for (const e of s.ents) {
        if (e.side !== "d") continue;
        if (e.stun > 0.6 && !(down.get(e.id)! > 0) && Math.hypot(e.x - d.me.x, e.y - d.me.y) < 2.2) { if (!beat) first = 1; beat++; }
        down.set(e.id, e.stun);
      }
      if (d.me.eng) hold += 1 / 60;
      if (d.job === "skill" && s.phase === "live" && !s.o.play.run) {
        if (Math.abs(s.t - 1) < 0.009) add(T, "yards downfield after a second", d.me.y - d.me.sy);
        const c = (s.events as string[]).filter((e) => e.startsWith("cut:") && e !== "cut:fake").length;
        if (c > cuts) (cuts = c, cutAt = s.t, before > 2 && add(T, "speed he keeps in his cut %", 100 * v, before));
        before = v;
        if (Math.abs(s.t - cutAt - 0.5) < 0.009) add(T, "speed half a second after his cut, mph", v * 2.0455);
      }
      if (d.mine && d.job === "skill") { if (got < 0) got = s.t; if (Math.abs(s.t - got - 0.8) < 0.009) add(T, "speed 0.8 s after he has it, mph", v * 2.0455); }
      if (d.job === "def" && s.phase === "run" && d.me.stun > 0.1 && stun <= 0) { if (d.me.stun > 0.4) miss++; add(T, "seconds on the ground after a miss", d.me.stun); }
      stun = d.me.stun;
      if (rusher && s.phase === "live") { const m = d.me.mark ? s.byId.get(d.me.mark) : undefined; if (m && !d.me.free) bk = Math.max(bk, -0.6 - m.y); if (d.me.free && !loose) loose = s.t; }
    }
    const p = d.report(), x = p.result, me = d.me.id;
    if (s.o.play.kind !== "run") drives.set(g.drive, (drives.get(g.drive) ?? 0) + (x.target === me && ["pass", "inc", "int"].includes(x.kind) ? 1 : 0));
    if (s.o.play.kind === "pass" && d.job === "skill") add(T, "two men on him %", s.o.double ? 100 : 0);
    if (x.kind === "pass" && x.target === me && x.yards >= 40) add(T, "catches of 40 a game", 1, 0);
    g.done(p);
    worth += p.score;
    if (d.job === "skill" && x.target === me && (x.kind === "run" || x.kind === "pass") && !x.td && x.by) { add(T, "tacklers beaten %", 100 * beat, beat + 1); add(T, "first man missed %", 100 * first); add(T, "men beaten after the first, a run", Math.max(0, beat - 1)); }
    if (d.job === "skill" && hold > 0.1) add(T, s.o.play.kind === "run" ? "run block held, seconds" : "pass block held, seconds", hold);
    if (x.target === me && ["pass", "inc", "int"].includes(x.kind) && false) add(T, "caught with a man on him %", x.kind === "pass" ? 100 : 0);
    if (d.job === "def") { const got = x.by === me && ["run", "pass", "fum"].includes(x.kind) ? 1 : 0; if (miss || got) add(T, "tackles he misses %", 100 * miss, miss + got); }
    if (x.by === me && (x.kind === "run" || x.kind === "pass")) add(T, "yards on his tackles", x.yards);
    if (d.job === "skill" && d.me.y !== undefined && s.o.play.kind === "pass") { const ev = s.events as string[], jam = ev.includes(`jam:${me}`); if (jam || ev.includes(`release:${me}`)) add(T, "jammed at the line %", jam ? 100 : 0); }
    if (process.env["WHY"] && x.target === me && (x.kind === "pass" || x.kind === "run")) { add(T, `WHY played ${x.kind} yards a game`, x.yards, 0); add(T, `WHY played ${x.kind}s a game`, 1, 0); }
    if (process.env["WHY"] && s.o.play.kind === "pass" && d.job === "skill") { const w = `${s.o.double ? "two on him" : "one"} v ${s.o.look}`; add(T, `WHY ${w}: his`, x.target === me ? 100 : 0); add(T, `WHY ${w}: open %`, 100 * open / Math.max(1, seen2)); if (x.target === me) { add(T, `WHY ${w}: caught %`, x.kind === "pass" ? 100 : 0); add(T, `WHY ${w}: yards`, x.kind === "pass" ? x.yards : 0); add(T, `WHY ${w}: in the air`, x.air); } add(T, "WHY minded", s.o.keen ?? 0); }
    if (d.job === "skill") for (const e of new Set(s.events as string[])) if (e.startsWith("pancake:")) add(T, "men he puts on their back a game", 1, 0);
    if (d.job === "def") {
      const ev = s.events as string[], his = d.me.man;
      if (x.by === me && (x.kind === "fum" || /^Fumble/.test(x.note))) add(T, "balls he knocks loose a game", 1, 0);
      add(T, "fooled a game", ev.filter((e) => e === `burned:${me}`).length, 0);
      if (his && s.o.play.kind === "pass") add(T, "his man held up at the line %", ev.includes(`jam:${his}`) ? 100 : 0);
      for (const e of ev) if (his && (e === `shook:${his}:${me}` || e === `jumped:${his}:${me}`)) add(T, "breaks where he is shaken %", e.startsWith("shook") ? 100 : 0);
      const air = x.air ?? 0;
      if (["pass", "inc", "int"].includes(x.kind) && x.target && (his ? x.target === his : near < 5)) add(T, "throws at him caught %", x.kind === "pass" ? 100 : 0);
      void air;
    }
    if (rusher) { add(T, "blocker driven back, yards", bk); add(T, "free of his blocker %", loose ? 100 : 0); add(T, "past him in a second %", loose && loose < 1 ? 100 : 0); if (loose) add(T, "seconds to get free", loose); }
    if (/^Batted/.test(x.note) && x.by === me) add(T, "throws batted a game", 1, 0);
    if (d.job === "def" && x.by === me && ((x.kind === "inc" && /^Batted|^Broken/.test(x.note)) || x.kind === "int")) add(T, "throws he gets a hand on a game", 1, 0);
    if (top > 5) add(T, "top speed, mph", top * 2.0455);
    if (top > 5 && s.o.play.kind === "run") add(T, "top speed on a run, mph", top * 2.0455);
    for (const [q, v] of Object.entries(p.feats as Record<string, number>)) f[q] = (f[q] ?? 0) + v;
    if (pos === "QB" && ["pass", "inc", "int"].includes(x.kind)) {
      const air = x.air ?? 0;
      add(T, `${air >= 18 ? "deep" : air >= 9 ? "middle" : "short"} throws caught %`, x.kind === "pass" ? 100 : 0);
      if (hot) add(T, "thrown with a man on him, caught %", x.kind === "pass" ? 100 : 0);
      if (onMove) add(T, "thrown on the move, caught %", x.kind === "pass" ? 100 : 0);
      add(T, "throws caught %", x.kind === "pass" ? 100 : 0); add(T, "yards a throw", x.yards); add(T, "picked %", x.kind === "int" ? 100 : 0);
    }
    if (pos === "QB") for (const e of s.events as string[]) if (e.startsWith("beat:dodge")) add(T, "rushers he slips a game", 1, 0); else if (e === "shrug") add(T, "rushers he shrugs off a game", 1, 0);
    if (pos === "QB" && x.kind === "run" && x.target === me) add(T, "yards a scramble", x.yards);
    if (pos !== "QB" && x.target === me && ["pass", "inc", "int"].includes(x.kind)) { add(T, "throws to him caught %", x.kind === "pass" ? 100 : 0); if (x.kind === "pass") add(T, "yards after the catch", x.yards - (x.air ?? 0)); }
    if (pos === "RB" && x.kind === "run" && x.target === me) { add(T, "yards a run", x.yards); if (x.yards >= 20) add(T, "runs of 20 a game", 1, 0); T.set("best run", [Math.max(T.get("best run")?.[0] ?? 0, x.yards), 1]); add(T, "runs of 10 or more %", x.yards >= 10 ? 100 : 0); add(T, "runs for nothing %", x.yards <= 0 ? 100 : 0); }
    if (pos !== "QB" && x.kind === "fum") add(T, "fumbles a game", 1, 0);
  }
  let [dry, most] = [0, 0];
  for (const n of drives.values()) (dry = n ? 0 : dry + 1), (most = Math.max(most, dry));
  add(T, "drives without a ball %", 100 * [...drives.values()].filter((n) => !n).length, drives.size); add(T, "two drives in a row without a ball, games %", most >= 2 ? 100 : 0); add(T, "three in a row, games %", most >= 3 ? 100 : 0);
  add(T, "right moves %", 100 * tried[0], tried[0] + tried[1]); [tried[0], tried[1]] = [0, 0];
  const r2 = g.result();
  for (const [q, v] of Object.entries(f)) if (q.includes(".")) add(T, `${q} a game`, v);
  for (const q of ["sck", "tkl", "tfl", "sack", "pd", "dint", "ff", "ryd", "recyd", "pyd", "fum", "ptd", "int", "rtd", "rec", "rectd"]) add(T, `${q} a game`, r2.stats[q] ?? 0);
  add(T, "worth of his plays", worth); add(T, "his grade", r2.grade); add(T, "team margin", r2.score[0] - r2.score[1]);
  return T;
}
/** A pie that is mostly this slice, so that its takeover is his. */
const pieFor = (k: string) => { const p = structuredClone((t.starters[0]!.build as any).pie), ks = Object.keys(p.skill), rest = Math.floor(40 / (ks.length - 1) / 5) * 5; for (const x of ks) p.skill[x] = rest; p.skill[k] = 100 - rest * (ks.length - 1); p.lead = k; return p; };
/** Its own job, in the order it should show. */
const JOB: Record<string, string[]> = {
  tup: ["thrown with a man on him, caught %", "pass.pressure a game", "sck a game", "throws caught %"], ths: ["short throws caught %"], thm: ["middle throws caught %"], thd: ["deep throws caught %"], thp: ["deep throws caught %", "yards a throw"], tor: ["thrown on the move, caught %", "pass.move a game", "throws caught %"],
  vis: ["yards a run", "runs for nothing %", "runs of 10 or more %"], pow: ["tacklers beaten %", "yards a run"], bsc: ["fum a game"], cth: ["throws to him caught %", "rec.tough a game"], rte: ["rec.shook a game", "rec.open a game"], rel: ["jammed at the line %", "yards downfield after a second"], cit: ["rec.tough a game", "throws to him caught %"], yac: ["yards after the catch"], pbk: ["men he puts on their back a game", "pass block held, seconds", "blk.pass a game", "sck a game"], rbk: ["men he puts on their back a game", "run block held, seconds", "blk.run a game"],
  pur: ["tkl a game", "top speed, mph"], prf: ["seconds to get free", "free of his blocker %", "def.pressure a game", "sack a game"], prp: ["blocker driven back, yards", "free of his blocker %", "def.pressure a game", "sack a game"], rsh: [...(pos === "S" ? ["top speed on a run, mph"] : []), "tkl a game", "tfl a game", "def.tackle a game"], tak: ["tackles he misses %", "yards on his tackles", "tkl a game", "tfl a game", "def.tackle a game"], zon: ["def.blanket a game", "throws he gets a hand on a game", "throws at him caught %", ...(pos === "EDGE" ? ["throws batted a game"] : []), "def.jumped a game", "pd a game", "dint a game"], man: ["throws he gets a hand on a game", "throws at him caught %", "def.blanket a game", "pd a game"], bsk: ["throws he gets a hand on a game", "dint a game", "pd a game", "throws batted a game"], bli: ["seconds to get free", "def.pressure a game", "sack a game"], prs: ["his man held up at the line %", "def.jam a game", "def.blanket a game"],
  awr: pos === "EDGE" ? ["rush.move a game", "right moves %", "free of his blocker %", "def.pressure a game"] : pos === "QB" ? ["picked %", "qb.read a game", "throws caught %", "sck a game"] : ["RB", "WR", "TE"].includes(pos) ? ["move.juke a game", "tacklers beaten %"] : ["fooled a game", "right moves %"], elu: pos === "QB" ? ["move.juke a game", "qb.scramble a game", "yards a scramble", "sck a game"] : ["first man missed %", "tacklers beaten %", "yards after the catch"],
  spd: ["top speed, mph"], acc: [...(["LB", "CB", "S"].includes(pos) ? ["throws at him caught %", "top speed, mph"] : []), ...(pos === "QB" ? ["top speed, mph"] : []), ...(pos === "EDGE" ? ["past him in a second %"] : pos === "WR" || pos === "TE" ? ["speed half a second after his cut, mph"] : ["speed 0.8 s after he has it, mph"]), "yards a run", "rec.cut a game", "def.pressure a game", "yards a scramble"], agi: [...(["LB", "CB", "S"].includes(pos) ? ["seconds on the ground after a miss", "breaks where he is shaken %"] : []), ...(pos === "QB" ? ["rushers he slips a game"] : []), ...(pos === "EDGE" ? ["rush.move a game", "free of his blocker %"] : pos === "WR" || pos === "TE" ? ["speed he keeps in his cut %"] : []), "tacklers beaten %", "men beaten after the first, a run", "runs of 10 or more %", "def.blanket a game"], str: [...(["LB", "CB", "S"].includes(pos) ? ["balls he knocks loose a game", "ff a game"] : []), ...(pos === "QB" ? ["rushers he shrugs off a game", "sck a game"] : []), ...(pos === "EDGE" ? ["blocker driven back, yards"] : []), "tacklers beaten %", "run.broken a game", "rush.move a game", "blk.run a game", "tkl a game"],
};

// SUM=1 : how he does as a whole, as an average build and at 60 in everything: the first may not run away, the second may not be worse than it was.
if (process.env["SUM"]) {
  for (const [name, r] of [["average build", usual], ["all at 60", Object.fromEntries(attrs.map((k) => [k, 60]))], ["all at 70", Object.fromEntries(attrs.map((k) => [k, 70]))]] as [string, Ratings][]) {
    const l = Array.from({ length: G }, (_, i) => game(r, "", 1 + i)), all: Record<string, string[]> = { QB: ["throws caught %", "yards a throw", "picked %", "sck a game", "ryd a game"], RB: ["yards a run", "ryd a game", "recyd a game", "run.broken a game", "fum a game"], WR: ["recyd a game", "throws to him caught %", "rec.open a game", "yards after the catch"], TE: ["recyd a game", "throws to him caught %", "blk.run a game"] };
    console.log(`${pos} ${name}: ${["his grade", "worth of his plays", "team margin", ...(all[pos] ?? ["sack a game", "def.pressure a game", "tkl a game", "tfl a game", "pd a game", "dint a game"])].map((m) => { const v = l.map((T) => T.get(m) ?? [0, 0]), n = m.endsWith("a game") ? G : v.reduce((x, y) => x + y[1], 0); return `${m} ${(v.reduce((x, y) => x + y[0], 0) / Math.max(1, n)).toFixed(1)}`; }).join(", ")}`);
  }
  process.exit(0);
}
console.log(`${pos}, the others: ${attrs.map((k) => `${k} ${usual[k]}`).join(" ")}`);
// FIND=97:2100,92:1700 [SLICE=eyes] [STAT=ryd] : for each overall, how hard the defense has to answer (keen.ts `per`) for that many of it in 17 games.
if (process.env["FIND"]) {
  const at = (o: number): Ratings => { let best = usual, d = 99; for (let k = -40; k <= 25; k++) { const x = Object.fromEntries(attrs.map((a) => [a, Math.max(40, Math.min(99, usual[a]! + k))])), e = Math.abs(t.overall(x) - o); if (e < d) [best, d] = [x, e]; } return best; };
  const stat = process.env["STAT"] ?? "ryd", slice = process.env["SLICE"] ?? SLICES[pos as "RB"][0]!.k, main = SLICES[pos as "RB"].find((x) => x.k === slice)!.attrs[0]!, from = Date.now();
  for (const [o, goal] of process.env["FIND"].split(",").map((x) => x.split(":").map(Number)) as [number, number][]) {
    const r = at(o), play = (much: number) => { KEEN[pos as "RB"]!.per = much; return (17 * Array.from({ length: G }, (_, i) => game(r, main, 1 + i)).reduce((x, T) => x + (T.get(`${stat} a game`)?.[0] ?? 0), 0)) / G; };
    // More of it always means less for him: halve the gap until it is close enough.
    let [lo, hi] = [0, Number(process.env["MOST"] ?? 1.5)], say = "", m = Number(process.env["START"] ?? 0.4), got = 0;
    for (let i = 0; i < 6 && Date.now() - from < 195000; i++) { got = play(m); say += ` ${m.toFixed(2)}>${got.toFixed(0)}`; if (Math.abs(got - goal) < goal * 0.05) break; if (got > goal) lo = m; else hi = m; m = (lo + hi) / 2; }
    console.log(`${pos} ${o} wants ${goal} ${stat}: ${m.toFixed(2)} |${say}`);
  }
  process.exit(0);
}
if (process.env["SEASON"]) {
  const at = (o: number): Ratings => { let best = usual, d = 99; for (let k = -40; k <= 25; k++) { const x = Object.fromEntries(attrs.map((a) => [a, Math.max(40, Math.min(99, usual[a]! + k))])), e = Math.abs(t.overall(x) - o); if (e < d) [best, d] = [x, e]; } return best; };
  const S17: Record<string, string[]> = { QB: ["pyd", "ptd", "int", "ryd"], RB: ["ryd", "rtd", "recyd", "rectd"], WR: ["rec", "recyd", "rectd"], TE: ["rec", "recyd", "rectd"], EDGE: ["sack", "tkl", "tfl"], LB: ["tkl", "tfl", "sack", "dint"], CB: ["dint", "pd", "tkl"], S: ["dint", "pd", "tkl"] };
  for (const o of process.env["SEASON"].split(",").map(Number)) for (const k of want.length ? want : [SLICES[pos as "RB"][0]!.k]) {
    const r = at(o), main = SLICES[pos as "RB"].find((x) => x.k === k)!.attrs[0]!;
    hotSlice = k;
    for (const how of process.env["NEVER"] ? ["never"] : process.env["REAL"] ? ["real"] : ["never", "real"]) {
      real = how === "real";
      const l = Array.from({ length: G }, (_, i) => game(r, main, 1 + i));
      if (process.env["FEATS"]) console.log(`FEATS thumb ${SKILL}: ` + [...new Set(l.flatMap((T) => [...T.keys()]))].filter((m) => /^(rec|cut|call)[.:].* a game$/.test(m)).sort().map((m) => `${m.replace(" a game", "")} ${(l.reduce((q, T) => q + (T.get(m)?.[0] ?? 0), 0) / G).toFixed(2)}`).join(", ") + ` | grade ${(l.reduce((q, T) => q + (T.get("his grade")?.[0] ?? 0), 0) / G).toFixed(1)}`);
      if (process.env["WHY"]) for (const m of [...new Set(l.flatMap((T) => [...T.keys()]))].filter((m) => m.startsWith("WHY")).sort()) { const [x, n] = l.reduce((q, T) => { const y = T.get(m) ?? [0, 0]; return [q[0] + y[0], q[1] + y[1]]; }, [0, 0]); console.log(`   ${m.slice(4)} ${(x / (n || G)).toFixed(1)}${n ? ` of ${n}` : ""}`); }
      const sum = (m: string) => l.reduce((x, T) => x + (T.get(m)?.[0] ?? 0), 0) / G;
      if (pos === "WR" || pos === "TE") { const pc = (m: string) => (sum(m) * G / Math.max(1, l.reduce((x, T) => x + (T.get(m)?.[1] ?? 0), 0))).toFixed(0); console.log(`HIS ${pos} ${o} thumb ${SKILL} ${process.env["TRY"] ?? ""}${process.env["BEST"] ?? ""} ${how}: rec ${(17 * sum("rec a game")).toFixed(0)} yds ${(17 * sum("recyd a game")).toFixed(0)} td ${(17 * sum("rectd a game")).toFixed(0)} | after the catch ${pc("yards after the catch")}, caught ${pc("throws to him caught %")}%, of 40+ ${(17 * sum("catches of 40 a game")).toFixed(0)}, two on him ${pc("two men on him %")}% | drives without a ball ${pc("drives without a ball %")}%, games with two in a row ${pc("two drives in a row without a ball, games %")}%, three ${pc("three in a row, games %")}%`); }
      console.log(`${pos} ${t.overall(r)} ${sigName}, ${how === "real" ? "as it really is" : "never on"}: a season of 17 ${S17[pos]!.map((m) => `${m} ${(17 * sum(`${m} a game`)).toFixed(0)}`).join(", ")} ${pos === "RB" ? `, ${(sum("yards a run") / Math.max(1, l.reduce((x, T) => x + (T.get("yards a run")?.[1] ?? 0), 0) / G)).toFixed(1)} a run, a run of 20 or more every ${(1 / Math.max(0.01, sum("runs of 20 a game"))).toFixed(1)} games, best ${Math.max(...l.map((T) => T.get("best run")?.[0] ?? 0))}` : ""} | grade ${sum("his grade").toFixed(1)} | his plays ${sum("his plays a game").toFixed(0)} a game, with it on ${sum("plays with it on a game").toFixed(1)}, lit ${sum("takeovers a game").toFixed(1)} times`);
    }
  }
  process.exit(0);
}
const HOT = !!process.env["HOT"], what = HOT ? SLICES[pos as "RB"].map((x) => x.k) : attrs;
for (const k of what) {
  if (want.length && !want.includes(k)) continue;
  if (HOT) hotSlice = k;
  const main = HOT ? SLICES[pos as "RB"].find((x) => x.k === k)!.attrs[0]! : k;
  const [a, b] = [LOW, HIGH].map((v, j) => ((lit = HOT && j === 1), Array.from({ length: G }, (_, i) => game(HOT ? usual : { ...usual, [k]: v }, main, 1 + i)))) as [Tally[], Tally[]];
  const keys = new Set([...a, ...b].flatMap((T) => [...T.keys()]));
  const rows = [...keys].map((m) => {
    const sum = (l: Tally[]) => l.reduce((s, T) => { const x = T.get(m) ?? [0, 0]; return [s[0] + x[0], s[1] + x[1]] as [number, number]; }, [0, 0] as [number, number]);
    const game1 = m.endsWith("a game"), [[p, n], [q, o]] = [sum(a), sum(b)], u = p / (game1 ? G : n), w = q / (game1 ? G : o);
    const e = a.map((T, i) => { const [x, y] = [T.get(m) ?? [0, 0], b[i]!.get(m) ?? [0, 0]]; return (y[0] - w * (game1 ? 1 : y[1])) / (game1 ? 1 : o / G) - (x[0] - u * (game1 ? 1 : x[1])) / (game1 ? 1 : n / G); });
    const se = Math.sqrt(e.reduce((s, x) => s + x * x, 0) / Math.max(1, G - 1) / G);
    return { m, u, w, z: se > 0 ? (w - u) / se : 0 };
  }).filter((x) => Number.isFinite(x.u) && Number.isFinite(x.w));
  const say = (x: (typeof rows)[number]) => `${x.m} ${x.u.toFixed(1)} to ${x.w.toFixed(1)} (z ${x.z.toFixed(1)})`;
  const own = (HOT ? [...new Set(SLICES[pos as "RB"].find((x) => x.k === k)!.attrs.flatMap((x) => JOB[x] ?? []))] : (JOB[k] ?? [])).flatMap((m) => rows.filter((x) => x.m === m)), rest = rows.filter((x) => !own.includes(x) && Math.abs(x.z) > 2.5).sort((x, y) => Math.abs(y.z) - Math.abs(x.z)).slice(0, 4);
  const felt = own.some((x) => Math.abs(x.z) > 2.2 && Math.abs(x.w - x.u) > 0.1 * Math.max(0.5, Math.abs(x.u))), sure = own.some((x) => Math.abs(x.z) > 2.2);
  console.log(`${pos} ${(HOT ? `${k}: ${sigName}` : (t.attrName[k] ?? k)).padEnd(HOT ? 26 : 18)} ${felt ? "FELT  " : sure ? "little" : rest.length ? "other " : "IDLE  "} | ${own.map(say).join("; ")} | also: ${rest.map(say).join("; ") || "-"} | ${rows.filter((x) => x.m === "worth of his plays" || x.m === "his grade").map(say).join("; ")}`);
}
