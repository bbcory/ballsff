// Every tackle of ONE ON ONE out of a real run, from the game's camera, cut out at the size it has on the phone (844x390). One row each: shots/tk/<save>.png
// tackles.html?arcade=1&feel=B&ids=side:tkSide3,behind:tkTrip&every=0.1&from=-0.1 ; `ids` left out = all of run-after.ts. &big=1: the same from close by, from the side, below each row.
import * as THREE from "three";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { AirCam } from "@/components/rebuild/gameday/air-shot";
import { LAID, OVER, SHORT } from "@/components/rebuild/gameday/run-after";
import { makeRng } from "@/lib/games/rng";
import { AirPractice } from "@/lib/rebuild/play/air-practice";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|park|duel)$/.test(p)).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)) as Any;
const [W, H] = [844, 390], g = 1 / 60, st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(W, H, 2);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any, eye = st.look ?? st.composer, draw = eye.render.bind(eye);
const speeds: Record<string, number> = Object.fromEntries([...Object.values(SHORT).flat(), ...Object.values(LAID).flat(), ...Object.values(OVER)].map((x) => [x.id, x.speed]));
const list = q.get("ids") ? q.get("ids")!.split(",").map((x) => x.split(":") as [string, string]) : [...Object.entries(SHORT).flatMap(([w, l]) => l.map((x) => [w, x.id] as [string, string])), ["over", "tkOver"] as [string, string]];
const cols = N("cols", 11), CW = 200, CH = 170, big = !!q.get("big"), rows = list.length * (big ? 2 : 1), sheet = Object.assign(document.createElement("canvas"), { width: cols * CW, height: rows * CH }), x2 = sheet.getContext("2d")!;
const said: Any[] = []; let clock = 0, row = 0, gc: Any = null; const v = new THREE.Vector3();
const lunged1 = (s: Any) => s.lunged === 1;
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** One ball by a good thumb who then runs straight on; `see` after every step with what was said. */
let cuts = false;
async function run(seed: number, los: number, see: (s: Any, ev: string[]) => Promise<boolean | void> | boolean | void) {
  const s = new AirPractice({ off: L(6), def: L(20), play: PASS_PLAYS[0]!, los, rng: makeRng(700 + seed) } as Any, "covered", (["fade", "deep", "short"] as const)[seed % 3]!, seed % 2 ? 1 : -1, 0.5) as Any; s.feel = q.get("feel") ?? "B"; s.snap(); let up = false;
  let lunged = 0, cut = 0; for (let i = 0, past = 0; i < 900 && past < 150; i++) {
    const b = s.free.ball, m = s.me; if (s.carry?.over) past++;
    if (s.flying && b && !b.loose) { const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 * s.way - m.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k); if (!up && left <= 0.27) (up = true), s.press("jump"); }
    else if (cuts && lunged && s.free.t - lunged > 0.2 && (!cut || s.free.t - cut < 0.5)) (cut ||= s.free.t), s.run(s.wr.x > 26.6 ? -0.95 : 0.95, 0.3 * s.way);
    else s.run(0, s.way);
    s.step(g); const said1 = s.events.splice(0); if (!lunged && said1.some((e: string) => e.startsWith("air:lunge"))) lunged = s.free.t;
    if ((await see(s, said1)) === true) break;
  }
}
for (const [where, id] of list) {
  cuts = where === "cut";
  // A run in which he comes from there. (The game's own choice is put aside, all else is as it is in the game.)
  let hit = -1; const los = where === "over" ? 58 : 25;
  for (let seed = 1; seed < 160 && hit < 0; seed++) await run(seed, los, (s, ev) => { if (cuts) { if (ev.some((e) => e.startsWith("air:cut:")) && lunged1(s)) hit = seed; return hit > 0; } const t = ev.some((e) => e.startsWith("air:tackle:") || (e.startsWith("air:td:") && !s.wr.leap && s.cb && Math.hypot(s.cb.x - s.wr.x, s.cb.y - s.wr.y) < 1.15)); if (!t) return !!s.carry?.over; const c = s.cb, m = s.wr, a = Math.abs(turn(Math.atan2(m.vx, m.vy) || m.dir, Math.atan2(c.x - m.x, c.y - m.y))); const w = where === "over" ? "over" : where === "front" ? "front" : a > 2.2 ? "behind" : "side"; if (where === "over" ? ev.some((e) => e.startsWith("air:td:")) : ev.some((e) => e.startsWith("air:tackle:")) && (w === where)) hit = seed; return true; });
  if (hit < 0) { said.push({ id, where, never: true }); row += big ? 2 : 1; continue; }
  st.airMen.clear(); const cams = new AirCam(); let t0 = -1, n = 0, n2 = 0, i = 0, far = 0, first = true; const own = st.broughtDown.bind(st);
  st.broughtDown = (runner: string, tackler: string, now: number, over = false) => {
    const r = own(runner, tackler, now, over), him = st.rigs.get(runner), foe = st.rigs.get(tackler), a = turn(him.heading, Math.atan2(foe.spot[0] - him.spot[0], foe.spot[1] - him.spot[1]));
    if (him.doing !== id) { const o = { flip: a > 0, hold: true, speed: speeds[id] ?? N("speed", 1.1), ground: { x: him.spot[0], y: him.spot[1], face: him.heading } }; him.show(id, { ...o, in: 0.08 }); foe.show(`${id}b`, { ...o, in: 0.12, far: him.tall / foe.tall }); } return r;
  };
  await run(hit, los, async (s, ev) => {
    const m = s.wr, tk = ev.some((e) => (cuts ? (id === "lnLow" ? /^air:lunge:/ : /^air:cut:/) : /^air:(tackle|td):/).test(e)); st.events(s, ev.filter((e) => /^air:(lunge|cut|tackle|ran|td):/.test(e)));
    // (&ids=cut:<any move of the corner>: shown to him the moment the cut has beaten him; the low lunge as he begins to lunge.)
    if (cuts && tk && t0 < 0 && id.startsWith("ov")) st.slider = { who: s.cb.id, at: s.free.t };
    if (cuts && tk && t0 < 0) st.rigs.get(s.cb.id).show(id, { flip: s.cb.x > m.x, in: id === "lnLow" ? 0.05 : 0.09, out: 0.18, speed: id === "lnLow" ? 0.95 : 1.25, ...(id.startsWith("ov") ? { hold: true, ground: { x: st.rigs.get(s.cb.id).spot[0], y: st.rigs.get(s.cb.id).spot[1], face: st.rigs.get(s.cb.id).heading } } : {}) }); if (tk && t0 < 0) t0 = clock;
    const t = t0 < 0 ? -1 : clock - t0, cell = Math.round((t - N("from", 0)) / N("every", 0.1)), want1 = t0 >= 0 && n < cols && t >= N("from", 0) + n * N("every", 0.1) - 1e-6;
    eye.render = want1 ? draw : () => undefined; st.aim(cams.shot(s, g, first), g, first); first = false;
    st.frame(s, kit, { clock: (clock += g), shake: 0, toGo: 0, side: "o", me: m.id, plain: true }, g); i++;
    if (want1) {
      const him = st.rigs.get(cuts ? s.cb.id : m.id); him.ath.bones[0].getWorldPosition(v); st.camera.updateMatrixWorld(); v.project(st.camera); const cx = ((v.x + 1) / 2) * W, cy = ((1 - v.y) / 2) * H, sx = Math.max(0, Math.min(W - CW, cx - CW / 2)), sy = Math.max(0, Math.min(H - CH, cy - CH / 2));
      x2.drawImage(st.renderer.domElement, sx * 2, sy * 2, CW * 2, CH * 2, n * CW, row * CH, CW, CH); x2.fillStyle = "#fff"; x2.font = "12px sans-serif"; x2.fillText(`${n ? "" : `${where} `}${id} ${t.toFixed(2)}`, n * CW + 4, row * CH + 13);
      if (big) { eye.render = draw; const keep = gc; st.aim({ fx: (him.hipsAt() ?? { x: him.spot[0] }).x, fy: (him.hipsAt() ?? { y: him.spot[1] }).y, back: 5.2, height: 1.7, ahead: 0, flip: false, lift: 0, speed: 99, orbit: Math.PI / 2 - 0.35, lookUp: 0.9 }, g, true); st.frame(s, kit, { clock, shake: 0, toGo: 0, side: "o", me: m.id, plain: true }, 0); x2.drawImage(st.renderer.domElement, (W - 230) , 0, 460, 390 * 2 * 0.5 * 2, n * CW, (row + 1) * CH, CW, CH); void keep; st.aim(cams.shot(s, 0, true), g, true); }
      n++; void cell; void n2; void far;
    }
    return n >= cols;
  });
  st.broughtDown = own; said.push({ id, where, seed: hit }); row += big ? 2 : 1;
}
await fetch(`/shot?name=tk/${q.get("save") ?? "sheet"}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!), "image/png")) });
(window as Any).lot = said; document.title = "done";
