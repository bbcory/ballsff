// Every look, body and piece of gear, at every level, in both sports: numbers sane, nothing thrown, nothing left behind.
// /check.html -> source/shots/check.json (as a "picture") and the page's text.
import * as THREE from "three";
import { Athlete, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { type Level, loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { BEARDS, BROWS, FACE_KEYS, FADES, FLESH, FRAMES, HAIRS, HEADS, INKS, LINES, type HeroLook } from "@/components/rebuild/athlete/hero-look";
import { padBuild } from "@/components/rebuild/gameday/body3d";
import { PlayerView } from "@/components/career/player3d-view";
import { lookPatch } from "@/components/career/player3d-view";
import { randomLook } from "@/components/career/look-editor";
import { GEAR } from "@/lib/career/nba/world/gear";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
// (Runs with the window hidden too.)
const soon = (f: () => void) => {
  const c = new MessageChannel();
  c.port1.onmessage = () => (c.port1.close(), f());
  c.port2.postMessage(0);
};
let off = false;
window.requestAnimationFrame = (f) => (off || soon(() => f(performance.now())), 1);
const bad: string[] = [];
let made = 0;
await Promise.all([loadAthletes("nba"), loadAthletes("nfl"), loadHero(0, true), loadHero(1, true), loadHero(2, true)]);
const kit = { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "TST", num: "7", name: "TEST", shoe: "#f4f4f2", accent: "#15171c", sole: "#f4f4f2", sock: "#f4f4f2", side: 1 };
const fb = { pants: "#eee", stripe: "#123", sock: "#222", glove: "#fff", helmet: document.createElement("canvas"), cage: "#888", ink: "#fff", outline: "#000" };
(fb.helmet.width = 8), (fb.helmet.height = 4);
const size: Record<string, number[]> = {};
function one(tag: string, hero: HeroLook | undefined, level: Level, gear: Record<string, string> = {}, wt = 212, football = false) {
  made++;
  try {
    const ap = { ...appearanceOf({ id: tag, ht: 78, wt, ...(hero ? { look: { skin: "#8d5a3c" } } : {}) }), ...(hero ? { hero } : {}) };
    const build = football ? padBuild((wt - 190) / 130) : ap.build;
    const ath = new Athlete(6.5, build, arcadeOn() && !football ? "arcade" : null);
    const man = makeHero(ath, { ap, build, gear, level, seed: made * 7919, kit, ...(football ? { football: fb } : {}) });
    let tri = 0;
    for (const m of man.meshes) {
      const p = m.geometry.getAttribute("position").array;
      for (let i = 0; i < p.length; i++) if (!(Math.abs(p[i]!) < 1.4)) { bad.push(`${tag} L${level}: point ${p[i]}`); break; }
      const n = m.geometry.getAttribute("normal").array;
      for (let i = 0; i < n.length; i++) if (!Number.isFinite(n[i]!)) { bad.push(`${tag} L${level}: normal`); break; }
      const ix = m.geometry.getIndex()!.array;
      const top = p.length / 3;
      for (let i = 0; i < ix.length; i++) if (ix[i]! >= top) { bad.push(`${tag} L${level}: index`); break; }
      const w = m.geometry.getAttribute("skinWeight").array;
      for (let i = 0; i < w.length; i += 4) if (Math.abs(w[i]! + w[i + 1]! + w[i + 2]! + w[i + 3]! - 255) > 3) { bad.push(`${tag} L${level}: weight ${w[i]! + w[i + 1]! + w[i + 2]! + w[i + 3]!}`); break; }
      tri += ix.length / 3;
    }
    (size[`${football ? "football" : "basketball"} level ${level}`] ??= []).push(tri);
    man.dispose();
  } catch (e) {
    bad.push(`${tag} L${level}: ${String(e)}`);
  }
}
const base: HeroLook = { head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" } };
for (const L of [0, 1, 2] as Level[]) {
  document.title = `level ${L}`;
  for (const h of HAIRS) one(`hair ${h.v}`, { ...base, hair: { style: h.v, color: "#111111", tips: "#aa3311" } }, L, { band: "wide" });
  for (const b of BEARDS) one(`beard ${b.v}`, { ...base, beard: { style: b.v, color: "#111111" } }, L);
  for (const h of HEADS) one(`head ${h.v}`, { ...base, head: h.v, face: Object.fromEntries(FACE_KEYS.map((k, i) => [k, i % 2 ? 1 : -1])) }, L);
  for (const f of FRAMES) for (const wt of [150, 212, 300, 390]) for (const s of [false, true]) one(`frame ${f.v} ${wt}`, { ...base, frame: f.v, flesh: Object.fromEntries(FLESH.map((x, i) => [x.k, (i + wt) % 2 ? 1 : -1])) }, L, {}, wt, s);
  for (const l of LINES) for (const f of FADES) one(`cut ${l.v} ${f.v}`, { ...base, hair: { style: "curly", color: "#111111", line: l.v, fade: f.v } }, L);
  for (const g of GEAR) for (const o of g.options ?? []) one(`gear ${g.k} ${o.id}`, base, L, { [g.k]: o.id });
  for (const b of BROWS) one(`brow ${b.v}`, { ...base, brow: { style: b.v, cut: "two" }, ink: { armL: INKS[b.v % 6]!.v } }, L);
  for (let i = 0; i < 20; i++) one(`nobody ${i}`, undefined, L, {}, 160 + i * 11, i % 2 === 1);
  // What an old or damaged save may hold.
  for (const [t, h] of Object.entries({ empty: {}, oldhead: { ...base, head: "oval" }, nohair: { ...base, hair: { style: "", color: "" } }, strange: { ...base, head: "zz", hair: { style: "??", color: "nope" }, beard: { style: "??", color: "" }, eye: "x", brow: { style: 99 }, frame: "??", marks: { freckles: 9 }, ink: { armL: "q" } } })) one(`save ${t}`, h as HeroLook, L);
}
// The creator, changed sixty times each: what is still held afterwards?
Object.defineProperty(document, "hidden", { get: () => false });
const cv = document.getElementById("c") as HTMLCanvasElement;
const held: Record<string, unknown> = {};
const tick = async () => {
  for (let i = 0; i < 6; i++) await new Promise<void>((ok) => soon(ok));
};
for (const sport of ["nba", "nfl"] as const) {
  document.title = `menus ${sport}`;
  const v = new PlayerView(cv.cloneNode() as HTMLCanvasElement);
  const r = (v as unknown as { r: THREE.WebGLRenderer }).r;
  r.setSize(200, 200, false);
  const show = async () => {
    const p = { look: randomLook(), body: { ht: 78, wt: 215, arm: 80, hand: "right" as const }, sport };
    await v.show({ id: "me", last: "TEST", num: "7", ht: 78, wt: 215, look: lookPatch(p, {}), colors: { c: "#8a1538", c2: "#f4f4f2", word: "TST" }, sport, wear: {} });
    
    await tick();
  };
  for (let i = 0; i < 6; i++) await show();
  const a = { ...r.info.memory, programs: r.info.programs?.length };
  for (let i = 0; i < 60; i++) await show();
  held[sport] = { before: a, after: { ...r.info.memory, programs: r.info.programs?.length } };
  v.dispose();
}
off = true;
const out = { made, bad: bad.length, first: [...new Set(bad)].slice(0, 25), triangles: Object.fromEntries(Object.entries(size).map(([k, v]) => [k, [Math.min(...v), Math.round(v.reduce((a, b) => a + b, 0) / v.length), Math.max(...v)]])), held };
document.getElementById("o")!.textContent = JSON.stringify(out, null, 1);
await fetch("/shot?name=check", { method: "POST", body: JSON.stringify(out) });
document.title = "done";
