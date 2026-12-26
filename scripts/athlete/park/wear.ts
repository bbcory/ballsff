// Everyday clothes on the arcade player, in motion: park/wear.html?ids=d_wind,bk_sit,run&who=slim,you,big&n=8&to=name
// One row a move and man. `run` = really running, 0 to full speed and a hard stop. &a=0.5 camera round him, &w=&h= size of a picture, &level=0..2.
// &uniform=1 the same men in uniform (for comparing). &mug=you/i_hips/0.5/0.35/full,...: man, move, how far into it, camera round him, full|top|legs|head|feet:
// cut out, big, one file each (<to>-<man>-<move>[-<part>]).
// Says how many corners and triangles each man has. Saves to source/shots/park-menu/<to>.
import * as THREE from "three";
import { Athlete, Drive, infoOf, lengthOf, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { packNames, want } from "@/components/rebuild/athlete/packs";
import { gearOfOutfit, loadStreet } from "@/components/park/clothes/wear";
import { arcadeAppearance } from "@/components/rebuild/nba/gameday/arcade-looks";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { BASE, CAST } from "./cast";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
(globalThis as any).ARCADE_STILL = true;
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), mug = q.has("mug");
const level = num("level", mug ? 0 : 1) as 0 | 1 | 2, W = num("w", mug ? 900 : 230), HH = num("h", mug ? 1200 : 260), N = mug ? 1 : num("n", 8), H = 6.5, to = q.get("to") ?? "wear";
await Promise.all([loadAthletes("nba"), loadHero(level), loadStreet(level), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-") && (q.get("packs") ?? "nba-falls,nba-dunks,nba-pregame,nba-cheer,nba-layups").includes(p)).map((p) => want(p))]);
const cv = document.getElementById("c") as HTMLCanvasElement, r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true, alpha: true });
r.setPixelRatio(mug ? 1 : 2); r.setSize(W, HH); if (!mug) r.setClearColor(0x33405c); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xe6ecff, 0x6a5a48, 1.3));
const key = new THREE.DirectionalLight(0xfff0dd, 3); key.position.set(4, 11, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 9, bottom: -5 }); key.shadow.normalBias = 0.03; key.shadow.bias = -0.0005;
const rim = new THREE.DirectionalLight(0x9fc4ff, 2.4), rim2 = new THREE.DirectionalLight(0xffd9a0, 1.6); rim.position.set(-6, 6, -7); rim2.position.set(6, 5, -7); scene.add(key, rim, rim2);
if (!mug) { const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ color: "#c98d4c" })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); }
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.39 * 1.12, 24, 18), new THREE.MeshStandardMaterial({ color: "#e8702a" })); scene.add(ball);
const cam = new THREE.PerspectiveCamera(24, W / HH, 0.1, 200), ids = (q.get("ids") ?? "d_wind").split(","), cuts = (q.get("mug") ?? "").split(",").map((x) => x.split("/")), who = mug ? [...new Set(cuts.map((x) => x[0]!))] : (q.get("who") ?? "slim,you,big").split(",");
const say: string[] = [];
const crew = who.map((k) => {
  const c = CAST[k]!, ap = appearanceOf({ id: c.id, ht: c.ht, wt: c.wt, ...(c.look ? { look: c.look } : {}) } as never), ath = new Athlete(H, ap.build, "arcade", true), fit = c.look ? { ...BASE, ...c.fit } : (c.fit as typeof BASE);
  const pick = q.get("hat"); if (pick) fit.hat = pick as never;
  const man = makeHero(ath, { ap: arcadeAppearance(ap, c.id), build: ap.build, gear: q.has("uniform") ? {} : gearOfOutfit(fit), level, seed: 11, kit: { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "BB", num: c.num ?? "7", name: "", shoe: fit.shoe, accent: fit.shoeB, sole: fit.sole, sock: "#f4f4f2", side: 1 } } as never);
  const geo = man.meshes[0]!.geometry; say.push(`${k}: ${geo.getAttribute("position").count} corners, ${geo.getIndex()!.count / 3} triangles, ${man.meshes.length} draw`);
  scene.add(ath.root); return { k, ath, c };
});
const out = document.createElement("canvas"), K = mug ? 1 : 2; out.width = W * N * K; out.height = (HH + (mug ? 0 : 18)) * (mug ? 1 : ids.length * who.length) * K; const g = out.getContext("2d")!; g.scale(K, K);
if (!mug) { g.fillStyle = "#111"; g.fillRect(0, 0, W * N, out.height); g.font = "13px sans-serif"; }
const save = async (name: string) => void (await fetch(`/shot?name=park-menu/${name}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) }));
let row = 0;
const jobs = mug ? cuts.map((x) => ({ id: x[1]!, m: crew.find((c) => c.k === x[0])!, at: Number(x[2] ?? 0.5), an: Number(x[3] ?? 0.35), part: x[4] ?? "full" })) : ids.flatMap((id) => crew.map((m) => ({ id, m, at: 0, an: num("a", 0.5), part: "full" })));
const PARTS: Record<string, [number, number]> = { full: [3.55, 22], top: [4.35, 9.5], legs: [1.9, 9.5], head: [6.05, 5.6], feet: [0.55, 6] };
for (const { id, m, at, an, part } of jobs) {
  const run = id === "run", T = run ? 2.4 : lengthOf(id as never, true), a = m.ath; for (const o of crew) o.ath.root.visible = o === m;
  a.stop(); a.root.position.set(0, 0, 0); let speed = 0;
  const pre = 24, total = Math.round(T * 60), pics = mug ? [pre + Math.round(at * total)] : Array.from({ length: N }, (_, i) => pre + Math.round(((i + (run ? 0.6 : 0)) / (N - (run ? 0 : 1))) * (total - 1)));
  if (!mug) { g.fillStyle = "#fff"; g.fillText(`${id}   ${m.k}, ${Math.floor(m.c.ht / 12)}'${m.c.ht % 12}", ${m.c.wt} lb`, 6, row * (HH + 18) + 13); }
  for (let f = 0; f <= pre + total; f++) {
    if (!run) { if (f === pre) a.play(id as never, T, { hold: true }); if (f >= pre) a.seek(Math.min(1, (f - pre) / 60 / T)); }
    const was = speed; if (run && f >= pre) speed = f < pre + total * 0.8 ? Math.min(3.1, speed + 0.1) : Math.max(0, speed - 0.14);
    a.shape[0] = a.shape[1] = a.holding() ? "ball" : "easy";
    a.root.position.z += (speed * H) / 60; a.root.updateMatrixWorld(true);
    a.move({ dt: 1 / 60, vf: speed, vl: 0, af: (speed - was) * 60, al: 0, low: false, ball: false, snap: f === 0, clock: f / 60, seed: 0.3, hoops: true, stand: (mug && id.startsWith("i_") ? id : "i_tall") as never });
    const d = new Drive(); d.look = 0; a.finish(d, 1 / 60, f === 0); a.flow(1 / 60, f === 0); a.root.updateMatrixWorld(true);
    const i = pics.indexOf(f); if (i < 0) continue;
    const p = new THREE.Vector3(); ball.visible = !q.has("noball") && !!a.holding() && a.ballIn(p); if (ball.visible) ball.position.copy(a.root.localToWorld(p.multiplyScalar(H)));
    const D = num("d", PARTS[part]![1]), b = a.bones[0]!.getWorldPosition(new THREE.Vector3()), y = mug ? PARTS[part]![0] : Math.max(3.4, b.y);
    key.position.set(b.x + 4, 11, b.z + 8); key.target.position.set(b.x, 3, b.z); key.target.updateMatrixWorld();
    cam.position.set(b.x + Math.sin(an) * D, y + D * 0.07, b.z + Math.cos(an) * D); cam.lookAt(b.x, y, b.z); r.render(scene, cam);
    if (mug) g.clearRect(0, 0, W, HH); g.drawImage(cv, i * W, mug ? 0 : row * (HH + 18) + 18, W, HH);
  }
  if (mug) await save(`${to}-${m.k}-${id}${part === "full" ? "" : `-${part}`}`);
  row++;
}
if (!mug) await save(to);
(window as any).said = say; console.log(say.join(" | ")); cv.replaceWith(out); document.title = "done";
void infoOf; void packNames;
