// Street clothes on football's own men: park/fball.html?ids=juke1,truck1,run&n=8&to=fball. Three sizes (190, 235 and 335 pounds), built and moved as
// football does it, no pads, no helmet. `run` = really running with the ball, then a cut. &pads=1 the same men in pads, for comparing.
import * as THREE from "three";
import { Athlete, Drive, lengthOf, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { padBuild, paintHelmet } from "@/components/rebuild/gameday/body3d";
import { packClip, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { gearOfOutfit, loadStreet, type Outfit } from "@/components/park/clothes/wear";
import { FOOTBALL_OUTFITS } from "@/components/park/clothes/football-outfits";
import { TEAM_OUTFITS } from "@/components/park/clothes/team-outfits";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
(globalThis as any).ARCADE_STILL = true;
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), N = num("n", 8), W = num("w", 230), HH = num("h", 250), H = 6.3, level = 1;
await Promise.all([loadAthletes("nfl"), loadHero(level, true), loadStreet(level), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => /^nfl-(jukes|jukes2|runs|knockouts|tackles|catches|quarterback)$/.test(p)).map((p) => want(p))]);
const cv = document.getElementById("c") as HTMLCanvasElement, r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(2); r.setSize(W, HH); r.setClearColor(0x33405c); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), key = new THREE.DirectionalLight(0xfff0dd, 3), rim = new THREE.DirectionalLight(0x9fc4ff, 2.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -7, right: 7, top: 9, bottom: -5 }); rim.position.set(-6, 6, -7);
const grass = new THREE.Mesh(new THREE.CircleGeometry(80, 48), new THREE.MeshStandardMaterial({ color: "#5b9a4a" })); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(new THREE.HemisphereLight(0xe6ecff, 0x6a5a48, 1.3), key, key.target, rim, grass);
const cam = new THREE.PerspectiveCamera(24, W / HH, 0.1, 200);
// (&team=night: that team's snapper, runner and thrower.)
const five = FOOTBALL_OUTFITS[q.get("team") ?? ""];
const FITS: Outfit[] = five ? [five[2]!, five[0]!, five[1]!] : [TEAM_OUTFITS["rattlers"]![0], TEAM_OUTFITS["light"]![0], { ...TEAM_OUTFITS["hands"]![1], hat: "none" }];
// (&top=tank: everybody in that. &wts=270,300,335: other sizes.)
if (q.get("top")) FITS.forEach((f, i) => (FITS[i] = { ...f, top: q.get("top") as never, topP: "plain", number: true, low: "shorts", socks: "high", hat: "none", bag: "none" }));
const men = (q.get("wts") ?? "190,235,335").split(",").map(Number).map((wt, i) => {
  const build = padBuild((wt - 190) / 130), ath = new Athlete(H, build, null, false), ap = appearanceOf({ id: `fb${i}`, ht: [71, 74, 77][i]!, wt } as never), f = FITS[i]!, pads = q.has("pads"); ath.pad(build);
  const m = makeHero(ath, { ap, build, gear: pads ? {} : gearOfOutfit(f), level, seed: 7 + i, kit: { body: "#1d3f8f", edge: "#f2c230", ink: "#f2c230", word: "", num: String(7 + i * 14), name: "", shoe: f.shoe, accent: f.shoeB, sole: f.sole, sock: "#f4f4f2", side: 1 }, football: { pants: "#e9e9ea", stripe: "#f2c230", sock: "#1d3f8f", glove: i === 1 ? "#22313f" : "#f4f4f2", bare: i !== 1 && !pads, helmet: paintHelmet("#f2c230", "#1d3f8f", "BB", "#ffffff", "#101216").image as HTMLCanvasElement, cage: "#d8dade", ink: "#f2c230", outline: "#1d3f8f" } } as never);
  scene.add(ath.root); console.log(`${wt} lb: ${m.meshes[0]!.geometry.getIndex()!.count / 3} triangles, ${m.meshes.length} draw`); return { ath, wt };
});
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 12), new THREE.MeshStandardMaterial({ color: "#7a3f1d" })); ball.scale.set(0.8, 0.8, 1.4); scene.add(ball);
const ids = (q.get("ids") ?? "run").split(","), out = document.createElement("canvas"); out.width = W * N * 2; out.height = (HH + 18) * ids.length * men.length * 2; const g = out.getContext("2d")!; g.scale(2, 2); g.fillStyle = "#111"; g.fillRect(0, 0, W * N, out.height); g.font = "13px sans-serif";
let row = 0;
for (const id of ids) for (const m of men) {
  const run = id === "run", a = m.ath, T = run ? 2 : lengthOf(id as never), hands = run ? undefined : packClip(id, "nfl")?.hands; for (const o of men) o.ath.root.visible = o === m;
  a.stop(); a.root.position.set(0, 0, 0); a.root.rotation.y = 0; const pre = 20, total = Math.round(T * 60), pics = Array.from({ length: N }, (_, i) => pre + Math.round((i / (N - 1)) * (total - 1))); let v = 0;
  g.fillStyle = "#fff"; g.fillText(`${id}   ${m.wt} lb`, 6, row * (HH + 18) + 13);
  for (let f = 0; f <= pre + total; f++) {
    const was = v; if (run && f >= pre) v = f < pre + total * 0.65 ? Math.min(3.4, v + 0.12) : 2.2; const side = run && f > pre + total * 0.65 ? 1.6 : 0;
    if (!run) { if (f === pre) a.play(id as never, T, { hold: true }); if (f >= pre) a.seek(Math.min(1, (f - pre) / 60 / T)); }
    a.shape[0] = a.shape[1] = (hands as never) ?? "easy"; a.root.position.z += (v * H) / 60; a.root.position.x += (side * H) / 60; a.root.updateMatrixWorld(true);
    a.move({ dt: 1 / 60, vf: v, vl: side, af: (v - was) * 60, al: 0, low: false, ball: run, snap: f === 0, clock: f / 60, seed: 0.3, arcade: m.wt > 300 ? "heavy" : "light" });
    a.turning = !run && f >= pre; const d = new Drive(); d.look = 0; a.finish(d, 1 / 60, f === 0); a.steady(1 / 60, 17, [f < 2, f < 2]); a.root.updateMatrixWorld(true);
    const i = pics.indexOf(f); if (i < 0) continue;
    const p = new THREE.Vector3(); ball.visible = !!a.holding() && a.ballIn(p); if (ball.visible) ball.position.copy(a.root.localToWorld(p.multiplyScalar(H)));
    const b = a.bones[0]!.getWorldPosition(new THREE.Vector3()), y = Math.max(3.3, b.y), an = num("a", 0.6), D = 22; key.position.set(b.x + 4, 11, b.z + 8); key.target.position.set(b.x, 3, b.z); key.target.updateMatrixWorld();
    cam.position.set(b.x + Math.sin(an) * D, y + 1.6, b.z + Math.cos(an) * D); cam.lookAt(b.x, y, b.z); r.render(scene, cam); g.drawImage(cv, i * W, row * (HH + 18) + 18, W, HH);
  }
  row++;
}
await fetch(`/shot?name=park-menu/${q.get("to") ?? "fball"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
cv.replaceWith(out); document.title = "done";
