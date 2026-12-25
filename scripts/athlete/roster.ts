// A real team side by side, drawn by the games' own players: /roster.html?arcade=1&sport=nba|nfl&team=DEN&name=x
// &shot=game (default: whole men, at the detail the game uses) | back (from behind) | head (close, football without helmets)
// | sleeve (football: long sleeves, every other man with his arms up, at the detail the game uses)
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import { standTall } from "@/components/rebuild/athlete/hero-stand";
import { clothBump, padBuild } from "@/components/rebuild/gameday/body3d";
import { Rig as Football, teamMats } from "@/components/rebuild/gameday/stage3d";
import { Rig as Hooper, type RigCtx } from "@/components/rebuild/nba/gameday/player3d";
import { arcadeAppearance } from "@/components/rebuild/nba/gameday/arcade-looks";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { footballLook } from "@/lib/rebuild/play/looks";
const q = new URLSearchParams(location.search);
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = true;
const sport = q.get("sport") ?? "nba", shot = q.get("shot") ?? "game", arms = shot === "sleeve", head = shot === "head" || arms;
// (The tattoo drawings too: a picture taken before they are there shows only smudges.)
await Promise.all([loadInk(), loadAthletes("nba"), loadAthletes("nfl"), ...([0, 1, 2] as const).flatMap((l) => [loadHero(l), loadHero(l, true)])]);
const D = await (await fetch(`/rebuild-data/${sport === "nba" ? "nba.v1" : "nfl.v7"}.json`)).json();
const T = D.teams.findIndex((t: any) => t.ab === (q.get("team") ?? D.teams[0].ab)), team = D.teams[T];
let men: any[] = D.players.filter((p: any) => p.t === T);
if (sport === "nba") men = men.sort((a, b) => (b.s?.min ?? 0) - (a.s?.min ?? 0)).slice(0, Number(q.get("n") ?? 15));
else {
  const by = (p: string, n: number) => men.filter((x) => x.p === p).sort((a, b) => b.ovr - a.ovr).slice(0, n);
  men = [...by("QB", 1), ...by("RB", 1), ...by("WR", 3), ...by("TE", 1), ...by("OT", 2), ...by("IOL", 3), ...by("EDGE", 2), ...by("IDL", 2), ...by("LB", 3), ...by("CB", 2), ...by("S", 2)];
}
const cols = Number(q.get("cols") ?? (sport === "nba" ? 8 : 11)), W = Number(q.get("w") ?? (sport === "nba" ? 190 : 150)), H = Number(q.get("h") ?? (head ? 210 : 330)), rows = Math.ceil(men.length / cols);
const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
r.setSize(cols * W, rows * H);
r.setScissorTest(true);
r.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(sport === "nba" ? "#7d8794" : "#4b8f4b");
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.26;
scene.add(new THREE.HemisphereLight(0xe9edf6, 0x2b221a, 0.4));
for (const [c, k, x, y, z] of [[0xfff2dc, 2.6, 2.6, 9, 8], [0xffffff, 1.4, -7, 6, -6], [0xffffff, 1.1, 7, 5, -6], [0xfff6ea, 0.7, -3, 5, 9]] as const) {
  const l = new THREE.DirectionalLight(c, k);
  l.position.set(x, y, z);
  scene.add(l);
}
const cam = new THREE.PerspectiveCamera(20, W / H, 0.1, 200);
const lum = (h: string) => { const c = new THREE.Color(h); return 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; };
const c2 = Math.abs(lum(team.c) - lum(team.c2 ?? "#ffffff")) < 0.12 ? (lum(team.c) > 0.4 ? "#101216" : "#ffffff") : (team.c2 ?? "#ffffff");
const look = { body: team.c, edge: c2, ink: lum(team.c) > 0.55 ? "#101216" : "#f4f4f2", word: team.ab };
const flat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001 });
const turn = shot === "back" ? Math.PI - 0.45 : 0.4;
let tris = 0;
// &ramp=8a5a3c,… : no team, bald heads in these skins; says what color each one's forehead comes out as.
const ramp = q.get("ramp")?.split(",");
if (ramp) men = ramp.map((c, i) => ({ ...men[0], id: `ramp${i}`, n: c, ramp: c }));
const seen: string[] = [];
men.forEach((p, i) => {
  let root: THREE.Object3D, tall: number, y = 0, off: () => void = () => {};
  if (head) {
    tall = 6.5;
    const nfl = sport === "nfl";
    const l = nfl ? footballLook(p) : null;
    const ap = nfl ? { ...appearanceOf({ id: p.id, ht: p.ht, wt: p.wt, look: { skin: l!.skin } }), hero: l!.hero } : arcadeAppearance(appearanceOf(p), p.id);
    const build = nfl ? padBuild((p.wt - 190) / 130) : ap.build;
    if (p.ramp) Object.assign(ap, { skin: `#${p.ramp}`, hero: { head: "a", face: {}, hair: { style: "bald", color: "#111111" }, beard: { style: "none", color: "#111111" }, eye: "#2a1509" } });
    const ath = new Athlete(tall, build, "arcade");
    let h = 2166136261;
    for (const c of p.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const kit = { ...look, word: nfl ? "" : look.word, num: p.j, name: "", shoe: "#f4f4f2", accent: "#15171c", sole: "#fff", sock: "#fff", side: 0 };
    const man = makeHero(ath, { ap: ap as never, build, gear: {}, level: arms ? 2 : 0, seed: h >>> 0, kit, ...(nfl ? { football: { pants: "#e9eaee", stripe: c2, sock: team.c, glove: "#fff", ...(arms ? { sleeves: { l: "#1b1d22", ...(i % 3 ? { r: "#f4f4f2" } : {}) } } : {}), helmet: null, cage: "#333", visor: null, ink: look.ink, outline: c2 } } : {}) });
    ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: true, clock: 0, seed: 0.3 });
    ath.finish(new Drive(), 1 / 60, true);
    standTall(ath);
    if (arms && i % 2) for (const [n, k] of [["armp", 1], ["armn", -1]] as const) ath.bones[BONES.indexOf(n)]!.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), k * 2.1);
    root = ath.root;
    off = () => man.dispose();
    root.rotation.y = turn;
    root.updateMatrixWorld(true);
    y = ath.headAnchor.getWorldPosition(new THREE.Vector3()).y;
  } else if (sport === "nba") {
    const e: any = { i, side: 0, team: 0, ri: i, pl: { ...p, a: p.a, td: p.td }, x: 25, y: 40, vx: 0, vy: 0, dir: 0, z: 0 };
    const rig = new Hooper(e, look, flat, new THREE.CircleGeometry(1, 20), 4);
    const cx: RigCtx = { dt: 1 / 60, clock: 0, flip: false, has: false, guard: false, ball: new THREE.Vector3(0, 4, 5), ballState: "held", incoming: -1, onBall: false, rim: new THREE.Vector3(0, 10, 5), threat: null };
    for (let k = 0; k < 40; k++) (rig.update(e, cx), (cx.clock += 1 / 60));
    root = rig.root;
    tall = 6.6;
  } else {
    const mats = teamMats({ jersey: team.c, trim: c2, pants: lum(c2) > 0.6 ? "#e9eaee" : c2, helmet: lum(c2) > 0.85 ? team.c : c2, stripe: lum(c2) > 0.85 ? "#ffffff" : team.c, mark: team.ab });
    const role = ({ QB: "QB", RB: "RB", WR: "WR1", TE: "TE", OT: "OL0", IOL: "OL2", EDGE: "DL0", IDL: "DL1", LB: "LB1", CB: "CB1", S: "S1" } as Record<string, string>)[p.p]!;
    const e: any = { id: p.id, role: /^(OL|DL)/.test(role) ? role : role, side: "o", x: 26, y: 5, vx: 0, vy: 0, dir: 0, free: false, pose: "run", p };
    const rig = new Football(e, mats, flat, flat as never, flat as never, clothBump());
    for (let k = 0; k < 40; k++) rig.update(e, { phase: "run", result: null, o: { los: 25 } } as never, 1 / 60, k / 60, false, false, false);
    root = rig.root;
    tall = 2.75;
  }
  scene.add(root);
  root.updateMatrixWorld(true);
  const at = root.position;
  // Everybody from the same distance, so a tall man is tall.
  const [d, ly] = arms ? [2.6 * tall, 0.78 * tall] : head ? [1.55 * tall, y + 0.02 * tall] : [3.35 * tall, 0.53 * tall];
  const face = root.rotation.y + (head ? -root.rotation.y : sport === "nba" ? 0 : 0) + (head ? 0 : turn);
  // (Both games' men face along their own way: found once, by looking.)
  const a = head ? 0 : sport === "nba" ? face : face + Math.PI;
  cam.position.set(at.x + Math.sin(a) * d, ly + (head ? 0 : tall * 0.12), at.z + Math.cos(a) * d);
  cam.lookAt(at.x, ly, at.z);
  const [vx, vy] = [(i % cols) * W, (rows - 1 - Math.floor(i / cols)) * H];
  r.setViewport(vx, vy, W, H);
  r.setScissor(vx, vy, W, H);
  r.render(scene, cam);
  if (p.ramp) {
    const px = new Uint8Array(4 * 26 * 14), gl = r.getContext();
    gl.readPixels(vx + W / 2 - 13, vy + H * 0.6, 26, 14, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const m = [0, 1, 2].map((k) => [...px].filter((_, j) => j % 4 === k).sort((a, b) => a - b)[182]!);
    seen.push(`${p.ramp}>${m.map((v) => v.toString(16).padStart(2, "0")).join("")}`);
  }
  tris += r.info.render.triangles;
  scene.remove(root);
  off();
});
const out = document.createElement("canvas");
[out.width, out.height] = [cv.width, cv.height];
const x = out.getContext("2d")!;
x.drawImage(cv, 0, 0);
men.forEach((p, i) => {
  const [vx, vy] = [(i % cols) * W, Math.floor(i / cols) * H];
  x.fillStyle = "rgba(0,0,0,0.6)";
  x.fillRect(vx, vy + H - 34, W - 2, 34);
  x.fillStyle = "#fff";
  x.font = "bold 13px sans-serif";
  x.fillText(`${p.j ? `${p.j} ` : ""}${p.n}`, vx + 5, vy + H - 20, W - 10);
  x.font = "11px sans-serif";
  x.fillText(`${p.p}  ${Math.floor(p.ht / 12)}'${p.ht % 12}"  ${p.wt}`, vx + 5, vy + H - 6);
});
console.log("triangles each", Math.round(tris / men.length));
(window as never as { TRIS: number | string }).TRIS = ramp ? seen.join(" ") : Math.round(tris / men.length);
out.toBlob(async (b) => (await fetch(`/shot?name=${q.get("name") ?? `roster-${sport}-${team.ab}-${shot}`}`, { method: "POST", body: b }), (document.title = "done")), "image/png");
