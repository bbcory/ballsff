// Career football gear on the arcade man: /football/gear.html?arcade=1&slots=helmet,mask&wts=185,320&name=x
// Every option of a slot side by side, one row for each weight. &helmet=0 = bare head. &turn=0.4 &shot=full|<slot's own>
// &tile=1 takes the creator's pictures instead (one sheet a slot, source/shots/ta-fb-<slot>.webp): then bun scripts/athlete/tiles.ts arcade add
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { type Level, loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { standTall } from "@/components/rebuild/athlete/hero-stand";
import { dressArcadePlayer } from "@/components/career/nfl/world/arcade-gear";
import { dressCareerPlayer } from "@/components/career/nfl/world/gear-draw";
import { hangers, hangParts, padBuild, paintHelmet, TALL } from "@/components/rebuild/gameday/body3d";
import { DEFAULT_GEAR, FOOTBALL_GEAR } from "@/lib/career/nfl/world/gear";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const tile = !!q.get("tile"), level = N("level", tile ? 0 : 1) as Level;
await Promise.all([loadAthletes("nba"), loadAthletes("nfl"), loadHero(level, true), document.fonts.load(`700 40px "Barlow Condensed"`)]);
const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true, alpha: tile });
r.setScissorTest(true);
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
if (!tile) scene.background = new THREE.Color("#3f9a3f");
else r.setClearColor(0, 0);
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.26;
scene.add(new THREE.HemisphereLight(0xe9edf6, 0x2b221a, 0.4));
for (const [c, k, x, y, z] of [[0xfff2dc, 2.6, 2.6, 9, 8], [0xffffff, 1.6, -7, 6, -6], [0xffffff, 1.3, 7, 5, -6], [0xfff6ea, 0.7, -3, 5, 9]] as const) { const l = new THREE.DirectionalLight(c, k); l.position.set(x, y, z); scene.add(l); }
/** Where each slot is looked at: height, distance (his heights), which way he is turned. */
const HEAD = [0.955, 0.62, 0.55], ARM = [0.68, 0.8, -0.75];
const AT: Record<string, number[]> = { helmet: [0.965, 0.62, 0.85], helmetFinish: [0.965, 0.62, 0.7], mask: HEAD, visor: HEAD, mouth: [0.93, 0.5, 0.35], eyeBlack: [0.95, 0.46, 0.2], neck: [0.9, 0.7, 2.5], fit: [0.62, 0.62, 0.35], sleeveCut: [0.76, 0.75, 0.6], backPlate: [0.68, 0.85, 2.75], towel: [0.53, 0.95, 0.35], warmer: [0.62, 0.62, 0.35],
  gloves: [0.5, 0.62, -1.0], tapeHands: [0.5, 0.62, -0.85], wristL: [0.56, 0.55, -0.9], elbowL: [0.7, 0.55, -1.7], pants: [0.28, 0.85, 0.45], legSleeveL: [0.24, 0.7, -0.6], socks: [0.17, 0.62, 0.55], cleats: [0.09, 0.5, 0.9], spats: [0.09, 0.5, 0.9] };
const TURN: Record<string, Record<string, number>> = { towel: { back: 2.7, left: -1.2, right: 1.2 } };
const H = 6.5, W = N("w", 200), HH = N("h", tile ? W : 260), cols0 = N("cols", 6);
const wts = (q.get("wts") ?? (tile ? "225" : "185,320")).split(",").map(Number);
const slots = (q.get("slots") ?? FOOTBALL_GEAR.filter((g) => g.kind === "pick" && !/(sleeve|elbow|bicep|wrist|legSleeve)R$/i.test(g.k)).map((g) => g.k).join()).split(",");
const colors = { jersey: "#1d3f8f", trim: "#f2c230", pants: "#e9eaee", sock: "#1d3f8f", shoe: "#15171c", glove: "#eceef1", skin: "#a9714d" };
const lid = paintHelmet("#f2c230", "#1d3f8f", "LA", "#14181f", "#ffffff").image as HTMLCanvasElement;
const made: { slot: string; tris: number; ms: number }[] = [];
const man = (slot: string, id: string, wt: number, x: number, y: number) => {
  const build = padBuild((wt - 190) / 130), size = H / TALL;
  const ap = appearanceOf({ id: "g1", ht: 74, wt, look: { skin: colors.skin } });
  const ath = new Athlete(H, build, "arcade");
  const bald = q.get("helmet") === "0" || (tile && slot === "eyeBlack") || (tile && slot === "mouth" && id === "in");
  const m = makeHero(ath, { ap: { ...ap, hero: { head: "a", face: {}, hair: { style: "short", color: "#15110f" }, beard: { style: "none", color: "#15110f" }, brow: { style: 11 }, eye: "#2a1509" } } as never, build, gear: {}, level, seed: 3, kit: { body: colors.jersey, edge: colors.trim, ink: "#fff", word: "", num: "12", name: "HOLLOWAY", shoe: colors.shoe, accent: colors.trim, sole: "#e4e6ea", sock: colors.sock, side: 0 }, football: { pants: colors.pants, stripe: colors.jersey, sock: colors.sock, glove: colors.glove, bare: false, helmet: bald ? null : lid, cage: "#22252c", ink: "#ffffff", outline: "#101216" } });
  const all = q.get("pick") ? JSON.parse(q.get("pick")!) : {};
  const pick: Record<string, string> = { ...DEFAULT_GEAR, eyeBlack: "none", mouth: "none", sockC: colors.sock, gloveC: "#eceef1", ...(slot === "wristL" || slot === "elbowL" || slot === "tapeHands" ? { gloves: "none" } : {}), ...(slot.startsWith("sleeve") ? { gloves: "none" } : {}), ...(slot === "legSleeveL" || slot === "legSleeveR" || slot === "spats" ? { socks: "low" } : {}), bandColor: "#c8102e", towelColor: "#ffc928", ...(slot === "cleats" ? { shoeC: "#1d3f8f" } : {}), ...all, ...(slot === "-" ? {} : { [slot]: id }) };
  const t = performance.now();
  // (&old=1: the gear made for the first body, for a before picture.)
  const off = (q.get("old") ? dressCareerPlayer : dressArcadePlayer)(hangParts(ath.root, hangers(ath, size)), { pick, colors, big: wt > 268 });
  const ms = performance.now() - t;
  scene.add(ath.root);
  ath.move({ dt: 1 / 60, vf: q.get("run") ? 5 : 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: true, clock: N("t", 0), seed: 0.3 });
  if (q.get("run")) for (let i = 0; i < N("run", 1); i++) ath.move({ dt: 1 / 60, vf: 5, vl: 0, af: 0, al: 0, low: false, ball: false, snap: false, clock: i / 60, seed: 0.3 });
  ath.finish(new Drive(), 1 / 60, true);
  if (!q.get("run")) standTall(ath);
  const [ly, dist, turn] = q.get("shot") === "full" ? [0.54, 2.75, 0.45] : (AT[slot.replace(/R$/, "L")] ?? ARM) as [number, number, number];
  ath.root.rotation.y = q.get("turn") ? N("turn", 0) : (TURN[slot]?.[id] ?? (slot.endsWith("R") ? -turn! : turn!));
  ath.root.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(24, W / HH, 0.1, 80);
  // Arms, hands and feet are looked at where they are.
  const side = /^(wrist|elbow|sleeveL|sleeveR|bicep|gloves|tapeHands)/.test(slot) && q.get("shot") !== "full" ? (/^(gloves|tapeHands)/.test(slot) ? 0.24 : 0.17) * H * build.shoulders : 0;
  const cx = (slot.endsWith("R") ? -1 : 1) * side * Math.cos(ath.root.rotation.y);
  cam.position.set(cx, ly! * H, dist! * H * N("far", 1.45));
  cam.lookAt(cx, ly! * H, 0);
  r.setViewport(x, y, W, HH);
  r.setScissor(x, y, W, HH);
  r.render(scene, cam);
  made.push({ slot: `${slot}:${id}:${wt}`, tris: r.info.render.triangles, ms: Math.round(ms) });
  scene.remove(ath.root);
  off();
  m.dispose();
};
const post = async (c: HTMLCanvasElement, name: string, type: string) => fetch(`/shot?name=${name}${type.includes("webp") ? "&ext=webp" : ""}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), type, N("q", 0.82))) });
if (tile)
  for (const s of slots) {
    const list = FOOTBALL_GEAR.find((g) => g.k === s)!.options!, rows = Math.ceil(list.length / cols0);
    r.setSize(cols0 * W, rows * HH);
    r.setScissor(0, 0, cols0 * W, rows * HH);
    r.clear();
    list.forEach((o, i) => man(s, o.id, wts[0]!, (i % cols0) * W, (rows - 1 - Math.floor(i / cols0)) * HH));
    await post(cv, `ta-fb-${s}`, "image/webp");
  }
else {
  const rows = slots.flatMap((s) => wts.map((w) => ({ s, w, list: s === "-" ? [{ id: "x", name: "" }] : FOOTBALL_GEAR.find((g) => g.k === s)!.options! })));
  const cols = Math.max(...rows.map((x) => x.list.length));
  r.setSize(cols * W, rows.length * HH);
  r.setScissor(0, 0, cols * W, rows.length * HH);
  r.clear();
  rows.forEach(({ s, w, list }, j) => list.forEach((o, i) => man(s, o.id, w, i * W, (rows.length - 1 - j) * HH)));
  await post(cv, q.get("name") ?? "gear", "image/png");
}
(window as any).made = made;
document.title = "done";
