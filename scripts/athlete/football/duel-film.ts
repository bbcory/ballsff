// Receiver against corner in real downs, through the camera a player has: duel-film.html?arcade=1&only=knock,open&tag=a
// Each case is a thumb that does one thing. A row: ten pictures of the whole screen (844 x 390, small), from just before it. -> shots/duel/<tag>-<case>.png
// &side=, &up= move that camera (yards), to try another place for it. window.lot says what came up and in which order.
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { duelShot, inDuel } from "@/components/rebuild/gameday/duel-hud";
import { guardStep } from "@/lib/career/nfl/engine/auto";
import { cpuQuarterback } from "@/lib/career/nfl/engine/down";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { ALL_PLAYS } from "@/lib/rebuild/play/design";
import { cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), tag = q.get("tag") ?? "a";
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|park)$/.test(p)).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)) as Any;
const [W, H] = [844, 390], g = 1 / 60, st = new Stage(document.getElementById("g") as HTMLCanvasElement) as Any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any, eye = st.look ?? st.composer, draw = eye.render.bind(eye);
const PLAYS = ALL_PLAYS.filter((p) => p.kind === "pass" && p.routes.WR1), me0 = L(0).WR[0].id;
const flat = (w: number) => (w < 0 ? "left" : "right") as "left" | "right";
/** `on` = this down has what it takes; `do` = the thumb, each step; `see` = the word the film begins at; `lead` = seconds before it. */
interface Case { on: (o: Any) => boolean; do?: (s: Any, o: Any) => void; see: RegExp; lead: number; every?: number; /** The duel has to go on this long after it (seconds). */ whole?: number; /** A person plays the corner, this well. */ guard?: number }
const line = (s: Any, o: Any) => { if (!o.line && s.t > 0.3 && o.stance.side) s.flick(flat(-o.stance.side)); else if (!o.line && s.t >= o.punch) s.flick("left"); };
const brk = (away: number) => (s: Any, o: Any) => { line(s, o); if (o.line && o.hips && !o.last && s.t - o.since > 0.2 && s.t - o.line.at > 0.4 && s.byId.get(o.foe).beat <= 0) s.flick(flat(o.hips * away)); };
const CASES: Record<string, Case> = {
  shadeR: { on: (o) => o.stance.up && o.stance.side === 1, see: /^snap$/, lead: 0.5 }, shadeL: { on: (o) => o.stance.up && o.stance.side === -1, see: /^snap$/, lead: 0.5 }, press: { on: (o) => o.stance.up && !o.stance.side, see: /^snap$/, lead: 0.3 }, off: { on: (o) => !o.stance.up, see: /^snap$/, lead: 0.5 },
  by: { on: (o) => o.stance.up && !!o.stance.side, do: line, see: /^oo:line:by/, lead: 0.15 }, knock: { on: (o) => o.stance.up && !o.stance.side, do: line, see: /^oo:line:by/, lead: 0.3 },
  jam: { on: (o) => o.stance.up && !o.stance.side, see: /^oo:line:jammed/, lead: 0.3 },
  hips: { on: () => true, do: line, see: /^oo:hips/, lead: -0.6, every: 0.2 },
  open: { on: () => true, do: brk(-1), see: /^oo:break:open:.*2$/, lead: 0.2 }, covered: { on: () => true, do: brk(1), see: /^oo:break:covered/, lead: 0.2 },
  run: { on: (o) => !o.stance.up, see: /^oo:hips:1/, lead: 0.15, every: 0.11, whole: 0.9 }, runL: { on: (o) => !o.stance.up, see: /^oo:hips:-1/, lead: 0.15, every: 0.11, whole: 0.9 },
  // (Before anybody is open: the ball would be on its way.)
  trip: { on: () => true, do: (s, o) => { line(s, o); if (o.line && !o.last && s.t - o.line.at > 0.25) s.flick("left"); else if (o.last?.says !== "trip" && o.last && s.t - o.last.at > 0.2) s.flick("right"); }, see: /^oo:trip/, lead: 0.25 },
  stop: { on: () => true, do: (s, o) => { line(s, o); if (o.line && o.hips && !o.last && s.t - o.line.at > 0.6) s.flick("down"); }, see: /^oo:break:open:0/, lead: 0.15 },
  chase: { on: (o) => o.stance.up && !!o.stance.side, do: brk(-1), see: /^oo:break:open/, lead: -0.7, every: 0.16 },
  head: { on: () => true, guard: 0, see: /^oo:lean:.*0$/, lead: 0.15 }, real: { on: () => true, guard: 0, see: /^oo:lean:.*1$/, lead: 0.15 }, held: { on: () => true, guard: 0.95, see: /^oo:d:held/, lead: 0.3 },
  headOff: { on: (o) => o.stance.up, guard: 0, see: /^oo:line/, lead: 0.3 },
  read: { on: () => true, guard: 0.95, see: /^oo:d:read/, lead: 0.4 }, bit: { on: () => true, guard: 0.3, see: /^oo:d:(bit|wrong)/, lead: 0.4 },
  miss: { on: () => true, do: (s, o) => { brk(-1)(s, o); const a = s.ball.air; if (a?.to === me0 && a.dur - a.t < 0.62) s.grab(s.o.los % 3); }, see: /^snag:early/, lead: 0.4 },
};
let clock = 0; const said: Any[] = [];
function down(c: Case, name: string, seed: number, see: (s: Any, said: string[], t: number) => boolean | void) {
  const guard = c.guard !== undefined, him = L(0).CB?.[0]?.id, own = guard ? him : me0, luck = makeRng(seed + 99);
  const sim = new PlaySim({ off: L(guard ? 1 + (seed * 7) % 30 : 0), def: L(guard ? 0 : 1 + (seed * 7) % 30), play: PLAYS[(seed * 5) % PLAYS.length]!, look: (["man", "zone", "deep"] as const)[seed % 3]!, los: 25 + (seed % 30), rng: makeRng(seed), arcade: { o: 0, d: 0 }, rated: own, oneOnOne: { me: own, seen: [], ...(guard ? { guard } : {}) } } as Any) as Any;
  if (guard) (sim.control(own), sim.own(own)); else sim.takeOff(me0, 1);
  if (!sim.oo || !c.on(sim.oo)) return false;
  let t = 0, snapped = false;
  const shot = () => { const w = duelShot(sim, true) as Any; if (!sim.ball.air) { w.height += N("up", 0); w.back += N("back", 0); } return w; };
  for (let k = 0; k < 700; k++) {
    if (k === 200) (sim.snap(), (snapped = true));
    if (snapped && sim.phase === "live") { if (c.guard) guardStep(sim, own, c.guard, luck); c.do?.(sim, sim.oo); cpuQuarterback(sim, sim.byId.get(sim.oo?.me ?? me0), 60); } else if (sim.phase === "air" && name === "miss") c.do?.(sim, sim.oo); else if (sim.phase === "run") cpuCarry(sim);
    if (snapped) sim.step();
    const ev = sim.events.splice(0) as string[]; if (k === 200) ev.push("snap"); clock += g; st.events(sim, ev);
    if (inDuel(sim) || sim.phase === "air") st.aim(shot(), g, k === 0);
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: c.guard !== undefined ? "d" : "o", plain: k < 90, me: own }, g); t += g;
    if (see(sim, ev, t)) return true;
  }
  return true;
}
for (const [name, c] of Object.entries(CASES)) {
  if (q.get("only") && !q.get("only")!.split(",").includes(name)) continue;
  let seed = name === "miss" ? N("miss", 2) : N("seed", 1), at = -1; eye.render = () => undefined;
  for (const end = seed + N("tries", 60); seed < end && at < 0; seed++) { down(c, name, seed, (s, ev, t) => { if (at < 0 && ev.some((e) => c.see.test(e))) at = t; if (at < 0) return false;
    // (Nothing to film if the down is over before the strip is.)
    if (c.whole && s.result) { at = -1; return true; } return t > at + (c.whole ?? 0); }); await new Promise((ok) => setTimeout(ok)); }
  if (at < 0) { said.push({ name, never: true }); continue; }
  seed--; const every = c.every ?? 0.12, z = 0.44, cols = 5, x0 = at - c.lead, sheet = Object.assign(document.createElement("canvas"), { width: cols * W * z, height: 2 * H * z }), x = sheet.getContext("2d")!; let n = 0; const words: string[] = [], shown = new Set<string>();
  down(c, name, seed, (s, ev, t) => {
    words.push(...ev.filter((e) => /^(oo|jam|inc)/.test(e))); const m = st.rigs.get(s.oo?.me), f = st.rigs.get(s.oo?.foe); if (m?.doing) shown.add("me " + m.doing); if (f?.doing) shown.add("foe " + f.doing);
    if (n < 10 && t >= x0 + n * every - 1e-6) { eye.render = draw; st.frame(s, kit, { clock, shake: 0, toGo: 10, side: c.guard !== undefined ? "d" : "o", plain: false, me: c.guard !== undefined ? L(0).CB[0].id : me0 }, 0); eye.render = () => undefined;
      const X = (n % cols) * W * z, Y = Math.floor(n / cols) * H * z; x.drawImage(st.renderer.domElement, X, Y, W * z, H * z);
      // (&zoom=1: only the corner, as large as he is on the phone.)
      if (q.get("zoom") && f) { const p = st.project(f.spot[0], f.spot[1], 1), w = W * z * 0.62, h = H * z * 0.98; x.fillStyle = "#000"; x.fillRect(X, Y, W * z, H * z); x.drawImage(st.renderer.domElement, p[0] - w / 2, p[1] - h / 2, w, h, X, Y, w, h); } x.fillStyle = "#fff"; x.font = "12px sans-serif"; x.fillText(`${(t - at).toFixed(2)}  ${m?.doing || m?.held?.id || "-"} / ${f?.doing || f?.held?.id || "-"}`, X + 4, Y + 13); n++; }
    return n >= 10;
  });
  await fetch(`/shot?name=duel/${tag}-${name}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!), "image/png")) });
  said.push({ name, seed, words, shown: [...shown] });
}
(window as Any).lot = said; document.title = "done";
