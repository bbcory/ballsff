// A pack as pictures, on the game's arcade man: hoops2/sheet.html?pack=nba-offball&ids=w_hand,w_post&n=8&size=0,2&a=0.5&to=name
// One row a move and size (0 slight guard, 1 ordinary, 2 heavy centre), n moments of it, played through the game's own Athlete at 60 a second.
// a = camera round him. core=1: ids may be core moves. &mirror=1. &duo=0.5 puts a second man opposite, that far off (heights). Saves source/shots/hoops2/<to>.
import * as THREE from "three";
import { Athlete, Drive, infoOf, lengthOf, loadAthletes, type HandShape } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { padBuild, paintHelmet } from "@/components/rebuild/gameday/body3d";
import { packClip, packNames, want } from "@/components/rebuild/athlete/packs";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = (q.get("pack") ?? "nba-offball") as never;
const nfl = String(pack).startsWith("nfl"), sport = nfl ? "nfl" : "nba";
await Promise.all([loadAthletes(sport), loadHero(1, nfl)]);
await want(pack);
const ids = (q.get("ids") ?? packNames(pack).map(([i]) => i).join(",")).split(","), sizes = (q.get("size") ?? "0,2").split(",").map(Number), N = num("n", 8), W = num("w", 150), HH = num("h", 190), H = 6.5;
const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
r.setSize(W, HH); r.setClearColor(0x33405c);
const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x6a5a48, 1.5));
const key = new THREE.DirectionalLight(0xfff0dd, 2.6); key.position.set(4, 9, 7); const rim = new THREE.DirectionalLight(0x9fc4ff, 2); rim.position.set(-5, 6, -7);
const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshStandardMaterial({ color: "#c98d4c" })); floor.rotation.x = -Math.PI / 2; scene.add(key, rim, floor, new THREE.GridHelper(20, 20, 0xffffff, 0xe0b070));
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.39 * 1.12, 20, 14), new THREE.MeshStandardMaterial({ color: "#e8702a" })); scene.add(ball);
const cam = new THREE.PerspectiveCamera(24, W / HH, 0.1, 100);
const out = document.createElement("canvas"); out.width = W * N; out.height = (HH + 16) * ids.length * sizes.length; const g = out.getContext("2d")!; g.fillStyle = "#111"; g.fillRect(0, 0, out.width, out.height); g.font = "13px sans-serif";
const man = (size: number, i: number) => {
  if (nfl) {
    // (Football: pads and a helmet; 190, 235 and 335 pounds.)
    const wt = [190, 235, 335][size]!, build = padBuild((wt - 190) / 130), ath = new Athlete(H, build, null, false), ap = appearanceOf({ id: `cat${i}${size}`, ht: 76, wt } as never), c = ["#1d3f8f", "#f2c230"]; ath.pad(build);
    makeHero(ath, { ap, build, gear: {}, level: 1, seed: 7 + i, kit: { body: c[0]!, edge: c[1]!, ink: c[1]!, word: "BB", num: String(7 + i * 14), name: "", shoe: "#f4f4f2", accent: "#15171c", sole: "#f4f4f2", sock: "#f4f4f2", side: 1 }, football: { pants: "#e9e9ea", stripe: c[1], sock: c[0], glove: "#f4f4f2", helmet: paintHelmet("#f2c230", c[0]!, "BB", "#ffffff", "#101216").image as HTMLCanvasElement, cage: "#d8dade", ink: c[1], outline: c[0] } } as never);
    scene.add(ath.root); return ath;
  }
  const ap = appearanceOf({ id: `cat${i}${size}`, ht: [73, 79, 84][size]!, wt: [168, 215, 290][size]! } as never), ath = new Athlete(H, ap.build, "arcade", true), c = i ? ["#1d4f91", "#f4f4f2"] : ["#8a1538", "#f4f4f2"];
  makeHero(ath, { ap, build: ap.build, gear: {}, level: 1, seed: 7 + i, kit: { body: c[0]!, edge: c[1]!, ink: c[1]!, word: "BB", num: String(7 + i * 14), name: "", shoe: "#f4f4f2", accent: "#15171c", sole: "#f4f4f2", sock: "#f4f4f2", side: 1 } } as never);
  scene.add(ath.root); return ath;
};
const crew = new Map(sizes.map((s) => [s, q.has("duo") ? [man(s, 0), man(s, 1)] : [man(s, 0)]]));
let row = 0;
for (const id of ids) for (const size of sizes) {
  const info = nfl ? packClip(id, "nfl")! : infoOf(id as never), T = lengthOf(id as never, !nfl), men = crew.get(size)!; for (const [s, m] of crew) for (const a of m) a.root.visible = s === size;
  const gap = num("duo", 0) * H, aside = num("side", 0) * H;
  men.forEach((a, i) => { a.stop(); a.root.position.set(i ? aside : 0, 0, i ? gap : 0); a.root.rotation.y = i ? Math.PI : 0; });
  const pre = 20, total = Math.round(T * 60), pics = Array.from({ length: N }, (_, i) => pre + Math.round((info.loop ? (i + 0.4) / N : i / (N - 1)) * (total - 1)));
  g.fillStyle = "#fff"; g.fillText(`${id}  ${["slight", "ordinary", "big"][size]}`, 4, row * (HH + 16) + 12);
  for (let f = 0; f <= pre + total; f++) {
    for (const a of men) {
      if (f === pre) a.play(id as never, T, { hold: true, mirror: q.has("mirror") });
      if (f >= pre) a.seek(Math.min(1, ((f - pre) / 60 / T)));
      const hands = packClip(id, sport)?.hands as HandShape | undefined, held = a.holding(); a.shape[0] = a.shape[1] = f >= pre ? (held ? "ball" : hands ?? "easy") : "easy";
      a.root.updateMatrixWorld(true);
      a.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: f === 0, clock: f / 60, seed: 0.3, ...(nfl ? { arcade: "light" as const } : { hoops: true, stand: "i_tall" as never }) });
      if (nfl) a.turning = f >= pre;
      const d = new Drive(); d.look = 0; a.finish(d, 1 / 60, f === 0); if (nfl) a.steady(1 / 60, 17, [f < 2, f < 2]); else a.flow(1 / 60, f === 0); a.root.updateMatrixWorld(true);
    }
    for (let i = 0; i < N; i++) if (pics[i] === f) {
      const p = new THREE.Vector3(); ball.visible = !!men[0]!.holding() && men[0]!.ballIn(p); if (ball.visible) ball.position.copy(men[0]!.root.localToWorld(p.multiplyScalar(H)));
      if (/quarterback/.test(pack)) {
        // (His ball, as the stage puts it: between his palms; in his throwing hand until frame 8 of a throw.)
        const m0 = men[0]!, one = /^th|qbPumpBig|qbFakeHide/.test(id), u = (f - pre) / 2, at = new THREE.Vector3(), v = new THREE.Vector3(), z = new THREE.Vector3();
        m0.palm(1, at, v); m0.palm(0, z); ball.visible = !/^wh/.test(id) && !(/^th/.test(id) && u > 8);
        if (one) at.addScaledVector(v, 0.3); else at.lerp(z, 0.5);
        ball.scale.set(0.72, 0.72, 1.25); ball.position.copy(at); ball.lookAt(at.x, at.y + 4, at.z + 3); (ball.material as THREE.MeshStandardMaterial).color.set("#7a3f1d");
      }
      const a = num("a", 0.5), D = num("d", 20), mid = gap / 2; cam.position.set(Math.sin(a) * D, 5.4, mid + Math.cos(a) * D); cam.lookAt(0, 3.5, mid);
      if (q.has("follow")) { const b = men[0]!.bones[0]!.getWorldPosition(new THREE.Vector3()); cam.position.x += b.x; cam.position.z += b.z; }
      r.render(scene, cam); g.drawImage(cv, 0, 0, cv.width, cv.height, i * W, row * (HH + 16) + 16, W, HH);
    }
  }
  row++;
}
cv.replaceWith(out);
await fetch(`/shot?name=hoops2/${q.get("to") ?? "sheet"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
document.title = "done"; document.body.prepend(Object.assign(document.createElement("b"), { textContent: "SHEET SAVED", style: "color:#fff" }));
