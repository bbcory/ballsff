/**
 * How often every sound of the two games is heard, before (sound.ts) and after (audio/), in whole games played by a scripted thumb.
 * One game each in processes side by side is quickest (first = 0, 1, 2 …).
 *   bun scripts/sound/count.ts hoops|park|foot [games] [first] [file.wav: a minute of the first game, as it is mixed]
 * "Before" is the old screens' own list, copied below. Dribbles are the picture's, not the game's: here one every 0.55 s of
 * a live ball in somebody's hands, the same for both.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { makeRng, mixSeed } from "../../src/lib/games/rng";
import { make } from "../../src/components/rebuild/gameday/audio/bodies";
import type { Cue, Ear } from "../../src/components/rebuild/gameday/audio/ear";
import { FootEar } from "../../src/components/rebuild/gameday/audio/foot";
import { HoopEar } from "../../src/components/rebuild/gameday/audio/hoops";
import { mixdown, wav } from "./tape";

const [what = "hoops", N = "3", first = "0", file] = process.argv.slice(2);
const before: Record<string, number> = {};
const after: Record<string, number> = {};
let seconds = 0;
const old = (...ids: string[]) => ids.forEach((i) => (before[i] = (before[i] ?? 0) + 1));
/** Any two sounds within 60 ms of each other, and any the same as the one before it within a second. */
const clash = { before: 0, after: 0 };
let oldAt = -9;
const oldSaid = (t: number, ids: string[]) => {
  if (ids.length > 1) clash.before += ids.length - 1;
  else if (ids.length && t - oldAt < 0.06) clash.before++;
  if (ids.length) oldAt = t;
  old(...ids);
};
const tape: Cue[] = [];
let whistles = 0;
let crowded = 0;
function heard(ear: Ear, keep: boolean) {
  const cues = ear.take();
  for (const c of cues) {
    after[c.id] = (after[c.id] ?? 0) + 1;
    if (keep) tape.push(c);
    all.push(c);
  }
}
let all: Cue[] = [];
function gameOver() {
  all.sort((a, b) => a.at - b.at);
  all.forEach((c, i) => {
    if (i && c.at - all[i - 1]!.at < 0.06) clash.after++;
    if (c.id === "whistle") {
      whistles++;
      if (all.filter((o) => o !== c && Math.abs(o.at - c.at) < 0.1 && !["cheer", "roar", "groan", "ooh", "fence", "fenceOoh"].includes(o.id)).length) crowded++;
    }
  });
  all = [];
}

if (what === "hoops" || what === "park") {
  const { WholeThumb } = await import("../../src/lib/rebuild/nba/play/bot");
  const { HoopSim, toPlayer } = await import("../../src/lib/rebuild/nba/play/sim");
  const { MATES } = await import("../../src/lib/park/game/teams");
  type P = import("../../src/lib/rebuild/nba/play/sim").PPlayer;
  const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as import("../../src/lib/rebuild/nba/pack").NbaPack;
  const ORDER = ["PG", "SG", "SF", "PF", "C"];
  const roster = (t: number): P[] => {
    const ps = pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg);
    return [...ps.slice(0, 5).sort((a, b) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht), ...ps.slice(5, 10)].map(toPlayer);
  };
  for (let g = Number(first); g < Number(first) + Number(N); g++) {
    const [a, b] = [roster((g * 5) % 30), roster((g * 5 + 7) % 30)];
    const street = what === "park";
    const sim = new HoopSim({
      seed: 100 + g, off: [], mode: "game", human: [true, false],
      ...(street
        ? { teams: [a.slice(0, 3), b.slice(0, 3)] as [P[], P[]], quarter: 600, arcade: { plays: true, stunts: true }, park: { to: 21, by: 2, first: 0, brains: [MATES, MATES] } as never }
        : { teams: [a, b] as [P[], P[]], quarter: 4, ease: 0.3, arcade: { flow: true, plays: true, stunts: true } }),
    });
    const th = new WholeThumb(sim, 0, makeRng(g + 1), "ordinary", "ordinary");
    const ear = new HoopEar(street ? "cage" : "arena", makeRng(g + 9).next);
    // (The screen's camera: behind one basket, about 45 feet back.)
    ear.see = (x, y) => ({ pan: ((x - 25) / 25) * 0.8, near: 45 / (30 + Math.abs(y - 5)) });
    let [seen, beat, count, foot] = [0, 0, 0, 0];
    for (let k = 0; k < 60 * 60 * 40 && sim.phase !== "final"; k++) {
      th.press();
      sim.step();
      const t = (ear.now = k / 60);
      const me = th.me()?.i ?? 0;
      const evs = sim.events.slice(seen);
      seen = sim.events.length;
      ear.events(sim, evs);
      for (const ev of evs) oldSaid(t, hoopBefore(sim, ev));
      if (sim.phase === "live" && sim.ball.state === "held" && (beat += 1 / 60) > 0.55) {
        beat = 0;
        if (sim.ents[sim.ball.holder]!.act === "idle") oldSaid(t, ["dribble"]), ear.bounce(sim, me);
      }
      // (Steps: one every 4 feet or so.)
      const m = sim.ents[me]!;
      foot += Math.hypot(m.vx, m.vy) / 60 / 4.2;
      ear.frame(sim, me, foot % 1 < 0.2 ? (Math.floor(foot) % 2 ? 1 : 2) : 0, 1 / 60);
      const left = !street && sim.phase === "live" && sim.ball.state === "held" ? Math.ceil(Math.min(sim.clock, sim.gclock) / 60) : 0;
      const n5 = left > 0 && left <= 5 ? left : 0;
      if (n5 && n5 !== count) oldSaid(t, ["tick"]);
      count = n5;
      ear.count(n5, m.side === 0);
      heard(ear, g === Number(first) && t < 75);
      seconds += 1 / 60;
    }
    console.log(`  ${what} game ${g}: ${sim.score.join("-")}, ${(sim.n / 3600).toFixed(1)} min`);
    gameOver();
  }
  function hoopBefore(s: InstanceType<typeof HoopSim>, ev: import("../../src/lib/rebuild/nba/play/sim").Ev): string[] {
    const ours = (i: number) => (s.ents[i]?.team ?? 0) === 0;
    switch (ev.k) {
      case "bounce": return ["dribble"];
      case "pass": return ["throw"];
      case "catch": return ["catch"];
      case "move": return ["juke", "squeak"];
      case "gather": return ev.kind === "jumper" && ours(ev.e) ? ["swell"] : [];
      case "make": return [ev.kind === "dunk" ? "slam" : ev.swish ? "swish" : "net", ours(ev.e) ? "cheer" : "groan"];
      case "miss": return [...(ev.air ? [] : ["rim"]), ...(ours(ev.e) ? ["ooh"] : [])];
      case "block": return ["bigHit", ...(ours(ev.by) ? ["cheer"] : [])];
      case "steal": return ["snap", "squeak", ...(ours(ev.by) ? ["cheer"] : [])];
      case "flip": return ev.live ? ["squeak"] : [];
      case "trip": {
        const pick = (s.trips * 7 + s.q) % 5;
        return s.offTeam === 0 && pick === 0 ? ["organ"] : s.offTeam !== 0 && pick === 2 ? ["chant"] : [];
      }
      case "chase": case "dive": return ["squeak"];
      case "glass": return ["rim"];
      case "down": return ev.how === "stumble" ? [] : [ev.how !== "ankles" ? "bigHit" : "squeak", ours(ev.by) ? "cheer" : "ooh"];
      case "clock": return [ev.lost ? "whistle" : "horn"];
      case "foul": case "charge": return ["whistle"];
      case "period": case "final": return ["horn"];
      default: return [];
    }
  }
} else {
  const { autoDepth, lineupFrom } = await import("../../src/lib/rebuild/depth");
  const { pickOffPlay } = await import("../../src/lib/rebuild/play/ai");
  const { bookHeat, startOf } = await import("../../src/lib/rebuild/play/arcade");
  const { DEF_LOOKS } = await import("../../src/lib/rebuild/play/design");
  const { PlaySim } = await import("../../src/lib/rebuild/play/sim");
  const { defenseThumb, offenseThumb, theirOffense } = await import("../../src/lib/rebuild/play/thumbs");
  const { newSave, rosterOf } = await import("../../src/lib/rebuild/season");
  const { encodePlayed, Game } = await import("../../src/lib/rebuild/sim");
  const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
  const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
  let downs = 0;
  for (let g = Number(first); g < Number(first) + Number(N); g++) {
    const [off, def] = [L[g % 32]!, L[(g * 7 + 5) % 32]!];
    const thumb = makeRng(g + 42);
    let heat: [number, number] = [0, 0];
    let ask = 0;
    let clock = 0;
    const ear = new FootEar("stadium", makeRng(g + 9).next);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const game = new Game(off, def, makeRng(mixSeed(77, `g${g}`)), { keepPlays: true, ask: (q: any) => ((q.kind === "off" || q.kind === "def") && q.side === 0 ? undefined : null) } as any);
    game.advance();
    while (!game.over && game.waiting && ask < 400) {
      const w = game.waiting as unknown as { kind: string; down: number; togo: number; yl: number };
      const r = makeRng(mixSeed(g, `d${ask++}`));
      const mine = w.kind === "off";
      const s = new PlaySim({ off: mine ? off : def, def: mine ? def : off, play: pickOffPlay(w.down, w.togo, w.yl, r), look: DEF_LOOKS[r.int(4)]!, los: w.yl, rng: r, arcade: startOf(heat, mine ? 0 : 1, 1, w.down, w.yl) });
      if (!mine) s.control(s.at("d", "LB1").id);
      s.snap();
      ear.see = (x, y) => ({ pan: (x - 26.7) / 24, near: 20 / (14 + Math.abs(y - s.ball.y)) });
      let [seen, foot] = [0, 0];
      for (let i = 0; i < 1500 && (!s.result || seen < s.events.length); i++) {
        const t = (ear.now = clock += 1 / 60);
        const me = mine ? s.ball.held : s.userDef;
        for (; seen < s.events.length; seen++) {
          oldSaid(t, footBefore(s.events[seen]!, s, !mine));
          ear.event(s.events[seen]!, s, !mine, me ?? null);
        }
        const m = me ? s.byId.get(me) : undefined;
        if (m) foot += Math.hypot(m.vx, m.vy) / 60 / 1.7;
        ear.frame(s, me ?? null, foot % 1 < 0.2 ? (Math.floor(foot) % 2 ? 1 : 2) : 0, 1 / 60);
        heard(ear, g === Number(first) && t < 75);
        if (s.result) break;
        mine ? offenseThumb(s, 0.6, thumb) : (theirOffense(s), defenseThumb(s, 0.6, thumb));
        s.step();
      }
      downs++;
      // (Between downs: the replay card and the call sheet.)
      clock += 3;
      seconds += 3 + (s as unknown as { t: number }).t;
      const p = s.result!;
      heat = bookHeat(mine ? 0 : 1, p.heat, heat) as [number, number];
      game.answer(encodePlayed({ k: p.kind, y: p.yards, air: p.air, who: p.kind === "sack" || p.kind === "away" ? undefined : p.target, by: p.by, td: p.td, oob: p.note === "Out of bounds", pid: s.o.play.id, ret: p.kind === "int" ? (p.defTd ? 100 : (p.ret ?? 0)) : undefined }));
      game.advance();
    }
    gameOver();
  }
  console.log(`  ${(downs / Number(N)).toFixed(0)} downs a game`);
  function footBefore(e: string, s: InstanceType<typeof PlaySim>, onD: boolean): string[] {
    const y = s.result?.yards ?? 0;
    const o: string[] = [];
    if (e.startsWith("beat:")) o.push(e.endsWith(":2") ? "star" : "juke");
    else if (e.startsWith("ko:")) o.push("knockout");
    else if (/^(play:perfect|fire:|snag:perfect|snag:good|cut:perfect|won:|fit:2|jumpgo:|read:right|perfect$|star:)/.test(e)) o.push("star");
    else if (/^(hurdle|stiff|dodge|wrap|juke|spin|dive|lunge|strip|swat|shed|cut:good|cut:none|cut:fake|drive:|fit:1)/.test(e)) o.push("juke");
    else if (e === "snap") o.push("snap");
    else if (e.startsWith("throw:")) o.push("throw");
    else if (e === "catch") o.push("catch");
    else if (/^(snag:early|whiff|stuffed:|burned:|call:|switch|ankles|handoff)/.test(e)) o.push("tick");
    else if (/^(pancake:|chop:|truck$|broken$)/.test(e)) o.push("bigHit");
    if (e === "pass" || e === "run") o.push("hit");
    if (e === "sack") o.push("bigHit");
    if (e === "pick" || e === "fumble") o.push("bigHit", onD ? "cheer" : "groan");
    if (["td", "int", "fum", "pass", "run", "sack", "inc", "away"].includes(e)) {
      const good = e === "td" || ((e === "pass" || e === "run") && y >= 15);
      const bad = e === "int" || e === "sack" || e === "fum";
      o.push("whistle");
      if (onD ? bad : good) o.push("cheer");
      else if (onD ? good : bad) o.push("groan");
    }
    return o;
  }
}

const g = Number(N);
const line = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / g).toFixed(1)}`).join(", ");
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0) / g;
console.log(`${what}: ${g} games, ${(seconds / 60 / g).toFixed(1)} minutes each`);
console.log(`BEFORE ${sum(before).toFixed(0)} a game, ${(clash.before / g).toFixed(0)} of them on top of another: ${line(before)}`);
console.log(`AFTER  ${sum(after).toFixed(0)} a game, ${(clash.after / g).toFixed(0)} of them on top of another: ${line(after)}`);
console.log(`whistles after: ${(whistles / g).toFixed(1)} a game, ${crowded} of ${whistles} with another sound within a tenth of a second`);
if (file) writeFileSync(file, wav(mixdown(tape.filter((c) => c.at < 70), 72, (id, take) => make(id, take), what === "park" ? "cage" : what === "foot" ? "stadium" : "arena")));
