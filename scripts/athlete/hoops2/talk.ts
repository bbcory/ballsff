// People who talk (athlete/talk.ts), two of the story's people facing each other, one row a word: hoops2/talk.html?who=bell,amos[&words=nod,sit][&n=8][&secs=2.4][&uni=1: the first in uniform]
// Both do it, the second a moment later. "a>b": first a for a second, then b. "talk": the first speaks. Saves source/shots/hoops2/<to>.
import * as THREE from "three";
import { Athlete, BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { type Does, HOLDS, ONCE, Talker } from "@/components/rebuild/athlete/talk";
import { gearForGame, loadStreet } from "@/components/park/clothes/wear";
import { heroLook } from "@/lib/career/hero-look";
import { faceOf } from "@/lib/career/tale/faces";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), N = num("n", 8), W = num("w", 210), HH = num("h", 200), SECS = num("secs", 2.4), LEVEL = 1;
await Promise.all([loadAthletes("nba"), loadHero(LEVEL), loadStreet(LEVEL), want("nba-talk")]);
const words = (q.get("words") ?? [...HOLDS, "talk", ...ONCE, "easy>sit", "sit>easy", "folded>shrug"].join(",")).split(",");
const cv = document.getElementById("c") as HTMLCanvasElement, r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); r.setSize(W, HH); r.setClearColor(0x33405c);
const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x6a5a48, 1.6));
const key = new THREE.DirectionalLight(0xfff0dd, 2.6); key.position.set(3, 9, 9); const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshStandardMaterial({ color: "#8f8a80" })); floor.rotation.x = -Math.PI / 2; scene.add(key, floor);
const cam = new THREE.PerspectiveCamera(24, W / HH, 0.1, 100); cam.position.set(num("x", 0), num("y", 5), 20); cam.lookAt(0, 3.35, 0);
const benches = [0, 1].map(() => { const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 1.1), new THREE.MeshStandardMaterial({ color: "#a5672f" })); scene.add(b); return b; });
const crew = (q.get("who") ?? "bell,amos").split(",").map((id, i) => {
  const f = faceOf(id)!, wear = f.wear["usual"]!, ap = appearanceOf({ id: `tale-${id}`, ht: f.ht, wt: f.wt, look: { skin: f.look.skin, hair: f.look.hair, face: f.look.beard, build: f.look.shape, hero: heroLook(f.look) } } as never), ath = new Athlete(f.ht / 12, ap.build, "arcade", true);
  makeHero(ath, { ap, build: ap.build, gear: q.has("uni") && !i ? {} : gearForGame(wear, [LEVEL]), level: LEVEL, seed: 7 + i, kit: { body: "#1d4f91", edge: "#f4f4f2", ink: "#f4f4f2", word: "BB", num: f.num, name: "", shoe: wear.shoe ?? "#f4f4f2", accent: "#15171c", sole: "#f4f4f2", sock: "#f4f4f2", side: 1 } } as never);
  ath.root.position.x = i ? 2.1 : -2.1; ath.root.rotation.y = i ? -0.75 : 0.75; scene.add(ath.root);
  const H = f.ht / 12, y = ath.root.rotation.y; benches[i]!.position.set(ath.root.position.x - Math.sin(y) * 0.23 * H, 0.21 * H, -Math.cos(y) * 0.23 * H); benches[i]!.rotation.y = y;
  return ath;
});
const out = document.createElement("canvas"); out.width = W * N; out.height = (HH + 16) * words.length; const g = out.getContext("2d")!; g.fillStyle = "#111"; g.fillRect(0, 0, out.width, out.height); g.font = "13px sans-serif";
let row = 0, worst = 0, where = "";
const v = new THREE.Vector3();
for (const w of words) {
  const [a, b] = w.split(">") as [string, string?], says = a === "talk", held = (HOLDS as readonly string[]).includes(a) && !b, talk = crew.map((x, i) => { x.stop(); x.base(null); return new Talker(x, 0.2 + i * 0.55); });
  g.fillStyle = "#fff"; g.fillText(w, 4, row * (HH + 16) + 12);
  const pre = b ? 60 : held ? 0 : 20, total = pre + Math.round(SECS * 60), pics = Array.from({ length: N }, (_, i) => pre + Math.round(((i + (held ? 0.5 : 0)) / (N - (held ? 0 : 1))) * SECS * 60) - (i === N - 1 && !held ? 1 : 0)), was = crew.map(() => new THREE.Vector3());
  if (says) talk[0]!.speaks(true); else if (b || held) for (const t of talk) t.does(a as Does);
  for (const x of benches) x.visible = /sit|towel/.test(w);
  for (let f = 0; f < total; f++) {
    talk.forEach((t, i) => { if (!says && !held && f === pre + i * 12) t.does((b ?? a) as Does); t.frame(1 / 60);
      // (The furthest a hand goes in one picture, in inches: anything that jumps shows here.)
      crew[i]!.bones[BI.fingn]!.getWorldPosition(v); const far = v.distanceTo(was[i]!) * 12; if (f > 1 && far > worst) [worst, where] = [far, `${w} ${f}`]; was[i]!.copy(v); });
    for (let i = 0; i < N; i++) if (pics[i] === f) { r.render(scene, cam); g.drawImage(cv, 0, 0, cv.width, cv.height, i * W, row * (HH + 16) + 16, W, HH); }
  }
  for (const t of talk) t.dispose();
  row++;
}
(window as unknown as { said: string }).said = `the most a joint goes in a picture: ${worst.toFixed(1)} in (${where})`;
await new Promise<void>((ok) => out.toBlob(async (b) => { await fetch(`/shot?name=hoops2/${q.get("to") ?? "talk-two"}`, { method: "POST", body: b }); ok(); }, "image/png"));
console.log("done", (window as unknown as { said: string }).said); document.title = "done";
