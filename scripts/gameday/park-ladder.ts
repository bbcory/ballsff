// Somebody's thumb against each of Park's eight computer teams, to 21: wins, score, how often he is stripped, how often he lets go too soon.
//   bun scripts/gameday/park-ladder.ts <new|average|good> <games> [team,team]
// new: his first days with it. Lets go up to 0.15 s off either way, makes no moves, runs at the rim, throws it to anybody when he is stuck, and presses STEAL and BLOCK well over half a second after the light.
//   FOE='{"touch":7}'            other thinking for the computer's team, on trial
//   MEN='{"orb":-10,"pdf":-6}'   and its men's ratings, this much more or less
//   TOG=-0.2                     how well they play together, this much more or less: waiting, seeing the open man, moving, helping, rotating (0 to 1 each)
//   PER='{"deep":{"ath":-12,"tog":-0.1}}'   the same two, team by team
import { TRIAL } from "./ahead";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { cueFor } from "@/lib/rebuild/nba/play/arcade";
const [kind = "new", N = "200", only = ""] = process.argv.slice(2);
export class New {
  private rel = -1; private next = 0; private stuck = 0; private saw = ""; private due: { what: string; at: number } | null = null;
  constructor(readonly s: any, readonly me: () => any, readonly rng: any) {}
  press() {
    const s = this.s, me = this.me(); if (!me || s.phase === "final" || s.phase === "dead") return;
    if (me.shot && me.shot.rel < 0 && !me.shot.auto) { if (this.rel < 0) this.rel = Math.max(2, me.shot.ideal + this.rng.int(19) - 9); if (me.shot.t >= this.rel) (s.shootUp(0), (this.rel = -1)); return; }
    this.rel = -1; const has = s.ball.state === "held" && s.ball.holder === me.i;
    if (s.phase !== "live") return;
    if (me.side === 1) {
      s.stick(0, 0, 0); const c = cueFor(s, me) as any, gold = c.act && (c.act === "steal" ? c.steal : c.big) === 2;
      if (gold && this.saw !== c.id) { this.saw = c.id; if (this.rng.next() < 0.7) this.due = { what: c.act, at: s.n + 40 + this.rng.int(16) }; }
      if (this.due && s.n >= this.due.at) { const w = this.due.what; this.due = null; if (w === "steal") s.steal(0); else s.contest(0); } return;
    }
    if (s.loose()) { if (s.n >= this.next && Math.hypot(s.ball.x - me.x, s.ball.y - me.y) < 4) { this.next = s.n + 25; s.shootDown(0); } return; }
    if (!has) { this.stuck = 0; return; }
    const d = s.ents[me.man], [dx, dy] = [25 - me.x, 5.25 - me.y], l = Math.hypot(dx, dy) || 1, ahead = d && Math.hypot(d.x - me.x, d.y - me.y) < 4.4 && (d.x - me.x) * dx + (d.y - me.y) * dy > 0; this.stuck = ahead ? this.stuck + 1 : Math.max(0, this.stuck - 2);
    if (s.n < this.next || me.act !== "idle") return; this.next = s.n + 24 + this.rng.int(20); s.stick(0, dx / l, dy / l);
    if (l < 6.5 || s.hurry() < 2.5 || (l < 25 && s.openness(me) > 0.1)) { s.stick(0, 0, 0); return s.shootDown(0); }
    if (this.stuck > 60) { this.stuck = 0; const m = this.rng.pick(s.side(0).filter((x: any) => x !== me)); s.pass(0, m.i); }
  }
}
/** FROM=400: other games than the first ones. */
const FROM = Number(process.env["FROM"] ?? 0);
const foe = JSON.parse(process.env["FOE"] ?? "{}"), men = JSON.parse(process.env["MEN"] ?? "{}"), per = JSON.parse(process.env["PER"] ?? "{}");
for (const t of PARK_TEAMS) {
  if (only && !only.split(",").includes(t.id)) continue; Object.assign(t.brain, foe); const mine = per[t.id] ?? {}, tog = Number(process.env["TOG"] ?? 0) + (mine.tog ?? 0);
  if (tog) for (const k of ["patience", "vision", "motion", "help", "rotate"] as const) (t.brain as any)[k] = Math.max(0, Math.min(1, t.brain[k] + tog));
  for (const p of t.players as any[]) for (const [k, v] of Object.entries({ ...men, ...(mine.ath ? { ath: (men.ath ?? 0) + mine.ath } : {}) })) p.a[k] = Math.max(25, Math.min(99, p.a[k] + (v as number)));
  const x: Record<string, number> = { n: 0, won: 0, us: 0, them: 0, lost: 0, by: 0, near: 0, strip: 0, picked: 0, shots: 0, early: 0, late: 0, pts: 0, fga: 0, fgm: 0, min: 0, orb: 0 };
  for (let seed = 1 + FROM; seed <= Number(N) + FROM; seed++) {
    const g = new ParkGame({ seed: seed * 17, squad: testSquad(), seats: [seed % 3], foe: t.id } as any), th = new ParkThumb(g, makeRng(seed + 1), kind === "good" ? "good" : "average"), s = g.sim as any; if (kind === "new") (th as any).inner = new New(s, () => g.manOf(0), makeRng(seed + 1));
    let at = 0; for (let i = 0; i < 60 * 60 * 30 && !g.over; i++) { th.press(); g.step(); const me = g.manOf(0); for (; at < s.events.length; at++) { const e = s.events[at]; if (e.k === "steal" && e.e === me?.i) x[e.how === "pass" ? "picked" : "strip"]!++; if (e.k === "release" && e.e === me?.i && !e.auto) { x["shots"]!++; if (e.grade === "early") x["early"]!++; if (e.grade === "late") x["late"]!++; } } }
    const [a, b] = s.score, st: any = g.manOf(0)!.st; x["n"]!++; x["us"]! += a; x["them"]! += b; x["min"]! += s.n / 3600; x["pts"]! += st.pts; x["fga"]! += st.fga; x["fgm"]! += st.fgm; if (a > b) x["won"]!++; else { x["lost"]!++; x["by"]! += b - a; if (b - a <= 5) x["near"]!++; }
  }
  console.log(JSON.stringify({ ladder: TRIAL.trim(), foe: process.env["FOE"] ?? "", men: (process.env["MEN"] ?? "") + (process.env["TOG"] ? ` tog ${process.env["TOG"]}` : "") + (per[t.id] ? ` ${JSON.stringify(mine)}` : ""), kind, team: t.id, ...x }));
}
