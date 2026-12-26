// Receiver against corner in real downs, through the camera a player has: duel-film.html?arcade=1&only=knock,open&tag=a
// Each case is a thumb that does one thing. A row: ten pictures of the whole screen (844 x 390, small), from just before it. -> shots/duel/<tag>-<case>.png
// &side=, &up= move that camera (yards), to try another place for it. window.lot says what came up and in which order.
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { duelShot, inDuel } from "@/components/rebuild/gameday/duel-hud";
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
interface Case { on: (o: Any) => boolean; do?: (s: Any, o: Any) => void; see: RegExp; lead: number; every?: number }
const line = (s: Any, o: Any) => { if (!o.line && s.t > 0.3 && o.stance.side) s.flick(flat(-o.stance.side)); else if (!o.line && s.t >= o.punch) s.flick("left"); };
const brk = (away: number) => (s: Any, o: Any) => { line(s, o); if (o.line && o.hips && !o.last && s.t - o.since > 0.2 && s.t - o.line.at > 0.4 && s.byId.get(o.foe).beat <= 0) s.flick(flat(o.hips * away)); };
const CASES: Record<string, Case> = {
  shadeR: { on: (o) => o.stance.up && o.stance.side === 1, see: /^snap$/, lead: 0.5 }, shadeL: { on: (o) => o.stance.up && o.stance.side === -1, see: /^snap$/, lead: 0.5 }, press: { on: (o) => o.stance.up && !o.stance.side, see: /^snap$/, lead: 0.3 }, off: { on: (o) => !o.stance.up, see: /^snap$/, lead: 0.5 },
  by: { on: (o) => o.stance.up && !!o.stance.side, do: line, see: /^oo:line:by/, lead: 0.15 }, knock: { on: (o) => o.stance.up && !o.stance.side, do: line, see: /^oo:line:by/, lead: 0.3 },
  jam: { on: (o) => o.stance.up && !o.stance.side, see: /^oo:line:jammed/, lead: 0.3 },
  hips: { on: () => true, do: line, see: /^oo:hips/, lead: -0.6, every: 0.2 },
  open: { on: () => true, do: brk(-1), see: /^oo:break:open:.*2$/, lead: 0.2 }, covered: { on: () => true, do: brk(1), see: /^oo:break:covered/, lead: 0.2 },
  miss: { on: () => true, do: (s, o) => { brk(-1)(s, o); const a = s.ball.air; if (a?.to === me0 && a.dur - a.t < 0.62) s.grab(s.o.los % 3); }, see: /^oo:catch:0/, lead: 0.5 },
};
let clock = 0; const said: Any[] = [];
function down(c: Case, seed: number, see: (s: Any, said: string[], t: number) => boolean | void) {
  const sim = new PlaySim({ off: L(0), def: L(1 + (seed * 7) % 30), play: PLAYS[(seed * 5) % PLAYS.length]!, look: (["man", "zone", "deep"] as const)[seed % 3]!, los: 25 + (seed % 30), rng: makeRng(seed), arcade: { o: 0, d: 0 }, rated: me0, oneOnOne: { me: me0, seen: [] } } as Any) as Any;
  sim.takeOff(me0, 1); if (!sim.oo || !c.on(sim.oo)) return false;
  let t = 0, snapped = false;
  const shot = () => { const w = duelShot(sim, true) as Any; if (!sim.ball.air) { w.height += N("up", 0); w.back += N("back", 0); } return w; };
  for (let k = 0; k < 700; k++) {
    if (k === 200) (sim.snap(), (snapped = true));
    if (snapped && sim.phase === "live") { c.do?.(sim, sim.oo); cpuQuarterback(sim, sim.byId.get(me0), 60); } else if (sim.phase === "run") cpuCarry(sim);
    if (snapped) sim.step();
    const ev = sim.events.splice(0) as string[]; if (k === 200) ev.push("snap"); clock += g; st.events(sim, ev);
    if (inDuel(sim) || sim.phase === "air") st.aim(shot(), g, k === 0);
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: true, me: me0 }, g); t += g;
    if (see(sim, ev, t)) return true;
  }
  return true;
}
for (const [name, c] of Object.entries(CASES)) {
  if (q.get("only") && !q.get("only")!.split(",").includes(name)) continue;
  let seed = N("seed", 1), at = -1; eye.render = () => undefined;
  for (const end = seed + N("tries", 60); seed < end && at < 0; seed++) { down(c, seed, (_, ev, t) => { if (ev.some((e) => c.see.test(e))) at = t; return at >= 0; }); await new Promise((ok) => setTimeout(ok)); }
  if (at < 0) { said.push({ name, never: true }); continue; }
  seed--; const every = c.every ?? 0.12, z = 0.44, cols = 5, x0 = at - c.lead, sheet = Object.assign(document.createElement("canvas"), { width: cols * W * z, height: 2 * H * z }), x = sheet.getContext("2d")!; let n = 0; const words: string[] = [], shown = new Set<string>();
  down(c, seed, (s, ev, t) => {
    words.push(...ev.filter((e) => /^(oo|jam|inc)/.test(e))); const m = st.rigs.get(s.oo?.me), f = st.rigs.get(s.oo?.foe); if (m?.doing) shown.add("me " + m.doing); if (f?.doing) shown.add("foe " + f.doing);
    if (n < 10 && t >= x0 + n * every - 1e-6) { eye.render = draw; st.frame(s, kit, { clock, shake: 0, toGo: 10, side: "o", plain: true, me: me0 }, 0); eye.render = () => undefined;
      const X = (n % cols) * W * z, Y = Math.floor(n / cols) * H * z; x.drawImage(st.renderer.domElement, X, Y, W * z, H * z); x.fillStyle = "#fff"; x.font = "12px sans-serif"; x.fillText(`${(t - at).toFixed(2)}  ${m?.doing || m?.held?.id || "-"} / ${f?.doing || f?.held?.id || "-"}`, X + 4, Y + 13); n++; }
    return n >= 10;
  });
  await fetch(`/shot?name=duel/${tag}-${name}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!), "image/png")) });
  said.push({ name, seed, words, shown: [...shown] });
}
(window as Any).lot = said; document.title = "done";
