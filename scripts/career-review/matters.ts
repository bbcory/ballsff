/**
 * What does a choice in the builder change in a game? The same player plays the same games twice, with one thing changed by a normal amount,
 * and what moves in his box score is counted. (Cory, Dec 25: everything he sets must be felt, or it goes.)
 *   bun scripts/career-review/matters.ts <POS> <games> [ratings|size|badges|takeovers] [only,these]      (through heavy.sh)
 * Ratings: 68 against 88, everything else the same. Size: a small one against a big one. "moves" = the change is bigger than chance.
 */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import type { BuilderTable, CareerPlayer, Ratings } from "@/lib/career/contract";
import { blankBuild } from "@/lib/career/math";
import { FEEL } from "@/lib/career/nba/engine/attrs";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { toGame } from "@/lib/career/nba/engine/player";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { autoStep } from "@/lib/career/nfl/engine/auto";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { newSave, rosterOf } from "@/lib/rebuild/season";
const [pos = "SG", games = "10", what = "ratings", only = ""] = process.argv.slice(2), G = Number(games), NBA = ["PG", "SG", "SF", "PF", "C"], nba = NBA.includes(pos), SKILL = Number(process.env["THUMB"] ?? 0.65);
const [LOW, HIGH] = (process.env["FROMTO"] ?? "68,88").split(",").map(Number) as [number, number];
const t = { ...TABLES, ...tables() }[pos as "SG"] as unknown as BuilderTable, attrs = t.groups.flatMap((g) => g.attrs), mid = blankBuild(t).body;
const look: any = { skin: "#7a4f35", hair: { style: "twists", color: "#17120f" }, beard: { style: "goatee", color: "#17120f" }, face: {}, shape: {}, tattoos: {} };
const man = (r: Ratings, over: Partial<CareerPlayer> = {}): CareerPlayer => ({ id: "me-1", first: "A", last: "B", num: "1", town: "", origin: "", sport: nba ? "nba" : "nfl", pos: pos as any, age: 26, body: mid, ceil: { ...r, ...(nba ? { [FEEL]: 86 } : {}) }, now: { ...r, ...(nba ? { [FEEL]: 86 } : {}) }, part: {}, points: 0, breaks: 0, look, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0, ...over });
type Line = Record<string, number>;
const squad = (tag: string, lvl: number): any[] => Array.from({ length: 10 }, (_, k) => { const big = k % 5, v = lvl - (k >= 5 ? 6 : 0); return { id: `${tag}${k}`, n: `${tag} Player${k}`, j: String(k + 10), p: NBA[big], ht: 74 + big * 2.5, wt: 190 + big * 16, a: { ins: v + big * 2, mid: v, tp: v - big * 3, ft: v, hnd: v - big * 4, pas: v - big * 3, orb: v - 12 + big * 5, drb: v - 8 + big * 4, idf: v - 8 + big * 4, pdf: v - big * 2, stl: v, blk: v - 12 + big * 5, ath: v, iq: v }, td: { us: 50, t3: 35, rim: 45, fd: 40 } }; });
function hoops(p: CareerPlayer, seed: number): Line {
  const at = NBA.indexOf(pos), us = squad("u", 76).map((x, k) => (k === at ? toGame(p) : x)), side = (roster: any[], ab: string) => ({ name: ab, ab, c: "#112233", c2: "#ffffff", ovr: 78, roster });
  const g = new CareerGame({ sport: "nba", mode: "full", level: "pro", seed, player: p, us: side(us, "US"), them: side(squad("t", 76), "TH"), home: true, role: { starter: true, share: 0.75 }, trust: 60, chem: 60 } as any, { arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true } as any), rng = makeRng(seed + 5);
  const n: Line = { beat: 0, dunks: 0, strips: 0 };
  while (g.carry()) {
    const h: any = g.hoop!, th = new Thumb(h, rng, SKILL); let seen = 0;
    for (let i = 0; i < 60 * 60 * 8; i++) {
      th.press(); if (h.sigReady && h.phase === "live") h.takeOver();
      const done = g.tick(), me = h.me();
      for (; seen < h.events.length; seen++) { const e = h.events[seen]; if (!me || e.e !== me.i) continue; if (e.k === "move" && e.beat > 8) n["beat"]!++; if (e.k === "make" && e.kind === "dunk") n["dunks"]!++; }
      if (done) break;
    }
    g.settle();
  }
  const b = g.byHand;
  return { points: b.pts, "shots made %": b.fga ? (100 * b.fgm) / b.fga : 0, "threes made %": b.tpa ? (100 * b.tpm) / b.tpa : NaN, "threes tried": b.tpa, assists: b.ast, turnovers: b.tov, steals: b.stl, blocks: b.blk, "off. rebounds": b.orb, "def. rebounds": b.drb, "free throws": b.ftm, "beat his man": n["beat"]!, dunks: n["dunks"]!, "team margin": b.pm };
}
const save = nba ? null : newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const team = (x: number) => ({ name: "", ab: save!.teams[x]!.ab, c: "", c2: "", ovr: 80, roster: rosterOf(save!, x) });
const SAY: Record<string, string> = { cmp: "completions", pyd: "passing yards", ptd: "passing TDs", int: "picks thrown", sck: "sacks taken", car: "carries", ryd: "rushing yards", rtd: "rushing TDs", fum: "fumbles", tgt: "targets", rec: "catches", recyd: "receiving yards", rectd: "receiving TDs", tkl: "tackles", tfl: "tackles for loss", sack: "sacks", pd: "passes broken up", dint: "interceptions", ff: "forced fumbles" };
function football(p: CareerPlayer, seed: number): Line {
  const g: any = new CareerSession({ sport: "nfl", mode: "full", level: "pro", seed: 700 + seed, player: p, us: team(seed % 32), them: team((seed * 7 + 9) % 32), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 } as any), rng = makeRng(seed + 1);
  g.arcade = [0, 0];
  for (let b = g.next(), n = 0; b && n < 400; b = g.next(), n++) {
    if (b.ready && g.takeOver()) b = g.next();
    for (let k = 0; k < 2400 && !b.down.sim.result; k++) { if (b.down.sim.phase === "pre") b.down.sim.snap(); else autoStep(b.down, SKILL, rng); b.down.step(); }
    g.done(b.down.report());
  }
  const r = g.result();
  return { grade: r.grade, ...Object.fromEntries(Object.entries(SAY).filter(([k]) => (r.stats[k] ?? 0) || (T_KEYS[pos] ?? "").includes(k)).map(([k, w]) => [w, r.stats[k] ?? 0])), "team margin": r.score[0] - r.score[1] };
}
const T_KEYS: Record<string, string> = { QB: "cmp pyd ptd int sck ryd", RB: "car ryd rtd rec recyd fum", WR: "tgt rec recyd rectd", TE: "tgt rec recyd rectd", EDGE: "tkl tfl sack ff", LB: "tkl tfl sack pd dint", CB: "tkl pd dint", S: "tkl pd dint" };
const run = nba ? hoops : football, mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
function versus(name: string, a: CareerPlayer, b: CareerPlayer) {
  const [x, y] = [a, b].map((p) => Array.from({ length: G }, (_, i) => run(p, 1 + i))) as [Line[], Line[]];
  const out: { k: string; s: string; z: number }[] = [];
  for (const k of new Set([...Object.keys(x[0]!), ...Object.keys(y[0]!)])) {
    const d = x.map((r, i) => (y[i]![k] ?? 0) - (r[k] ?? 0)).filter((v) => !Number.isNaN(v)), m = mean(d), ci = 1.96 * Math.sqrt(mean(d.map((v) => (v - m) ** 2)) / Math.max(1, d.length - 1)), f = (v: number) => v.toFixed(Math.abs(v) < 10 ? 1 : 0);
    const [p, q] = [mean(x.map((r) => r[k] ?? 0).filter((v) => !Number.isNaN(v))), mean(y.map((r) => r[k] ?? 0).filter((v) => !Number.isNaN(v)))];
    if (d.length && ci > 0) out.push({ k, z: Math.abs(m) / ci, s: `${k} ${f(p)} to ${f(q)}` });
  }
  const sure = out.filter((o) => o.z > 1.25).sort((u, v) => v.z - u.z);
  console.log(`${pos} ${name.padEnd(26)} ${sure.length ? `MOVES ${sure.slice(0, 5).map((o) => o.s).join("; ")}` : `nothing sure (nearest: ${out.sort((u, v) => v.z - u.z).slice(0, 2).map((o) => o.s).join("; ")})`}`);
}
const flat = (v = 78): Ratings => Object.fromEntries(attrs.map((k) => [k, v])), want = only.split(",").filter(Boolean);
if (what === "ratings") for (const k of attrs) { if (want.length && !want.includes(k)) continue; versus(`${t.attrName[k]} ${LOW} v ${HIGH}`, man({ ...flat(), [k]: LOW }), man({ ...flat(), [k]: HIGH })); }
if (what === "size") {
  const w = t.weight(mid.ht), a = t.arm(mid.ht);
  versus("height, short v tall", man(flat(), { body: { ...mid, ht: t.height[0] + 1, wt: mid.wt } }), man(flat(), { body: { ...mid, ht: t.height[1] - 1, wt: mid.wt } }));
  versus("weight, light v heavy", man(flat(), { body: { ...mid, wt: w[0] + 5 } }), man(flat(), { body: { ...mid, wt: w[1] - 5 } }));
  versus("arms, short v long", man(flat(), { body: { ...mid, arm: a[0] + 1 } }), man(flat(), { body: { ...mid, arm: a[1] - 1 } }));
}
