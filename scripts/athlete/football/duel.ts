// What a player sees of the corner, from behind his receiver, at the size of a phone: duel.html?c=cbShade,cbPress&f=0.5&save=duel/a
// Each cell is the whole screen of a phone lying down (844 x 390) at half its size, so what can't be told apart here can't be told apart there.
// c = moves of the corner (name, name~ = turned over, name@0.4 = that part of it), &gap= yards between them, &back= camera behind the receiver, &cols=, &z= size, &rows=n: each move n times over its length.
import * as THREE from "three";
import { Rig, teamMats } from "@/components/rebuild/gameday/stage3d";
import { clothBump } from "@/components/rebuild/gameday/body3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
// (work = the folder the drafts are kept in; the receiver's stance comes from the core's drafts beside it.)
const get = async (f: string) => (await (await fetch(`/@fs/${q.get("work")}/${f}.json?${Date.now()}`)).json()) as Record<string, Any>, work = await get("duel"), stands = await get("../../football/work/astand").catch(() => ({}) as Record<string, Any>);
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true)]);
const T = N("rows", 1), names = (q.get("c") ?? Object.keys(work).filter((k) => k.startsWith("cb")).join(",")).split(","), cells = names.flatMap((n) => T > 1 ? Array.from({ length: T }, (_, i) => `${n.split("@")[0]}@${(i / (T - 1)).toFixed(2)}`) : [n]);
const cols = T > 1 ? T : N("cols", 3), z = N("z", 0.5), [W, H] = [Math.round(844 * z), Math.round(390 * z)];
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(W * cols, H * Math.ceil(cells.length / cols)); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const S = new THREE.Scene(); S.background = new THREE.Color("#7f93a8"); S.add(new THREE.HemisphereLight(0xffffff, 0x335533, 1.3));
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(4, 9, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); S.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: "#3f7a3a" })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
for (let y = -4; y < 30; y += 5) { const l = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.12), new THREE.MeshBasicMaterial({ color: "#e8efe6" })); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.01, -y); S.add(l); }
const kit = [teamMats({ jersey: "#1d3f8f", trim: "#f2c230", pants: "#e9eaee", helmet: "#f2c230", stripe: "#1d3f8f", mark: "HOM" } as Any), teamMats({ jersey: "#eef0f2", trim: "#7a1230", pants: "#8a1538", helmet: "#7a1230", stripe: "#ffffff", mark: "AWY" } as Any)];
const clear = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001 }), vis = new THREE.MeshStandardMaterial({ color: "#111", transparent: true, opacity: 0.7 }), dark = new THREE.MeshStandardMaterial({ color: "#15171c", side: THREE.DoubleSide });
const man = (role: string, i: number, j: string) => { const rig = new Rig({ id: role, role, side: i ? "d" : "o", x: 26, y: 0, vx: 0, vy: 0, dir: 0, pose: "run", p: { n: "Marcus Holloway", j, ht: 72, wt: 200 } } as Any, kit[i]!, clear, vis, dark, clothBump()) as Any; S.add(rig.root); return rig; };
const wr = man("WR1", 0, "11"), cb = man("CB1", 1, "24");
/** Puts him in frame f of a draft; `face` = PI: towards the camera. */
const pose = (rig: Any, m: Any, at: number, x: number, z0: number, face: number, flip: boolean, stay = false) => {
  const o = m.men[0], A = rig.ath, f = Math.round(at * (m.n - 1)), H0 = A.H; rig.root.position.set(x, 0, z0); rig.root.rotation.y = face; rig.root.scale.x = Math.abs(rig.root.scale.x) * (flip ? -1 : 1);
  const p = o.path && !stay ? o.path.slice(f * 3, f * 3 + 3) : [0, 0, 0], k = Math.abs(rig.root.scale.x);
  A.root.position.set((p[0] * H0) / k, 0, (p[1] * H0) / k); A.root.rotation.y = p[2];
  for (let b = 0; b < 25; b++) A.bones[b].quaternion.fromArray(o.q, (f * 25 + b) * 4).normalize();
  A.bones[0].position.set(o.h[f * 3] * H0, o.h[f * 3 + 1] * H0, o.h[f * 3 + 2] * H0);
};
const cam = new THREE.PerspectiveCamera(N("fov", 42), 844 / 390, 0.1, 300), GAP: Record<string, number> = { cbPress: 1.7, cbLoad: 1.7, cbShade: 2.2, cbOff: 6, cbBeat: 2.5, cbOpen: 3, cbBite: 3 };
cells.forEach((c, i) => {
  const [nm, at] = c.split("@"), flip = nm!.endsWith("~"), id = nm!.replace("~", ""), m = work[id], gap = N("gap", GAP[id] ?? 3), away = id === "cbBeat";
  if (/^d[lm]/.test(id)) {
    // His own move: the corner just stands there, the camera waits behind where he started.
    pose(wr, m, Number(at ?? 0.5), 0, 0, Math.PI, flip); pose(cb, work[/Break|Stuck|^dm/.test(id) ? "cbOff" : "cbPress"], 0, 0, -N("gap", /Break|Stuck|^dm/.test(id) ? 4 : 2), 0, false);
    cam.position.set(N("side", 0.9), N("up", 2.6), N("back", 4.6)); cam.lookAt(0, 0.9, -1.4);
    // (A catch goes by quickly: seen from half beside him, closer.)
    if (id.startsWith("dm")) { cam.position.set(4.2, 2.2, 1.6 - 1.2); cam.lookAt(0, 1.05, -1.1); }
  } else {
  // (The receiver just stands: the corner's off-stance, seen from the back. A beaten corner runs behind or beside him.)
  pose(wr, stands["stWr1"] ?? work["cbOff"], 0, away ? 0.9 : 0, 0, Math.PI, false);
  pose(cb, m, Number(at ?? q.get("f") ?? 0.5), away ? -0.9 : 0, away ? 1 : -gap, away ? Math.PI : 0, flip, away);
  const back = N("back", 4.2) + (away ? 2 : 0); cam.position.set(N("side", 0.9), N("up", 2.6), back); cam.lookAt(N("side", 0.9) * N("aim", 0), 0.9, -gap * 0.7);
  }
  const X = (i % cols) * W, Y = (Math.ceil(cells.length / cols) - 1 - Math.floor(i / cols)) * H; r.setViewport(X, Y, W, H); r.setScissor(X, Y, W, H); r.render(S, cam);
});
await fetch(`/shot?name=${q.get("save") ?? "duel/a"}`, { method: "POST", body: await new Promise<Blob>((ok) => r.domElement.toBlob((b) => ok(b!))) });
document.title = `done ${cells.join(" ")}`;
