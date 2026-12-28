// (ink: &ids=s-mix-0,s-nature-1&skins=f0c8a0,5a3825 shows those designs on those skins.)
// A sheet of heads (or whole men): /looks.html?what=hair|beard|head|brow|eye|skin|ink|gear:<slot>|mix&name=x[&shot=full][&turn=0.4][&level=0][&cols=8]
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Athlete, Drive, loadAthletes, PLAIN_BUILD } from "@/components/rebuild/athlete/athlete";
import { type Level, loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { MOUTHS, type MouthPose, setMouth } from "@/components/rebuild/athlete/mouth";
import { faceOfShow, FEELS } from "@/lib/career/tale/feel";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { inkFor, WORN } from "@/components/rebuild/athlete/arcade-ink";
import { BEARDS, BROWS, EYES, FACE_KEYS, FADES, FRAMES, LINES, HAIRS, HEADS, INKS, SKINS, type HeroLook } from "@/components/rebuild/athlete/hero-look";
import { padBuild, paintHelmet } from "@/components/rebuild/gameday/body3d";
import { standTall } from "@/components/rebuild/athlete/hero-stand";
import { HEAD_SET } from "@/components/rebuild/athlete/hero-mesh";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import { GEAR, GEAR_DEFAULT } from "@/lib/career/nba/world/gear";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { arcadeOn } from "@/lib/rebuild/arcade";
import * as WEAR from "@/components/park/clothes/wear";
const { gearOfOutfit, loadStreet } = WEAR, loadPrints = () => (WEAR as { loadPrints?: () => Promise<void> }).loadPrints?.();
import { LISTS } from "./cloth-list";
const q = new URLSearchParams(location.search);
const AR = arcadeOn();
// (Nobody blinks in a picture.)
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = !q.get("alive");
const what = q.get("what") ?? "hair";
const level = Number(q.get("level") ?? 0) as Level;
const shot = q.get("shot") ?? (what.startsWith("gear") || what === "ink" || what === "crowd" || what === "frame" ? "full" : "head");
const turn = Number(q.get("turn") ?? 0.45);
await Promise.all([loadAthletes("nba"), loadHero(level, !!q.get("fb")), AR ? loadInk(true) : null, what.startsWith("cloth") ? loadStreet(level).then(loadPrints) : null]);
type One = { hero: HeroLook; skin?: string; gear?: Record<string, string>; label: string; back?: boolean; mouth?: MouthPose; feel?: string };
// what=feel: the faces the Career stills set (PlayerView.face), the same five faces down.
// what=mouth: every mouth (mouth.ts) across, five faces down.
const SPEAKERS: [string, string][] = [["f0c8a0", "none"], ["c78d63", "beard"], ["8d5a3c", "none"], ["5a3825", "goatee"], ["e8b68c", "mustache"]];
const base: HeroLook = { head: "a", face: {}, hair: { style: "short", color: "#15110f" }, beard: { style: "none", color: "#15110f" }, brow: { style: 11 }, eye: "#2a1509" };
const [w0, slot] = what.split(":");
const k = q.get("k");
const list: One[] = w0 === "hair" ? HAIRS.map((h) => ({ label: h.label, hero: { ...base, hair: { style: h.v, color: q.get("hc") ? "#" + q.get("hc") : "#15110f", ...(q.get("line") ? { line: q.get("line")! } : {}) } } }))
  : w0 === "beard" ? BEARDS.map((b) => ({ label: b.label, hero: { ...base, beard: { style: b.v, color: "#15110f" } } }))
  : w0 === "head" ? HEADS.map((h, i) => ({ label: h.label, ...(q.get("tile") ? {} : { skin: SKINS[(h.w["euro"] ?? 0) > 0.7 ? i % 4 : (h.w["asia"] ?? 0) > 0.3 ? 3 + (i % 3) : 6 + (i % 9)]! }), hero: { ...base, head: h.v, hair: { style: "buzz", color: "#1a120e" } } }))
  : w0 === "frame" ? FRAMES.map((l) => ({ label: l.label, hero: { ...base, frame: l.v } }))
  : w0 === "line" ? LINES.map((l) => ({ label: l.label, hero: { ...base, hair: { style: "buzz", color: "#15110f", line: l.v } } }))
  : w0 === "fade" ? FADES.map((l) => ({ label: l.label, hero: { ...base, hair: { style: "curly", color: "#15110f", fade: l.v } } }))
  : w0 === "brow" ? BROWS.map((b) => ({ label: b.label, hero: { ...base, brow: { style: b.v } } }))
  : w0 === "eye" ? EYES.map((e) => ({ label: e.label, skin: "#c78d63", hero: { ...base, eye: e.v } }))
  : w0 === "skin" ? SKINS.map((s) => ({ label: s, skin: s, hero: base }))
  : w0 === "mouth" ? SPEAKERS.flatMap(([skin, beard]) => Object.entries(MOUTHS).map(([label, mouth]) => ({ label, mouth, skin: "#" + skin, hero: { ...base, beard: { style: beard, color: "#15110f" } } })))
  : w0 === "feel" ? SPEAKERS.flatMap(([skin, beard]) => ["plain", ...FEELS].map((feel) => ({ label: feel, feel, skin: "#" + skin, hero: { ...base, beard: { style: beard, color: "#15110f" } } })))
  : w0 === "crowd" ? Array.from({ length: Number(q.get("n") ?? 15) }, (_, i) => { const s = Number(q.get("seed") ?? 1) * 1000 + i * 7919; return { label: `player ${i + 1}`, skin: SKINS[(i * 5 + 3) % SKINS.length]!, hero: { ...base, head: HEADS[(i * 7) % HEADS.length]!.v, hair: { style: HAIRS[(i * 11 + 2) % HAIRS.length]!.v, color: "#15110f" }, ink: inkFor(["both", "both", "left", "both", "right"][i % 5] as "both", s) } }; })
  : w0 === "ink" ? (q.get("arcade") ? (q.get("ids") ? q.get("ids")!.split(",").map((v) => ({ v, label: v })) : WORN) : INKS).flatMap((s) => (q.get("skins")?.split(",").map((x) => `#${x}`) ?? ["#a87450"]).map((skin) => ({ ...s, skin }))).map((s) => ({ label: s.label, skin: s.skin, hero: { ...base, ink: { armL: s.v, armR: s.v, chest: s.v, neck: s.v, legL: s.v, legR: s.v } } }))
  : w0 === "cloth" ? LISTS[slot ?? "first"]!.map((x, i) => ({ label: x.label, skin: SKINS[(i * 5 + 4) % SKINS.length]!, hero: { ...base, head: HEADS[(i * 3) % HEADS.length]!.v }, gear: gearOfOutfit(x.o) as Record<string, string>, ...(x.back ? { back: true } : {}) }))
  : w0 === "slide" ? (k ? [k] : FACE_KEYS).flatMap((f) => [-1, 1].map((v) => ({ label: f + v, hero: { ...base, face: { [f]: v } } })))
  : w0 === "gear" ? GEAR.find((g) => g.k === slot)!.options!.map((o) => ({ label: o.name, hero: base, gear: { ...(slot === "kneeK" ? { knee: "both" } : slot === "wide" ? { wrist: "both" } : {}), [slot!]: o.id } }))
  : Array.from({ length: Number(q.get("n") ?? 24) }, (_, i) => ({ label: "", hero: {}, id: "r" + i }) as never);
const tile = !!q.get("tile");
const cols = Number(q.get("cols") ?? Math.min(8, list.length));
const [W, H] = [Number(q.get("w") ?? 200), Number(q.get("h") ?? (shot === "full" ? 380 : 230))];
const rows = Math.ceil(list.length / cols);
const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true, alpha: tile });
r.setSize(cols * W, rows * H);
r.setScissorTest(true);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
if (!tile) scene.background = new THREE.Color("#2b2f37");
else r.setClearColor(0, 0);
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.26;
scene.add(new THREE.HemisphereLight(0xe9edf6, 0x2b221a, 0.4));
const key = new THREE.DirectionalLight(0xfff2dc, 2.6);
key.position.set(2.6, 9, 8);
const a = new THREE.DirectionalLight(0xffffff, 1.4);
a.position.set(-7, 6, -6);
const b = new THREE.DirectionalLight(0xffffff, 1.1);
b.position.set(7, 5, -6);
const f = new THREE.DirectionalLight(0xfff6ea, 0.7);
f.position.set(-3, 5, 9);
scene.add(key, a, b, f);
const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 80);
const near: Record<string, [number, number]> = { Head: [0.918, 0.46], Arms: [0.68, 1.0], Uniform: [0.55, 1.55], Legs: [0.26, 0.95], Feet: [0.1, 0.62] };
const grp = w0 === "gear" ? GEAR.find((g) => g.k === slot)?.group : undefined;
const [ly0, dist0] = tile ? (grp ? near[grp]! : w0 === "frame" ? [0.53, 2.45] : w0 === "ink" ? (AR ? [0.70, 0.74] : [0.66, 1.15]) : w0 === "brow" ? [0.935, 0.2] : w0 === "line" ? [0.95, 0.34] : [0.918, w0 === "head" ? 0.44 : 0.5]) : shot === "full" ? [0.52, 2.65] : shot === "body" ? [0.82, 0.95] : [0.925, Number(q.get("d") ?? 0.52)];
const [ly, dist] = AR ? (tile && w0 === "brow" ? [0.984, 0.36] : tile && w0 === "line" ? [0.99, 0.56] : ly0 > 0.8 ? [ly0 + 0.036, dist0 * 1.5] : ly0 < 0.15 ? [ly0, dist0 * 1.3] : [ly0 + 0.02, dist0 * 1.06]) : [ly0, dist0];
const HT = 6.5;
let tri = 0, ms = 0;
/** Football: ?fb=1 (helmets on) or fb=bare. */
const fbKit = (i: number) => {
  const [shell, stripe, jersey] = [["#e8b923", "#1d3f8f", "#1d3f8f"], ["#8a1538", "#f4f4f2", "#8a1538"], ["#15171c", "#c8102e", "#15171c"], ["#f4f4f2", "#007a33", "#007a33"]][i % 4]!;
  void jersey;
  return { pants: i % 2 ? "#f1f1ee" : "#c9ccd2", stripe: stripe!, sock: "#8a1538", glove: i % 3 ? "#f4f4f2" : "#17181c", helmet: q.get("fb") === "bare" ? null : (paintHelmet(shell!, stripe!, "BB", "#ffffff", "#101216").image as HTMLCanvasElement), cage: i % 2 ? "#d5d9df" : "#22252c", visor: i % 3 === 2 ? "#0b0d12" : null, ink: "#f4f4f2", outline: "#101216" };
};
list.forEach((o, i) => {
  const headK = q.get("set")?.split(",").map(Number);
  if (headK) Object.assign(HEAD_SET, { drop: headK[0], big: headK[1], wide: headK[2] });
  const id = (o as unknown as { id?: string }).id ?? "lab" + i;
  const wts = q.get("wts")?.split(",").map(Number);
  const wt = wts ? wts[Math.floor(i / cols) % wts.length]! : undefined;
  const ap = { ...appearanceOf({ id, ht: 78, wt: wt ?? Number(q.get("wt") ?? 212), ...(Object.keys(o.hero).length ? { look: { skin: o.skin ?? (tile ? "#a9714d" : "#8d5a3c") } } : {}) }), ...(Object.keys(o.hero).length ? { hero: o.hero } : {}) };
  const fbB = q.get("fb") && wt ? padBuild((wt - 190) / 130) : null;
  const ath = new Athlete(HT, fbB ?? (Object.keys(o.hero).length ? (q.get("wt") ? ap.build : PLAIN_BUILD) : ap.build), AR ? "arcade" : null, !!AR);
  const t0 = performance.now();
  // (One paint for the whole sheet: everything there is.)
  const man = WEAR.withPaint("all", () => makeHero(ath, { ap, build: fbB ?? (Object.keys(o.hero).length ? (q.get("wt") ? ap.build : PLAIN_BUILD) : ap.build), gear: { ...(slot && w0 !== "cloth" ? GEAR_DEFAULT : {}), ...o.gear }, level, seed: (i * 2654435761) >>> 0, kit: { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "MORRIS", num: String(4 + i), name: "HOLLOWAY", shoe: o.gear?.["shoeC"] ?? "#f4f4f2", accent: o.gear?.["trimC"] ?? "#15171c", sole: o.gear?.["soleC"] ?? "#f4f4f2", sock: "#f4f4f2", side: i % 5 }, ...(q.get("fb") ? { football: fbKit(i) } : {}) }));
  ms += performance.now() - t0;
  scene.add(ath.root);
  if (o.mouth) setMouth(ath.root, o.mouth);
  // (As player3d-view.ts's face() sets it.)
  if (o.feel) ath.root.traverse((m) => { const on = (m as THREE.Mesh & { material?: THREE.Material }).material?.userData?.["face"] as { mouth: THREE.Vector4; eyes: THREE.Vector2 } | undefined; const f = faceOfShow(`${o.feel}:10`); on?.mouth.set(f.mouth, f.open, f.inner, f.lift); on?.eyes.set(f.over, f.under); });
  const d = new Drive();
  ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: true, clock: 0, seed: 0.3 });
  ath.finish(d, 1 / 60, true);
  if (!q.get("raw")) standTall(ath);
  // up=1: arms overhead, to see what a shirt does.
  if (q.get("up")) for (const [n, k] of [["armp", 1], ["armn", -1]] as const) ath.bones[BONES.indexOf(n)]!.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), k * 2.1);
  ath.root.rotation.y = q.get("spin") ? (i / Math.max(1, list.length - 1)) * Math.PI : turn + (o.back ? Math.PI : 0);
  ath.root.updateMatrixWorld(true);
  const [x, y] = [(i % cols) * W, (rows - 1 - Math.floor(i / cols)) * H];
  // Close pictures follow his head (he doesn't stand dead straight).
  const h = ath.headAnchor.getWorldPosition(new THREE.Vector3());
  const cx = dist < 1 && ly > 0.8 ? h.x + Math.sin(turn) * 0.018 * HT : tile ? h.x * 0.4 + (AR && w0 === "ink" ? 0.175 * HT : 0) : 0;
  // over=: from that much higher, looking down on him.
  cam.position.set(cx, (ly + Number(q.get("over") ?? 0)) * HT, dist * HT);
  cam.lookAt(cx, ly * HT, 0);
  r.setViewport(x, y, W, H);
  r.setScissor(x, y, W, H);
  r.render(scene, cam);
  // bench=1: how long drawing him 200 times takes, waited for.
  if (q.get("bench")) { const g = r.getContext(); const px = new Uint8Array(4); const go = (n: number) => { for (let j = 0; j < n; j++) r.render(scene, cam); g.readPixels(x + 2, y + 2, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); }; go(20); const t = performance.now(); go(200); ((globalThis as unknown as { BENCH: number[] }).BENCH ??= []).push((performance.now() - t) / 200); }
  tri += r.info.render.triangles;
  scene.remove(ath.root);
  man.dispose();
});
const out = document.createElement("canvas");
[out.width, out.height] = [cv.width, cv.height];
const x = out.getContext("2d")!;
x.drawImage(cv, 0, 0);
x.fillStyle = "#fff";
x.font = "13px sans-serif";
if (!q.get("bare") && !tile) list.forEach((o, i) => x.fillText(o.label, (i % cols) * W + 6, Math.floor(i / cols) * H + H - 7));
console.log("each: triangles", Math.round(tri / list.length), "ms to make", (ms / list.length).toFixed(1));
out.toBlob(async (bl) => (await fetch(`/shot?name=${q.get("name") ?? "looks"}${tile ? "&ext=webp" : ""}`, { method: "POST", body: bl }), (document.title = "done")), tile ? "image/webp" : "image/png", 0.86);
