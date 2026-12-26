// The men WITHOUT the ball, for the eye: offball.html?arcade=1&tag=now films three downs from the game's own camera, snap to whistle: a deep pass, a run,
// and a zone. -> shots/critic/offball-<tag>-<deep|run|zone>.png: on top what a player sees, below every receiver, corner and safety cut out of those same
// pictures, one row each (empty = the camera doesn't show him). &every=0.35 seconds, &p=12,4,9 other downs, &only=zone.
import * as THREE from "three";
import { Stage, stageReady } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
(globalThis as Any).__LOOK = 0;
const q = new URLSearchParams(location.search);
const N = (k: string, d: number) => Number(q.get(k) ?? d);
const tag = q.get("tag") ?? "a";
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-")).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const [W, H] = [844, 390];
const st = new Stage(document.getElementById("g") as HTMLCanvasElement) as Any;
st.resize(W, H, 2);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#7a1230", ezName: "Washington", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] } as Any;
const eye = st.look ?? st.composer;
const draw = eye.render.bind(eye);
const g = 1 / 60;
const camOf = (s: Any): Any => {
  const b = s.ball;
  if (s.phase === "live" || s.phase === "pre") return { fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9 };
  if (s.phase === "air") return { fx: b.x + (b.air.x1 - b.x) * 0.5, fy: b.y + (b.air.y1 - b.y) * 0.5 - 3, back: 11, height: 7.4, ahead: 8, pan: 0.7 };
  return { fx: b.x, fy: b.y, back: 9.5, height: 5.2, ahead: 3, pan: 0.8 };
};
const aim = (c: Any, snap: boolean) => st.aim({ flip: false, lift: 0, speed: 6, orbit: 0, ...c }, g, snap);
let clock = 0;
const MEN = /^(WR|TE|CB|S\d|FS|SS|NB|S$)/;
const every = N("every", 0.35), [cw, ch] = [118, 132], only = q.get("only");
const picks = (q.get("p") ?? "12,4,9").split(",").map(Number);
const said: string[] = [];
for (const [i, kind] of (["deep", "run", "zone"] as const).entries()) {
  if (only && only !== kind) continue;
  const p = picks[i]!, rnd = makeRng(5 + p), plays = kind === "run" ? RUN_PLAYS : PASS_PLAYS;
  const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: plays[(p * 3) % plays.length]!, look: kind === "zone" ? "zone" : "man", los: 25 + ((p * 7) % 40), rng: makeRng(100 + p), arcade: { o: 0, d: 0 } } as Any) as Any;
  let t = -0.8, next = 0; const wide: HTMLCanvasElement[] = [], rows = new Map<string, (HTMLCanvasElement | null)[]>(), times: string[] = [], cv = document.getElementById("g") as HTMLCanvasElement;
  const frame = () => {
    clock += g; st.events(sim, sim.events.splice(0)); aim(camOf(sim), t === -0.8);
    const see = t >= next - 1e-6 && times.length < 16; (globalThis as Any).__LOOK = 0;
    eye.render = see ? draw : () => {};
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, g);
    if (see) {
      next += every; const c = Object.assign(document.createElement("canvas"), { width: W / 2, height: H / 2 }); c.getContext("2d")!.drawImage(cv, 0, 0, W / 2, H / 2); wide.push(c);
      times.push(`${t.toFixed(1)} s${sim.phase === "air" ? " in the air" : sim.result ? " over" : ""}`);
      for (const e of sim.ents) {
        if (!MEN.test(e.role)) continue;
        const r = st.rigs.get(e.id); if (!r?.root) continue;
        const v = r.root.position.clone().setY(r.tall * 0.5).project(st.camera), top = r.root.position.clone().setY(r.tall).project(st.camera), k = cv.width / W;
        const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H, s = Math.max(18, Math.abs(top.y - v.y) * H * 0.5 * 2.9), row = rows.get(e.role) ?? rows.set(e.role, []).get(e.role)!;
        const has_ = sim.ball.held === e.id;
        if (v.z > 1 || x < 0 || x > W || y < 0 || y > H) { row.push(null); continue; }
        const m = Object.assign(document.createElement("canvas"), { width: cw, height: ch }), mg = m.getContext("2d")!; mg.imageSmoothingQuality = "high";
        mg.drawImage(cv, (x - (s * cw) / ch / 2) * k, (y - s / 2) * k, ((s * cw) / ch) * k, s * k, 0, 0, cw, ch);
        mg.fillStyle = "#fff"; mg.font = "10px sans-serif"; mg.fillText(has_ ? "BALL" : (r.doing || r.held?.id || "").slice(0, 16), 3, ch - 4); row.push(m);
      }
    }
    t += g;
  };
  for (let k = 0; k < 48; k++) frame();
  sim.snap();
  for (let k = 0, after = 0; k < 900 && after < 42; k++) {
    if (sim.result) after++;
    else if (kind === "deep" && sim.phase === "live") { const w = [...sim.targets].sort((a: Any, b: Any) => b.y - a.y)[0]; if (sim.t > 2.2 && w) sim.throwAt(w.x + w.vx * 1.4, w.y + w.vy * 1.4 + 6, "lob", 0.6); }
    else if (sim.phase === "run" && kind !== "run") cpuCarry(sim);
    else botStep(sim);
    sim.step(); frame();
  }
  void rnd;
  const cols = times.length, sheet = Object.assign(document.createElement("canvas"), { width: Math.max(4 * (W / 2), cols * cw + 44), height: Math.ceil(Math.min(cols, 8) / 4) * (H / 2) + 34 + rows.size * (ch + 2) }), s2 = sheet.getContext("2d")!;
  s2.fillStyle = "#111"; s2.fillRect(0, 0, sheet.width, sheet.height); s2.fillStyle = "#fff"; s2.font = "13px sans-serif"; s2.fillText(`${kind}: ${sim.o.play.name}, ${sim.result?.kind} ${sim.result?.yards ?? ""} ${sim.result?.note ?? ""}`, 6, 14);
  const pick = wide.length <= 8 ? wide.map((_, n) => n) : Array.from({ length: 8 }, (_, n) => Math.round((n * (wide.length - 1)) / 7));
  pick.forEach((n, j) => { const [x, y] = [(j % 4) * (W / 2), 18 + Math.floor(j / 4) * (H / 2)]; s2.drawImage(wide[n]!, x, y); s2.fillText(times[n]!, x + 6, y + 14); });
  let y = 18 + Math.ceil(pick.length / 4) * (H / 2); s2.font = "11px sans-serif"; times.forEach((x, n) => s2.fillText(x.slice(0, 16), 44 + n * cw, y + 11)); y += 16;
  for (const [role, l] of [...rows].sort()) { s2.fillStyle = "#fff"; s2.fillText(role, 4, y + 60); l.forEach((m, n) => m && s2.drawImage(m, 44 + n * cw, y)); y += ch + 2; }
  await fetch(`/shot?name=critic/offball-${tag}-${kind}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!), "image/png")) });
  said.push(`${kind} down ${p}: ${sim.result?.kind} ${sim.result?.yards ?? ""}, ${t.toFixed(1)} s, ${rows.size} men`);
}
(globalThis as Any).offball = said; document.title = "done";
