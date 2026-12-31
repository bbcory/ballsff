/** What stops or covers the field in one football game, how many taps it takes and how long it stands (new look, everything as a new phone has it).
 *   bun scripts/career-review/stops.ts <QB|RB|WR|LB|CB|franchise> [games 10] [hs|rookie: a built player in his first high school game, or his first as a pro]
 * Times are the game's own (its timers and the lengths of its shots); a card that waits for a tap is counted, not timed. */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { forceArcade } from "@/lib/rebuild/arcade";
import { special, type Kick } from "@/lib/career/nfl/engine/kicks";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { autoDown } from "@/lib/career/nfl/engine/auto";
import { KICK_DEFAULTS, shows, takes } from "@/lib/rebuild/play/kick-prefs";
import { after as kAfter, air, backFor, look } from "@/components/career/nfl/engine/kick-watch";
import { sidelineSeconds } from "@/components/career/nfl/engine/sideline";
import { readFor, saidTwice, standsFor } from "@/components/rebuild/gameday/read-time";
import { goesForTwo } from "@/lib/rebuild/coach-clock";
import { DANCE, moveOn } from "@/components/rebuild/gameday/prefs";
import { WALK } from "@/lib/career/nfl/engine/walkoff";
import { footAsk } from "../film/ask";
import { askFor, newCareer, ovrOf } from "@/lib/career/core";
import { attrsOf, blankBuild } from "@/lib/career/math";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
/* eslint-disable @typescript-eslint/no-explicit-any */
forceArcade(true);
const [what = "QB", games = "10", at = "rookie"] = process.argv.slice(2), N = Number(games), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const T = new Map<string, { n: number; s: number; tap: number; most: number }>(); let row: Record<string, number> = {};
const add = (k: string, s: number, tap = 0) => { const r = T.get(k) ?? { n: 0, s: 0, tap: 0, most: 0 }; r.n++; r.s += s; r.tap += tap; row[k] = (row[k] ?? 0) + 1; r.most = Math.max(r.most, row[k]!); T.set(k, r); };
const kickTime = (k: Kick) => look(k) + air(k) + (k.kind === "punt" || k.kind === "ko" ? backFor(k) : 0) + kAfter(k);
/** The builder's player as the game makes him (as in levels.ts). */
const kit = { engine: (await import("@/lib/career/nfl/engine")).engine!, world: (await import("@/lib/career/nfl/world")).world!, scenes: [] } as any; await (await import("@/lib/career/nfl/world")).ready().catch(() => {}); (await import("@/lib/career/nfl/world/world")).setPack(pack);
async function built(i: number): Promise<any> {
  const t = kit.engine.tables[what]!, roles = rolesOf(t), cut = t.pies.sets.skill[i % t.pies.sets.skill.length]!, body = t.pies.sets.body[i % t.pies.sets.body.length]!, build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, cut, body)), roles[i % roles.length]!);
  const s = newCareer(kit, "nfl", 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: kit.world.origins[i % 4]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 700 + i * 13, 1, true);
  if (at === "hs") return askFor(kit, s, kit.world.now(s.world, s.player).todos.find((x: any) => x.kind === "game")!.id, "full");
  const base = footAsk(pack, what as never, i, "full") as any, attrs = attrsOf(t); let p: any = s.player;
  for (let q = 0; q <= 100; q++) { const now: any = { ...s.player.now }; for (const a of attrs) now[a] = Math.round((s.player.now as any)[a] + (((build as any).ceil[a] - (s.player.now as any)[a]) * q) / 100); p = { ...s.player, now, age: 22, wear: 0 }; if (ovrOf(kit, p) >= 80) break; }
  return { ...base, player: p };
}
let wasted = 0, close = 0; const real = (lead: number, q: number, left: number) => goesForTwo(lead, q, left) || (q >= 4 && Math.abs(lead) <= 16) ? 1 : 0;
let hasty = 0, snaps = 0;
if (what === "franchise") {
  const season = await import("@/lib/rebuild/season"), live = await import("@/lib/rebuild/live");
  for (let g = 0; g < N; g++) {
    row = {}; const s = season.newSave(pack, g % 32, 0, 5 + g) as any; (season as any).simWeek && Array.from({ length: g % 4 }, () => season.simWeek(s));
    const c = live.startCall(s, "jump", true, true, true)!; if (!c) continue; let half = false; add("the opening: teams, starters, kickoff (tap skips)", 6.8);
    for (let i = 0; i < 500 && !c.game.over && c.game.waiting; i++) {
      const w = c.game.waiting as any, lead = c.game.score[c.side]! - c.game.score[1 - c.side]!, from = c.game.plays.length;
      if (!half && c.game.q === 3) half = true, add("halftime card (waits for a tap)", 0, 1);
      const plays = () => c.game.plays.slice(from), k = w.kind as string; live.answerCall(s, c, k === "kick" ? "deep" : k === "fourth" ? (w.togo <= 1 && w.yl > 40 ? "go" : 100 - w.yl + 17 <= 54 ? "fg" : "punt") : null); const got = plays(), mine = got.find((p: any) => ["run", "pass", "inc", "sack", "int", "fum"].includes(p.k));
      if (k === "off" || k === "def") { snaps++; add(k === "off" ? "play picked (waits for a tap)" : "defense picked and READY (waits for taps)", 0, k === "off" ? 1 : 2);
        if (mine) { const td = !!mine.td, big = td || mine.k === "int" || mine.k === "fum"; add("result over the field (goes by itself)", moveOn(big, 0, td && mine.o === c.side) / 1000); } }
      else if (k === "fourth") add("4th down card (waits for a tap)", 0, 1); else if (k === "two") close += real(lead, w.q, w.clock), add("one or two (waits for a tap)", 0, 1);
      else add(k === "kick" ? "kickoff by hand" : k === "xp" ? "extra point by hand" : "field goal by hand", 6, 2);
      if (k === "fourth" && got.some((p: any) => p.k === "punt" || p.k === "fg" || p.k === "fgx")) add("punt or field goal by hand", 6, 2);
    }
    add("final", 0, 1);
  }
} else for (let n = 1; n <= N; n++) {
  row = {}; const s = new CareerSession(await built(n), { ...(at === "hs" ? { rotate: true } : {}), kicks: true, steps: true, blocks: true, wise: true, tries: true, styles: true, shared: true, guess: true, fourths: true, hand: true, shots: [], ...(n % 4 === 0 ? { wet: "rain" as const } : {}) } as any) as any, rng = makeRng(n);
  s.arcade = [0, 0]; s.wants = (k: any) => ["fg", "xp", "punt"].includes(k) && takes(k, KICK_DEFAULTS); if (s.wet) add("the weather word (on the field, until the snap)", 0);
  const told = new Map<string, number>(); let seen = -1; const show = (all: readonly Kick[]) => { const out = all.filter((k) => (k.at ?? 0) > seen); if (out.length) seen = out.at(-1)!.at ?? seen; for (const k of out.filter((k) => !(k.ours && takes(k.kind as never, KICK_DEFAULTS)) && shows({ kind: k.kind, q: k.q, left: k.left, far: k.far, decides: !!k.forWhat, onside: !!k.onside, td: !!k.td || !!k.blocked } as any, KICK_DEFAULTS))) { add(`kick watched: ${k.ours ? "ours" : "theirs"}, ${k.kind}`, kickTime(k)); if (!special(k)) hasty += kickTime(k); } };
  const between = () => { for (let i = 0; i < 40; i++) { if (s.asksTwo) { { const a = s.asksTwo; close += real(a.lead, a.q, a.left); } add("one or two (waits for a tap)", 0, 1); s.press("one"); continue; } s.settle(); const k = s.myKick; if (!k) return; show(s.kicksNow ?? []); add(`kick by hand: ${k.kind}`, 6, 2); s.kicked(); } };
  for (let b = s.next(), i = 0; b && i < 300; i++) {
    show(b.kicks ?? []);
    if (b.sat && b.sat.snaps > 0 && b.sat.lines.length > 0) add("bench: he is off the field (tap skips)", sidelineSeconds(b.sat) + (b.sat.walk ? WALK : 0));
    if (b.ready && s.takeOver()) { b = s.next(); if (!b) break; }
    if (b.lit) add("takeover moment (tap skips)", 1.25);
    const q2 = !!b.q?.two; snaps++; add("play card before every down (waits for a tap)", 0, 1); if (s.job === "qb") add("tap to snap", 0, 1);
    const r = autoDown(b.down, 0.6, rng), x = r.result, big = x.td || x.kind === "int" || Math.abs(r.score) >= 1.5; s.done(r);
    const least = (x.td && (s.job === "def") === !!x.defTd ? DANCE : big ? 2800 : 1700) / 1000, now = Math.max(least, standsFor(saidTwice(told, r.line) ? r.line : "", !q2 && r.score !== 0)); wasted += Math.max(least, readFor(`${r.line} Your grade up`)) - now; add("result over the field (goes by itself)", now);
    between(); b = s.next();
  }
  show(s.lastKicks ?? []); add("the end and the final card", 2.3, 1);
}
console.log(`== ${what}, ${N} games, ${(snaps / N).toFixed(0)} downs of his own a game`); let taps = 0, secs = 0;
for (const [k, r] of [...T].sort((a, b) => b[1].s - a[1].s || b[1].n - a[1].n)) { taps += r.tap; secs += r.s; console.log(`${k.padEnd(52)} ${(r.n / N).toFixed(1).padStart(5)} a game (most ${r.most}), taps ${(r.tap / N).toFixed(1)}, ${(r.s / N).toFixed(0)} s`); }
console.log(`together: ${(taps / N).toFixed(0)} taps, ${(secs / N).toFixed(0)} s the game takes by itself${what === "franchise" ? "" : `; of these ${(hasty / N).toFixed(0)} s are ordinary kicks, gone when he taps the result; ${(wasted / N).toFixed(0)} s less than when the result stood for a line that was not shown`}; one or two: worth a thought ${(close / N).toFixed(1)} a game`);
process.exit(0);
